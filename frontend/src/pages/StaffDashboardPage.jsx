import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { tokenStore, userStore, toApiError } from '../api/client';
import { callNext, completeTicket, getStaffTickets, logout, skipTicket } from '../api/tickets';
import AddStaffModal from '../components/AddStaffModal';
import Button from '../components/Button';
import EmptyState from '../components/EmptyState';
import ErrorBanner from '../components/ErrorBanner';
import { CheckIcon, QueueLogoIcon, SearchIcon } from '../components/Icons';
import LiveDot from '../components/LiveDot';
import Skeleton from '../components/Skeleton';
import StatusPill from '../components/StatusPill';
import Tabs from '../components/Tabs';
import TicketRow from '../components/TicketRow';
import { usePolling } from '../hooks/usePolling';
import { formatTime, initials } from '../utils/format';

export default function StaffDashboardPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('waiting');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(null);
  const [banner, setBanner] = useState(null);
  const [showAddStaff, setShowAddStaff] = useState(false);
  const currentUser = userStore.get();
  const isAdmin = Boolean(currentUser?.is_admin);

  const { data, isLoading, isReconnecting, refetch } = usePolling(
    (signal) => getStaffTickets(signal),
    { intervalMs: 4000, enabled: true },
  );

  async function run(name, action) {
    if (busy) return;
    setBusy(name);
    setBanner(null);
    try {
      await action();
    } catch (e) {
      const err = toApiError(e);
      if (err.status === 404 && name === 'call-next') {
        setBanner({ tone: 'info', message: 'No one is waiting.' });
      } else if (err.status !== 401) {
        setBanner({ tone: 'error', message: err.message });
      }
    } finally {
      setBusy(null);
      refetch();
    }
  }

  async function handleLogout() {
    if (busy) return;
    setBusy('logout');
    try {
      await logout();
    } catch {
      // Clear local session regardless of network response
    } finally {
      tokenStore.clear();
      navigate('/staff/login', { replace: true });
    }
  }

  const groups = data?.data ?? { serving: null, waiting: [], completed: [], skipped: [] };
  const counts = data?.counts ?? { waiting: 0, serving: 0, completed: 0, skipped: 0 };
  const serving = groups.serving;
  const waitingList = groups.waiting ?? [];
  const nextUp = waitingList[0] ?? null;

  const tabs = [
    { id: 'waiting', label: 'Waiting', count: counts.waiting },
    { id: 'completed', label: 'Completed', count: counts.completed },
    { id: 'skipped', label: 'Skipped', count: counts.skipped },
  ];

  const rawList = groups[activeTab] ?? [];
  const query = search.trim().toLowerCase();
  const activeList = query
    ? rawList.filter(
        (t) =>
          t.customer_name.toLowerCase().includes(query) ||
          String(t.ticket_number).includes(query.replace(/^#/, '')),
      )
    : rawList;

  const emptyMessages = {
    waiting: 'No one is waiting.',
    completed: 'Nothing completed yet.',
    skipped: 'No skipped tickets.',
  };

  const kpis = [
    { key: 'serving', label: 'Serving', dot: 'dot--serving' },
    { key: 'waiting', label: 'Waiting', dot: 'dot--waiting' },
    { key: 'completed', label: 'Completed', dot: 'dot--completed' },
    { key: 'skipped', label: 'Skipped', dot: 'dot--skipped' },
  ];

  return (
    <>
      <header className="topbar">
        <div className="topbar__inner">
          <div className="topbar__left">
            <Link to="/staff" className="brand">
              <span className="brand__icon">
                <QueueLogoIcon />
              </span>
              <span>Queue</span>
            </Link>
            <span className="topbar__sub">Staff Console · Counter 1</span>
          </div>
          <div className="topbar__right">
            <LiveDot offline={isReconnecting} />
            <Link to="/" className="nav-link topbar__desktop-link">
              Customer view
            </Link>
            {isAdmin && (
              <Button
                variant="secondary"
                size="small"
                disabled={Boolean(busy)}
                onClick={() => setShowAddStaff(true)}
              >
                Add staff
              </Button>
            )}
            <Button
              variant="secondary"
              size="small"
              loading={busy === 'logout'}
              disabled={Boolean(busy)}
              onClick={handleLogout}
            >
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="container stack">
        <ErrorBanner
          tone={banner?.tone ?? 'error'}
          message={banner?.message}
          onDismiss={() => setBanner(null)}
        />

        <section className="kpi-strip" aria-label="Queue summary">
          {kpis.map((k) => (
            <div key={k.key} className="kpi-tile">
              <div className="kpi-tile__top">
                <span className={`dot ${k.dot}`} aria-hidden="true" />
                <span>{k.label}</span>
              </div>
              <div className="kpi-tile__value num">
                {isLoading && !data ? <Skeleton height={28} width={40} /> : counts[k.key]}
              </div>
            </div>
          ))}
        </section>

        {isLoading && !data ? (
          <div className="hero-grid">
            <div className="card hero-card">
              <Skeleton height={14} width="35%" />
              <Skeleton height={48} width="55%" />
              <Skeleton height={44} width="45%" />
            </div>
            <div className="card hero-card">
              <Skeleton height={14} width="40%" />
              <Skeleton height={40} width="70%" />
              <Skeleton height={44} width="100%" />
            </div>
          </div>
        ) : (
          <div className="hero-grid">
            {serving ? (
              <section className="card hero-card card--highlight">
                <div className="hero-card__top">
                  <div>
                    <div className="hero-card__title-row">
                      <span className="label label--serving">Now Serving · Counter 1</span>
                      <StatusPill status="serving" />
                    </div>
                    <div className="hero-card__ticket">
                      <span className="hero-card__num num">#{serving.ticket_number}</span>
                      <span className="hero-card__name">{serving.customer_name}</span>
                    </div>
                    <p className="muted num" style={{ fontSize: 13, marginTop: 8 }}>
                      Called at {formatTime(serving.called_at)} · Issued{' '}
                      {formatTime(serving.created_at)}
                    </p>
                  </div>
                  <span className="avatar avatar--lg" aria-hidden="true">
                    {initials(serving.customer_name)}
                  </span>
                </div>

                <div className="actions">
                  <Button
                    variant="primary"
                    loading={busy === 'complete'}
                    disabled={Boolean(busy)}
                    onClick={() => run('complete', () => completeTicket(serving.id))}
                  >
                    {busy !== 'complete' && <CheckIcon />}
                    <span>{busy === 'complete' ? 'Completing…' : 'Mark completed'}</span>
                  </Button>
                  <Button
                    variant="secondary"
                    loading={busy === `skip-${serving.id}`}
                    disabled={Boolean(busy)}
                    onClick={() => run(`skip-${serving.id}`, () => skipTicket(serving.id))}
                  >
                    Skip customer
                  </Button>
                </div>
              </section>
            ) : (
              <section className="card hero-card card--idle">
                <span className="label">Now Serving</span>
                <div>
                  <p style={{ fontSize: 18, fontWeight: 600 }}>Counter 1 is idle</p>
                  <p className="subtitle" style={{ marginTop: 4 }}>
                    Click <strong>Call next</strong> to bring the next waiting customer to the
                    counter.
                  </p>
                </div>
              </section>
            )}

            <section className="card hero-card">
              <div>
                <span className="label">Next in Queue</span>
                {nextUp ? (
                  <div className="next-preview">
                    <span className="next-preview__badge num">#{nextUp.ticket_number}</span>
                    <div style={{ minWidth: 0 }}>
                      <p
                        style={{
                          fontWeight: 600,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {nextUp.customer_name}
                      </p>
                      <p className="muted num" style={{ fontSize: 12 }}>
                        Waiting since {formatTime(nextUp.created_at)}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="subtitle" style={{ marginTop: 12 }}>
                    No customers waiting right now.
                  </p>
                )}
              </div>

              <Button
                variant="primary"
                block
                loading={busy === 'call-next'}
                disabled={Boolean(busy) || Boolean(serving) || counts.waiting === 0}
                onClick={() => run('call-next', () => callNext())}
              >
                {busy === 'call-next' ? 'Calling…' : `Call next · ${counts.waiting} waiting`}
              </Button>
            </section>
          </div>
        )}

        <section className="table-card">
          <div className="table-card__header">
            <Tabs tabs={tabs} active={activeTab} onChange={setActiveTab} />
            <div className="search-wrap">
              <span className="search-wrap__icon">
                <SearchIcon />
              </span>
              <input
                type="search"
                className="input"
                aria-label="Search tickets by name or number"
                placeholder="Search name or #..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div
            role="tabpanel"
            id={`panel-${activeTab}`}
            aria-labelledby={`tab-${activeTab}`}
          >
            {isLoading && !data ? (
              <div style={{ padding: 16 }} className="stack">
                <Skeleton height={28} />
                <Skeleton height={28} />
              </div>
            ) : activeList.length === 0 ? (
              <EmptyState message={query ? 'No matching tickets.' : emptyMessages[activeTab]} />
            ) : (
              <div>
                {activeList.map((ticket) => (
                  <TicketRow
                    key={ticket.id}
                    ticket={ticket}
                    timeField={activeTab === 'waiting' ? 'created_at' : 'finished_at'}
                    timePrefix={activeTab === 'waiting' ? 'Joined ' : 'Finished '}
                    onSkip={
                      activeTab === 'waiting'
                        ? (id) => run(`skip-${id}`, () => skipTicket(id))
                        : undefined
                    }
                    busy={busy}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        {activeTab !== 'waiting' && counts[activeTab] > rawList.length && (
          <p className="muted" style={{ fontSize: 13 }}>
            Showing the most recent 50.
          </p>
        )}
      </main>

      {showAddStaff && (
        <AddStaffModal
          onClose={() => setShowAddStaff(false)}
          onCreated={(user) => {
            setShowAddStaff(false);
            setBanner({
              tone: 'info',
              message: `Staff account created for ${user.name} (${user.email}).`,
            });
          }}
        />
      )}
    </>
  );
}
