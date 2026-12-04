import { Menu, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { BrandMark } from '../components/ui/BrandMark.jsx';
import { IconButton } from '../components/ui/Button.jsx';
import { navigationByRole, roleHome } from '../config/navigation.js';
import { Alert } from '../components/ui/Feedback.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import styles from './layouts.module.css';

function initials(value = '') {
  return value
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function NavContent({ onNavigate }) {
  const { user } = useAuth();
  const groups = navigationByRole[user.role] || [];
  const normalized = groups[0]?.items ? groups : [{ heading: 'WORKSPACE', items: groups }];
  return (
    <>
      {normalized.map((group) => (
        <section className={styles.navGroup} key={group.heading}>
          <h2>{group.heading}</h2>
          {group.items.map((item) => (
            <NavLink
              end={item.to.endsWith('dashboard')}
              className={({ isActive }) => `${styles.appNavLink} ${isActive ? styles.active : ''}`}
              key={item.to}
              to={item.to}
              onClick={onNavigate}
            >
              <span aria-hidden="true" />
              {item.label}
            </NavLink>
          ))}
        </section>
      ))}
    </>
  );
}

export function AppLayout({ children }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const sidebarRef = useRef(null);
  useEffect(() => {
    if (!open || !window.matchMedia?.('(max-width: 767px)').matches) return;
    const previous = document.activeElement;
    const controls = () => [
      ...sidebarRef.current.querySelectorAll('a[href], button:not(:disabled)'),
    ];
    controls()[0]?.focus();
    const handleKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
      if (event.key === 'Tab') {
        const items = controls();
        if (event.shiftKey && document.activeElement === items[0]) {
          event.preventDefault();
          items.at(-1)?.focus();
        } else if (!event.shiftKey && document.activeElement === items.at(-1)) {
          event.preventDefault();
          items[0]?.focus();
        }
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('keydown', handleKey);
      if (previous?.isConnected) previous.focus();
    };
  }, [open]);
  const [logoutError, setLogoutError] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const location = useLocation();
  const title =
    location.pathname
      .split('/')
      .filter(Boolean)
      .slice(1)
      .map((part) => (part.length === 24 ? 'Details' : part.replaceAll('-', ' ')))
      .join(' / ') || 'Overview';
  const signOut = async () => {
    setSigningOut(true);
    setLogoutError('');
    try {
      await logout();
    } catch (error) {
      setLogoutError(`Sign out failed. ${error.message}`);
    } finally {
      setSigningOut(false);
    }
  };
  return (
    <div className={styles.appShell}>
      <aside
        ref={sidebarRef}
        className={`${styles.sidebar} ${open ? styles.sidebarOpen : ''}`}
        aria-label="Workspace navigation"
      >
        <div className={styles.sidebarTop}>
          {open && (
            <IconButton
              className={styles.mobileMenu}
              label="Close workspace navigation"
              onClick={() => setOpen(false)}
            >
              <X size={20} />
            </IconButton>
          )}
          <BrandMark />
          <div className={styles.schoolIdentity}>
            <span>{user.schoolId ? 'DS' : 'CW'}</span>
            <div>
              <strong>{user.schoolId ? 'School workspace' : 'Classwise platform'}</strong>
              <small>{user.schoolId ? 'Academic workspace' : 'Platform workspace'}</small>
            </div>
          </div>
          <NavContent onNavigate={() => setOpen(false)} />
        </div>
        <div className={styles.accountFooter}>
          <div className={styles.accountRow}>
            <span>{initials(user.name)}</span>
            <div>
              <strong>{user.name}</strong>
              <small>{user.role.replace('_', ' ')}</small>
            </div>
          </div>
          {logoutError && <Alert tone="danger">{logoutError}</Alert>}
          <button className={styles.signOut} disabled={signingOut} onClick={signOut}>
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </aside>
      {open && (
        <button
          className={styles.navOverlay}
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <section className={styles.workspace}>
        <header className={styles.topbar}>
          <div className={styles.breadcrumb}>
            Workspace <span>/</span> {title}
          </div>
          <div className={styles.topbarActions}>
            <Link
              to={roleHome[user.role].replace('/dashboard', '/settings')}
              aria-label="Account settings"
              className={styles.topAvatar}
            >
              {initials(user.name)}
            </Link>
            <IconButton
              className={styles.mobileMenu}
              label={open ? 'Close navigation' : 'Open navigation'}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <X size={20} /> : <Menu size={20} />}
            </IconButton>
          </div>
        </header>
        {children}
      </section>
    </div>
  );
}
