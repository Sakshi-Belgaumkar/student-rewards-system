import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Button, cx } from './ui.jsx';

const STUDENT_NAV = [
  { to: '/', label: 'Overview', icon: '◫', end: true },
  { to: '/activities', label: 'Activities', icon: '✳' },
  { to: '/wallet', label: 'My wallet', icon: '▤' },
  { to: '/rewards', label: 'Rewards', icon: '◇' },
  { to: '/profile', label: 'Profile', icon: '○' }
];
const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', icon: '◫', end: true },
  { to: '/admin/submissions', label: 'Verify activities', icon: '✓' },
  { to: '/admin/activities', label: 'Activities & rules', icon: '✳' },
  { to: '/admin/rewards', label: 'Reward catalogue', icon: '◇' },
  { to: '/admin/students', label: 'Students', icon: '○' },
  { to: '/admin/ledger', label: 'Transaction ledger', icon: '▤' },
  { to: '/admin/alerts', label: 'Review alerts', icon: '!' },
  { to: '/admin/profile', label: 'Profile', icon: '⌂' }
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const isAdmin = user.role === 'ADMIN';
  const nav = isAdmin ? ADMIN_NAV : STUDENT_NAV;
  const links = (
    <nav className="sidebar-nav" aria-label="Main">
      <p className="sidebar-caption">WORKSPACE</p>
      {nav.map((n) => (
        <NavLink key={n.to} to={n.to} end={n.end} onClick={() => setOpen(false)}
          className={({ isActive }) => cx('sidebar-link', isActive && 'active')}>
          <span className="nav-icon" aria-hidden="true">{n.icon}</span><span>{n.label}</span>
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="app-shell">
      {open && <div className="mobile-overlay" onClick={() => setOpen(false)} />}
      <aside className={cx('app-sidebar', open && 'mobile-open')}>
        <div className="brand-lockup">
          <span className="brand-mark">sr<span>.</span></span>
          <div><p className="brand-name">Campus<span>Kind</span></p><p className="brand-subtitle">STUDENT REWARDS</p></div>
          <button className="mobile-close" onClick={() => setOpen(false)} aria-label="Close menu">×</button>
        </div>
        <div className="portal-chip"><span className="portal-dot" />{isAdmin ? 'ADMINISTRATION' : 'STUDENT PORTAL'}</div>
        {links}
        <div className="sidebar-note"><span className="note-spark">✳</span><p>Make every contribution count.</p><small>Earn points. Celebrate progress.</small></div>
        <button className="sidebar-signout" onClick={() => { logout(); navigate('/login'); }}><span>↗</span> Sign out</button>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <button type="button" className="mobile-menu" onClick={() => setOpen(true)} aria-label="Open menu">☰</button>
          <div className="topbar-context"><span className="context-kicker">CAMPUSKIND</span><span className="context-divider">/</span><span>{isAdmin ? 'Administration' : 'Your space'}</span></div>
          <div className="topbar-right">
            <span className="topbar-date">A little progress, every day.</span>
            <div className="user-chip"><span className="user-avatar">{(user.full_name || 'U').split(' ').map((x) => x[0]).slice(0,2).join('').toUpperCase()}</span><span className="user-copy"><strong>{user.full_name}</strong><small>{isAdmin ? user.designation || 'Administrator' : user.register_number || 'Student'}</small></span></div>
          </div>
        </header>
        <main className="page-wrap"><Outlet /></main>
        <footer className="app-footer"><span>CampusKind</span><span>Points have no cash value and cannot be converted to money.</span></footer>
      </div>
    </div>
  );
}
