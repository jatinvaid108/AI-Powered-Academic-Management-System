import { Link } from 'react-router-dom';
import { useState } from 'react';
import { BrandMark } from '../components/ui/BrandMark.jsx';
import { Button } from '../components/ui/Button.jsx';
import styles from './layouts.module.css';

export function PublicHeader({ compact = false }) {
  const [open, setOpen] = useState(false);
  return (
    <header className={styles.publicHeader}>
      <BrandMark />
      {compact ? (
        <Link className={styles.backHome} to="/">
          ← Back to home
        </Link>
      ) : (
        <>
          <nav
            className={`${styles.publicNav} ${open ? styles.publicNavOpen : ''}`}
            aria-label="Primary navigation"
          >
            <a href="/#platform">Platform</a>
            <a href="/#roles">For your team</a>
            <a href="/#how-it-works">How it works</a>
            <a href="/#questions">Questions</a>
            <Link to="/login">Staff login</Link>
          </nav>
          <div className={styles.publicActions}>
            <Link to="/login" className={styles.headerLogin}>
              Log in
            </Link>
            <Button as={Link} to="/request-demo" size="navigation" variant="publicPrimary">
              Book a demo
            </Button>
            <button
              className={styles.publicMenu}
              aria-expanded={open}
              aria-label="Toggle public navigation"
              onClick={() => setOpen((value) => !value)}
            >
              Menu
            </button>
          </div>
        </>
      )}
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className={styles.publicFooter}>
      <div>
        <BrandMark inverse />
        <p>Calmer operations for every school day.</p>
      </div>
      <nav aria-label="Footer">
        <Link to="/#platform">Platform</Link>
        <Link to="/request-demo">Contact the team</Link>
        <Link to="/login">Staff login</Link>
        <span>© 2026 Classwise</span>
      </nav>
    </footer>
  );
}

export function PublicLayout({ children, compactHeader = false }) {
  return (
    <div className={styles.publicShell}>
      <PublicHeader compact={compactHeader} />
      <main>{children}</main>
      <PublicFooter />
    </div>
  );
}

export function AuthLayout({ children }) {
  return <main className={styles.authShell}>{children}</main>;
}
