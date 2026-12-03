import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { apiClient, HealthResponse } from '../api/ApiClient';

export function AppLayout() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState(false);

  const checkHealth = useCallback(async () => {
    try {
      const data = await apiClient.getHealth();
      setHealth(data);
      setHealthError(false);
    } catch {
      setHealth(null);
      setHealthError(true);
    }
  }, []);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  const healthy = !healthError && health?.status === 'ok';

  return (
    <div className="wireframe-shell">
      <aside className="wireframe-sidebar">
        <div>
          <NavLink to="/campaigns" className="wireframe-brand">
            roister
          </NavLink>

          <nav className="wireframe-nav" aria-label="Main navigation">
            <NavLink
              to="/campaigns"
              className={({ isActive }) =>
                `wireframe-nav-link${isActive ? ' active' : ''}`
              }
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
                <rect x="14" y="14" width="7" height="7" rx="1" />
              </svg>
              <span>Campaigns</span>
            </NavLink>

            <NavLink
              to="/settings"
              className={({ isActive }) =>
                `wireframe-nav-link${isActive ? ' active' : ''}`
              }
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.86 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
              <span>Settings</span>
            </NavLink>
          </nav>
        </div>

        <button
          type="button"
          onClick={() => void checkHealth()}
          className="health-button"
          title="Click to re-check backend services"
          style={{ width: '100%', justifyContent: 'flex-start' }}
        >
          <span className={`status-dot ${healthy ? 'status-dot-ok' : 'status-dot-err'}`} />
          <span style={{ fontSize: '0.75rem' }}>
            {healthy ? 'Systems Operational' : 'Service Check'}
          </span>
        </button>
      </aside>

      <main className="wireframe-main">
        <Outlet />
      </main>
    </div>
  );
}
