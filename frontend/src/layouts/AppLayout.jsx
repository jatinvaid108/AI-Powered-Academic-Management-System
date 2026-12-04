import { Menu, Search, X } from 'lucide-react';
import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { BrandMark } from '../components/ui/BrandMark.jsx';
import { IconButton } from '../components/ui/Button.jsx';
import { navigationByRole } from '../config/navigation.js';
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
  return (
    <div className={styles.appShell}>
      <aside
        className={`${styles.sidebar} ${open ? styles.sidebarOpen : ''}`}
        aria-label="Workspace navigation"
      >
        <div className={styles.sidebarTop}>
          <BrandMark />
          <div className={styles.schoolIdentity}>
            <span>{user.schoolId ? 'DS' : 'CW'}</span>
            <div>
              <strong>{user.schoolId ? 'Demo School A' : 'Classwise platform'}</strong>
              <small>
                {user.role === 'SCHOOL_ADMIN' ? 'School workspace' : 'Platform workspace'}
              </small>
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
          <button className={styles.signOut} onClick={logout}>
            Sign out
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
            Workspace <span>/</span> Overview
          </div>
          <div className={styles.topbarActions}>
            <label className={styles.search}>
              <Search size={15} aria-hidden="true" />
              <input aria-label="Search workspace" placeholder="Search workspace" disabled />
              <kbd>⌘ K</kbd>
            </label>
            <span className={styles.sessionBadge}>2026–27</span>
            <span className={styles.topAvatar}>{initials(user.name)}</span>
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
