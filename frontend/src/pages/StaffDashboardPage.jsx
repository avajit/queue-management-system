import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useNavigate } from 'react-router-dom';
import { tokenStore, toApiError } from '../api/client';
import { callNext, completeTicket, getStaffTickets, logout, skipTicket } from '../api/tickets';
import Button from '../components/Button';
import EmptyState from '../components/EmptyState';
import ErrorBanner from '../components/ErrorBanner';
import { QueueLogoIcon, SearchIcon } from '../components/Icons';
import LiveDot from '../components/LiveDot';
import Skeleton from '../components/Skeleton';
import Tabs from '../components/Tabs';
import TicketRow from '../components/TicketRow';
import { usePolling } from '../hooks/usePolling';
import { formatTime } from '../utils/format';

export default function StaffDashboardPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('waiting');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(null);
  const [banner, setBanner] = useState(null);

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
            <span className="topbar__sub">Staff · Counter 1</span>
          </div>
          <div className="topbar__right">
            <Link to="/" className="nav-link">
              Customer view
            </Link>
            <LiveDot offline={isReconnecting} />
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

        <section className="stats-strip" aria-label="Queue summary">
          <div className="stat-tile">
            <span className="stat-tile__label">Serving</span>
            <span className="stat-tile__value num">{counts.serving}</span>
          </div>
          <div className="stat-tile">
            <span className="stat-tile__label">Waiting</span>
            <span className="stat-tile__value num">{counts.waiting}</span>
          </div>
          <div className="stat-tile">
            <span className="stat-tile__label">Completed</span>
            <span className="stat-tile__value num">{counts.completed}</span>
          </div>
          <div className="stat-tile">
            <span className="stat-tile__label">Skipped</span>
            <span className="stat-tile__value num">{counts.skipped}</span>
          </div>
        </section>

        {isLoading && !data ? (
          <div className="hero-grid">
            <div className="card stack">
              <Skeleton height={14} width="30%" />
              <Skeleton height={36} width="55%" />
              <Skeleton height={44} width="45%" />
            </div>
            <div className="card stack">
              <Skeleton height={14} width="30%" />
              <Skeleton height={28} width="50%" />
              <Skeleton height={44} width="100%" />
            </div>
          </div>
        ) : (
          <div className="hero-grid">
            <section className={`card hero-card ${serving ? 'card--highlight' : ''}`}>
              <div className="stack">
                <span className="label">Now Serving</span>
                {serving ? (
                  <>
                    <div className="hero-card__ticket">
                      <span className="hero-card__num num">#{serving.ticket_number}</span>
                      <span className="hero-card__name">{serving.customer_name}</span>
                    </div>
                    <p className="muted num" style={{ fontSize: 13 }}>
                      Called at {formatTime(serving.called_at)}
                    </p>
                  </>
                ) : (
                  <p className="muted">No one is being served.</p>
                )}
              </div>

              {serving && (
                <div className="actions">
                  <Button
                    variant="primary"
                    loading={busy === 'complete'}
                    disabled={Boolean(busy)}
                    onClick={() => run('complete', () => completeTicket(serving.id))}
                  >
                    {busy === 'complete' ? 'Completing…' : 'Complete'}
                  </Button>
                  <Button
                    variant="secondary"
                    loading={busy === `skip-${serving.id}`}
                    disabled={Boolean(busy)}
                    onClick={() => run(`skip-${serving.id}`, () => skipTicket(serving.id))}
                  >
                    Skip
                  </Button>
                </div>
              )}
            </section>

            <section className="card hero-card">
              <div className="stack">
                <span className="label">Next Up</span>
                {nextUp ? (
                  <div className="hero-card__ticket">
                    <span className="title num">#{nextUp.ticket_number}</span>
                    <span style={{ fontWeight: 500 }}>{nextUp.customer_name}</span>
                  </div>
                ) : (
                  <p className="muted">No one is waiting.</p>
                )}
              </div>

              <Button
                variant="primary"
                block
                loading={busy === 'call-next'}
                disabled={Boolean(busy) || Boolean(serving) || counts.waiting === 0}
                onClick={() => run('call-next', () => callNext())}
              >
                {busy === 'call-next'
                  ? 'Calling…'
                  : `Call next · ${counts.waiting} waiting`}
              </Button>
            </section>
          </div>
        )}

        <section className="stack">
          <div className="search-bar">
            <Tabs tabs={tabs} active={activeTab} onChange={setActiveTab} />
            <div className="search-wrap">
              <span className="search-wrap__icon">
                <SearchIcon />
              </span>
              <input
                type="search"
                className="input"
                aria-label="Filter tickets by name or number"
                placeholder="Filter by name or #"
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
              <div className="list" style={{ padding: 16 }}>
                <div className="stack">
                  <Skeleton height={24} />
                  <Skeleton height={24} />
                </div>
              </div>
            ) : activeList.length === 0 ? (
              <div className="list">
                <EmptyState
                  message={query ? 'No matching tickets.' : emptyMessages[activeTab]}
                />
              </div>
            ) : (
              <>
                <div className="list">
                  {activeList.map((ticket) => (
                    <TicketRow
                      key={ticket.id}
                      ticket={ticket}
                      timeField={activeTab === 'waiting' ? 'created_at' : 'finished_at'}
                      onSkip={
                        activeTab === 'waiting'
                          ? (id) => run(`skip-${id}`, () => skipTicket(id))
                          : undefined
                      }
                      busy={busy}
                    />
                  ))}
                </div>
                {activeTab !== 'waiting' && counts[activeTab] > rawList.length && (
                  <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>
                    Showing the most recent 50.
                  </p>
                )}
              </>
            )}
          </div>
        </section>
      </main>
    </>
  );
}
