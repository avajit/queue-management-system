import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ticketStore, toApiError } from '../api/client';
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
      return ahead === 0 ? "You're next." : `You're ${ordinal(ahead + 1)} in line.`;
    case 'serving':
      return "It's your turn. Please go to the counter.";
    case 'completed':
      return 'Thank you. Your visit is complete.';
    case 'skipped':
      return 'Your ticket was skipped. Please take a new ticket.';
    default:
      return '';
  }
}

function TicketStepper({ status }) {
  const step1 = 'done';
  const step2 =
    status === 'waiting'
      ? 'active'
      : status === 'skipped'
        ? 'skipped'
        : 'done';
  const step3 =
    status === 'serving'
      ? 'active'
      : status === 'completed'
        ? 'done'
        : status === 'skipped'
          ? 'skipped'
          : '';

  const finalLabel = status === 'skipped' ? 'Skipped' : status === 'completed' ? 'Done' : 'Counter';

  return (
    <div className="stepper" aria-label="Ticket progress">
      <div className={`step step--${step1}`}>
        <div className="step__bar" />
        <span className="step__label">Issued</span>
      </div>
      <div className={`step step--${step2}`}>
        <div className="step__bar" />
        <span className="step__label">In Queue</span>
      </div>
      <div className={`step ${step3 ? `step--${step3}` : ''}`}>
        <div className="step__bar" />
        <span className="step__label">{finalLabel}</span>
      </div>
    </div>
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
    <div className="card card--narrow stack">
      <div>
        <p className="label">Service Center · Counter 1</p>
        <h1 className="title" style={{ marginTop: 4 }}>Get a ticket</h1>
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
            placeholder="e.g. Alice"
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
          {submitting ? 'Getting ticket…' : 'Get my ticket'}
        </Button>
      </form>

      <p className="muted" style={{ fontSize: 13 }}>
        No account needed. Your status updates automatically every few seconds.
      </p>
    </div>
  );
}

function TicketView({ id, onReset }) {
  const [stopped, setStopped] = useState(false);
  const [copied, setCopied] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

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
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be blocked in insecure contexts
    }
  }

  const ticket = data?.data;
  const meta = data?.meta;
  const isFinal = ticket?.status === 'completed' || ticket?.status === 'skipped';

  if (isLoading && !ticket) {
    return (
      <div className="card card--narrow stack">
        <Skeleton height={16} width="40%" />
        <Skeleton height={72} width="35%" />
        <Skeleton height={20} width="50%" />
        <hr className="divider" />
        <Skeleton height={40} width="25%" />
        <Skeleton height={20} width="70%" />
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
    <div style={{ width: '100%', maxWidth: 480 }}>
      <div className={`card card--narrow ${isServing ? 'card--highlight' : ''}`}>
        <div className="card__top">
          <span className="label">Your Ticket</span>
          <StatusPill status={ticket.status} />
        </div>

        <div className="hero-number num" style={{ marginTop: 12 }}>
          #{ticket.ticket_number}
        </div>
        <p className="muted" style={{ marginTop: 6, fontWeight: 500 }}>
          {ticket.customer_name} · Taken at <span className="num">{formatTime(ticket.created_at)}</span>
        </p>

        <TicketStepper status={ticket.status} />

        <hr className="divider" />

        <div className="stack" aria-live="polite">
          {isWaiting && (
            <div>
              <p className="label">Customers ahead</p>
              <div className="stat-number num" style={{ marginTop: 4 }}>
                {ahead}
              </div>
            </div>
          )}

          {nowServing !== null && nowServing !== undefined && !isServing && (
            <p className="muted num" style={{ fontSize: 14 }}>
              Now serving <strong>#{nowServing}</strong> at Counter 1
            </p>
          )}

          <p style={{ fontWeight: 500 }}>{statusCopy(ticket.status, ahead)}</p>

          {isFinal ? (
            <Button variant="primary" block onClick={() => onReset('')}>
              Take a new ticket
            </Button>
          ) : (
            <Button variant="secondary" size="small" onClick={handleCopyLink}>
              {copied ? <CheckIcon /> : <CopyIcon />}
              <span>{copied ? 'Link copied' : 'Copy ticket link'}</span>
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
  );
}

export default function CustomerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [ticketId, setTicketId] = useState(() => {
    const fromUrl = searchParams.get('ticket');
    if (fromUrl) {
      ticketStore.set(fromUrl);
      return fromUrl;
    }
    return ticketStore.get();
  });
  const [notice, setNotice] = useState('');

  function handleCreated(id) {
    ticketStore.set(id);
    setTicketId(id);
    setNotice('');
    setSearchParams({ ticket: id }, { replace: true });
  }

  function handleReset(message = '') {
    ticketStore.clear();
    setTicketId(null);
    setNotice(message);
    setSearchParams({}, { replace: true });
  }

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
          <Link to="/staff/login" className="nav-link">
            Staff portal →
          </Link>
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
