import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { isValidUuid, ticketStore, toApiError } from '../api/client';
import { createTicket, getTicket } from '../api/tickets';
import Button from '../components/Button';
import ErrorBanner from '../components/ErrorBanner';
import { CheckIcon, CopyIcon, QueueLogoIcon } from '../components/Icons';
import LiveDot from '../components/LiveDot';
import Skeleton from '../components/Skeleton';
import StatusPill from '../components/StatusPill';
import { usePolling } from '../hooks/usePolling';
import { formatTime, ordinal } from '../utils/format';

function statusCopy(status, ahead) {
  switch (status) {
    case 'waiting':
      return ahead === 0
        ? "You're next! Please stay nearby."
        : `You're ${ordinal(ahead + 1)} in line.`;
    case 'serving':
      return "It's your turn! Please proceed to Counter 1.";
    case 'completed':
      return 'Thank you. Your visit is complete.';
    case 'skipped':
      return 'Your ticket was skipped. Please take a new ticket.';
    default:
      return '';
  }
}

function TicketStepper({ status }) {
  const step2Class =
    status === 'waiting'
      ? 'step--waiting step--active-text'
      : status === 'skipped'
        ? 'step--skipped'
        : 'step--done';

  const step3Class =
    status === 'serving'
      ? 'step--serving step--active-text'
      : status === 'completed'
        ? 'step--completed step--active-text'
        : status === 'skipped'
          ? 'step--skipped'
          : '';

  const finalLabel =
    status === 'skipped' ? 'Skipped' : status === 'completed' ? 'Done' : 'Counter 1';

  return (
    <div className="stepper" aria-label="Ticket progress">
      <div className="step step--done step--active-text">
        <div className="step__bar" />
        <span className="step__label">Issued</span>
      </div>
      <div className={`step ${step2Class}`}>
        <div className="step__bar" />
        <span className="step__label">In Queue</span>
      </div>
      <div className={`step ${step3Class}`}>
        <div className="step__bar" />
        <span className="step__label">{finalLabel}</span>
      </div>
    </div>
  );
}

function SideInfoPanel({ nowServing, isOffline, hasTicket }) {
  return (
    <aside className="card card--flush">
      <div className="side-panel">
        <div className="card__top">
          <span className="label">Counter 1 Display</span>
          {hasTicket ? (
            <LiveDot offline={isOffline} />
          ) : (
            <span className="muted" style={{ fontSize: 12 }}>
              Live updates
            </span>
          )}
        </div>

        {hasTicket ? (
          <div className="display-box">
            <div>
              <p className="muted" style={{ fontSize: 12, fontWeight: 500 }}>
                Now Serving
              </p>
              <p className="display-box__num num">
                {nowServing !== null && nowServing !== undefined ? `#${nowServing}` : 'Idle'}
              </p>
            </div>
            {nowServing !== null && nowServing !== undefined ? (
              <StatusPill status="serving" />
            ) : (
              <span className="muted" style={{ fontSize: 12 }}>
                Counter open
              </span>
            )}
          </div>
        ) : (
          <div className="side-steps">
            <div className="side-step">
              <span className="side-step__num">1</span>
              <span>Enter your name to receive your sequential queue number.</span>
            </div>
            <div className="side-step">
              <span className="side-step__num">2</span>
              <span>Keep this page open — your position refreshes automatically every 4 seconds.</span>
            </div>
            <div className="side-step">
              <span className="side-step__num">3</span>
              <span>Head to Counter 1 when your ticket highlights blue.</span>
            </div>
          </div>
        )}

        <div className="side-note">
          <span>
            Your ticket link is saved automatically in your browser. Copy or bookmark it to check
            status anytime without logging in.
          </span>
        </div>
      </div>
    </aside>
  );
}

