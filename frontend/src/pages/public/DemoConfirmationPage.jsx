import { Link, Navigate, useLocation } from 'react-router-dom';
import { Button } from '../../components/ui/Button.jsx';
import { PublicLayout } from '../../layouts/PublicLayout.jsx';
import styles from './publicPages.module.css';

export function DemoConfirmationPage() {
  const { state } = useLocation();
  if (!state?.submitted) return <Navigate to="/request-demo" replace />;
  return (
    <PublicLayout compactHeader>
      <section className={styles.confirmation}>
        <span className={styles.confirmationIcon} aria-hidden="true">
          ✓
        </span>
        <p className={styles.eyebrow}>REQUEST RECEIVED</p>
        <h1>Thanks for reaching out.</h1>
        <p>
          We’ve received your request. A member of the Classwise team will follow up through the
          contact details you provided.
        </p>
        <Button as={Link} to="/" size="form" variant="publicPrimary">
          Back to home
        </Button>
      </section>
    </PublicLayout>
  );
}
