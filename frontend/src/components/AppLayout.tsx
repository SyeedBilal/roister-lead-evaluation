import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { apiClient, HealthResponse } from '../api/ApiClient';

export function AppLayout() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [checking, setChecking] = useState(true);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const checkHealth = useCallback(async () => {
    setChecking(true);
    try {
      const data = await apiClient.getHealth();
      setHealth(data);
      setHealthError(false);
    } catch {
      setHealth(null);
      setHealthError(true);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  useEffect(() => {
    if (!popoverOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setPopoverOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPopoverOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [popoverOpen]);

  const statusDotClass = (() => {
    if (checking && !health && !healthError) return 'status-dot-muted';
    if (healthError || health?.status !== 'ok') return 'status-dot-err';
    return 'status-dot-ok';
  })();

  const statusLabel = (() => {
    if (checking && !health && !healthError) return 'Checking...';
    if (healthError) return 'API Unreachable';
    return health?.status === 'ok' ? 'All Systems Operational' : 'System Degraded';
  })();

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="app-nav">
            <NavLink to="/campaigns" className="app-brand">
              <span className="app-brand-mark" aria-hidden="true">
                R
              </span>
              <span>Roister</span>
            </NavLink>
            <NavLink
              to="/campaigns"
              className={({ isActive }) => `app-nav-link${isActive ? ' active' : ''}`}
            >
              Campaigns
            </NavLink>
          </div>

          <div className="health-trigger" ref={popoverRef}>
            <button
              type="button"
              className="health-button"
              onClick={() => setPopoverOpen((open) => !open)}
              aria-expanded={popoverOpen}
              aria-haspopup="true"
            >
              <span className={`status-dot ${statusDotClass}`} />
              <span>{statusLabel}</span>
            </button>

            {popoverOpen && (
              <div className="health-popover" role="dialog" aria-label="System health details">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '0.5rem',
                    paddingBottom: '0.5rem',
                    borderBottom: '1px solid var(--border-default)',
                  }}
                >
                  <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                    Service Status
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => void checkHealth()}
                    disabled={checking}
                    style={{ height: '24px', padding: '0 0.4rem' }}
                  >
                    {checking ? 'Checking...' : 'Re-check'}
                  </button>
                </div>

                {healthError ? (
                  <p style={{ margin: '0.25rem 0 0', fontSize: '0.8125rem', color: 'var(--status-err-text)' }}>
                    Unable to reach backend `/api/health`.
                  </p>
                ) : health ? (
                  <div>
                    <div className="health-row">
                      <span>PostgreSQL</span>
                      <span className="badge">
                        <span
                          className={`status-dot ${health.services.database ? 'status-dot-ok' : 'status-dot-err'}`}
                        />
                        {health.services.database ? 'Connected' : 'Down'}
                      </span>
                    </div>
                    <div className="health-row">
                      <span>Job Queue (pg-boss)</span>
                      <span className="badge">
                        <span
                          className={`status-dot ${health.services.queue ? 'status-dot-ok' : 'status-dot-err'}`}
                        />
                        {health.services.queue ? 'Running' : 'Stopped'}
                      </span>
                    </div>
                    <div className="health-row">
                      <span>Object Storage</span>
                      <span className="badge">
                        <span
                          className={`status-dot ${health.services.storage ? 'status-dot-ok' : 'status-dot-err'}`}
                        />
                        {health.services.storage ? 'Ready' : 'Unavailable'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>Loading...</div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
