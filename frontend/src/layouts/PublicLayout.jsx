import { Link } from 'react-router-dom';
import { BrandMark } from '../components/ui/BrandMark.jsx';
import { Button } from '../components/ui/Button.jsx';
import styles from './layouts.module.css';

export function PublicHeader({ compact = false }) {
  return (
    <header className={styles.publicHeader}>
      <BrandMark />
      {compact ? (
        <Link className={styles.backHome} to="/">
          ← Back to home
        </Link>
      ) : (
        <>
          <nav className={styles.publicNav} aria-label="Primary navigation">
            <a href="/#platform">Platform</a>
            <span aria-disabled="true">Solutions</span>
            <span aria-disabled="true">Resources</span>
            <span aria-disabled="true">Pricing</span>
          </nav>
          <div className={styles.publicActions}>
            <Link to="/login" className={styles.headerLogin}>
              Log in
            </Link>
            <Link to="/request-demo">
              <Button variant="publicPrimary">Book a demo</Button>
            </Link>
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
        <span>Privacy</span>
        <span>Security</span>
        <span>Contact</span>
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
