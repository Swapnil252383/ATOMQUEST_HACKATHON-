import { Link, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useEffect, useState } from 'react';
import { api, type CycleStatus } from '../api';

export default function Layout() {
  const { user, logout } = useAuth();
  const loc = useLocation();
  const [cycle, setCycle] = useState<CycleStatus | null>(null);

  useEffect(() => {
    api.cycleStatus().then(setCycle).catch(() => {});
  }, []);

  const links =
    user?.role === 'employee'
      ? [
          { to: '/goals', label: 'My Goals' },
          { to: '/check-in', label: 'Quarterly Check-in' },
        ]
      : user?.role === 'manager'
        ? [
            { to: '/team', label: 'Team Dashboard' },
            { to: '/shared-goals', label: 'Shared Goals' },
          ]
        : [
            { to: '/admin', label: 'Dashboard' },
            { to: '/team', label: 'All Employees' },
            { to: '/shared-goals', label: 'Shared Goals' },
            { to: '/audit', label: 'Audit Trail' },
          ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="logo">
          Atom<span>Quest</span>
        </div>
        {links.map((l) => (
          <Link key={l.to} to={l.to} className={`nav-link ${loc.pathname.startsWith(l.to) ? 'active' : ''}`}>
            {l.label}
          </Link>
        ))}
        <div style={{ flex: 1 }} />
        {cycle && (
          <div style={{ padding: '0.5rem', fontSize: '0.75rem', color: 'var(--muted)' }}>
            <strong style={{ color: 'var(--accent)' }}>{cycle.label}</strong>
            <br />
            FY {cycle.cycleYear}
            {cycle.demoMode && <br />}
            {cycle.demoMode && <span style={{ color: 'var(--warning)' }}>Demo mode</span>}
          </div>
        )}
        <div style={{ padding: '0.5rem', fontSize: '0.85rem', color: 'var(--muted)' }}>
          {user?.name}
          <br />
          <span style={{ textTransform: 'capitalize' }}>{user?.role}</span>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={logout} style={{ margin: '0.5rem' }}>
          Sign out
        </button>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