function TakeTicketForm({ notice, onDismissNotice, onCreated }) {
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [fieldError, setFieldError] = useState('');
  const [bannerError, setBannerError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setFieldError('Please enter your name.');
      return;
    }

    setSubmitting(true);
    setFieldError('');
    setBannerError('');

    try {
      const res = await createTicket(trimmed);
      onCreated(res.data.id);
    } catch (err) {
      const apiErr = toApiError(err);
      if (apiErr.fieldErrors?.customer_name) {
        setFieldError(apiErr.fieldErrors.customer_name);
      } else {
        setBannerError(apiErr.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="customer-grid">
      <div className="card stack">
        <div>
          <p className="label label--accent">Welcome</p>
          <h1 className="title" style={{ marginTop: 4 }}>
            Take a queue ticket
          </h1>
          <p className="subtitle" style={{ marginTop: 6 }}>
            Enter your name below to join the line for Counter 1. No login required.
          </p>
        </div>

        <ErrorBanner tone="info" message={notice} onDismiss={onDismissNotice} />
        <ErrorBanner tone="error" message={bannerError} onDismiss={() => setBannerError('')} />

        <form className="stack" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="customer-name">Your name</label>
            <input
              id="customer-name"
              name="customer_name"
              type="text"
              className="input"
              value={name}
              maxLength={100}
              autoFocus
              autoComplete="name"
              placeholder="e.g. Priya Adhikari"
              aria-invalid={Boolean(fieldError)}
              aria-describedby={fieldError ? 'customer-name-error' : undefined}
              onChange={(e) => {
                setName(e.target.value);
                if (fieldError) setFieldError('');
              }}
            />
            {fieldError && (
              <span id="customer-name-error" className="field-error">
                {fieldError}
              </span>
            )}
          </div>

          <Button type="submit" block loading={submitting}>
            {submitting ? 'Getting ticket…' : 'Get my ticket →'}
          </Button>
        </form>
      </div>

      <SideInfoPanel nowServing={null} isOffline={false} hasTicket={false} />
    </div>
  );
}

function TicketView({ id, onReset }) {
  const [stopped, setStopped] = useState(false);
  const [copied, setCopied] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => clearTimeout(copyTimerRef.current);
  }, []);

  const { data, error, isLoading, isReconnecting } = usePolling(
    async (signal) => {
      const res = await getTicket(id, signal);
      setLastUpdated(new Date().toISOString());
      if (res.data.status === 'completed' || res.data.status === 'skipped') {
        setStopped(true);
      }
      return res;
    },
    { intervalMs: 4000, enabled: !stopped },
  );

  useEffect(() => {
    if (error?.status === 404) {
      onReset('Your previous ticket is no longer available.');
    }
  }, [error, onReset]);

  async function handleCopyLink() {
    try {
      const shareUrl = `${window.location.origin}/?ticket=${encodeURIComponent(id)}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be blocked in insecure contexts
    }
  }

  const ticket = data?.data;
  const meta = data?.meta;
  const isFinal = ticket?.status === 'completed' || ticket?.status === 'skipped';

  if (isLoading && !ticket) {
    return (
      <div className="customer-grid">
        <div className="card stack">
          <Skeleton height={16} width="35%" />
          <Skeleton height={72} width="30%" />
          <Skeleton height={18} width="55%" />
          <Skeleton height={8} width="100%" />
        </div>
        <SideInfoPanel nowServing={null} isOffline={false} hasTicket={false} />
      </div>
    );
  }

  if (!ticket) {
    return null;
  }

  const isServing = ticket.status === 'serving';
  const isWaiting = ticket.status === 'waiting';
  const ahead = meta?.customers_ahead ?? 0;
  const nowServing = meta?.currently_serving;

  return (
    <div className="customer-grid">
      <div>
        <div className={`card card--flush ${isServing ? 'card--highlight' : ''}`}>
          <div className="ticket-main">
            <div className="card__top">
              <span className="label">Digital Ticket</span>
              <StatusPill status={ticket.status} />
            </div>

            <div className="ticket-head">
              <div>
                <div className="hero-number num">#{ticket.ticket_number}</div>
                <p className="ticket-meta">
                  <strong>{ticket.customer_name}</strong> · Issued{' '}
                  <span className="num">{formatTime(ticket.created_at)}</span>
                </p>
              </div>

              {isWaiting && (
                <div className="ahead-box">
                  <p className="ahead-box__label">Ahead of you</p>
                  <p className="ahead-box__value num">{ahead}</p>
                </div>
              )}
            </div>

            <TicketStepper status={ticket.status} />
          </div>

          <div className="ticket-perf" aria-hidden="true" />

          <div className="ticket-foot" aria-live="polite">
            <p className="ticket-foot__msg">{statusCopy(ticket.status, ahead)}</p>

            {isFinal ? (
              <Button variant="primary" size="small" onClick={() => onReset('')}>
                Take a new ticket
              </Button>
            ) : (
              <Button variant="secondary" size="small" onClick={handleCopyLink}>
                {copied ? <CheckIcon /> : <CopyIcon />}
                <span>{copied ? 'Copied' : 'Copy link'}</span>
              </Button>
            )}
          </div>
        </div>

        {!isFinal && (
          <div className="card__footer-note">
            <LiveDot offline={isReconnecting} />
            {lastUpdated && <span className="num">Updated {formatTime(lastUpdated)}</span>}
          </div>
        )}
      </div>

      <SideInfoPanel nowServing={nowServing} isOffline={isReconnecting} hasTicket />
    </div>
  );
}

export default function CustomerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [ticketId, setTicketId] = useState(() => {
    const fromUrl = searchParams.get('ticket');
    if (fromUrl && isValidUuid(fromUrl)) {
      ticketStore.set(fromUrl);
      return fromUrl;
    }
    return ticketStore.get();
  });
  const [notice, setNotice] = useState(() => {
    const fromUrl = searchParams.get('ticket');
    return fromUrl && !isValidUuid(fromUrl)
      ? 'Your previous ticket is no longer available.'
      : '';
  });

  useEffect(() => {
    const fromUrl = searchParams.get('ticket');
    if (ticketId && fromUrl !== ticketId) {
      setSearchParams({ ticket: ticketId }, { replace: true });
    } else if (!ticketId && fromUrl && !isValidUuid(fromUrl)) {
      setSearchParams({}, { replace: true });
    }
  }, [ticketId, searchParams, setSearchParams]);

  function handleCreated(id) {
    ticketStore.set(id);
    setTicketId(id);
    setNotice('');
    setSearchParams({ ticket: id }, { replace: true });
  }

  const handleReset = useCallback(
    (message = '') => {
      ticketStore.clear();
      setTicketId(null);
      setNotice(message);
      setSearchParams({}, { replace: true });
    },
    [setSearchParams],
  );

  return (
    <div className="page-shell">
      <header className="topbar">
        <div className="topbar__inner">
          <div className="topbar__left">
            <Link to="/" className="brand">
              <span className="brand__icon">
                <QueueLogoIcon />
              </span>
              <span>Queue</span>
            </Link>
            <span className="topbar__sub">Service Center · Counter 1</span>
          </div>
        </div>
      </header>

      <main className="page-shell__body">
        {ticketId ? (
          <TicketView key={ticketId} id={ticketId} onReset={handleReset} />
        ) : (
          <TakeTicketForm
            notice={notice}
            onDismissNotice={() => setNotice('')}
            onCreated={handleCreated}
          />
        )}
      </main>
    </div>
  );
}
