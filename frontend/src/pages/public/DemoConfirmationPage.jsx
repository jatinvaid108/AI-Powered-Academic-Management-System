import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button.jsx';
import { PublicLayout } from '../../layouts/PublicLayout.jsx';
import styles from './publicPages.module.css';

export function DemoConfirmationPage() {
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
        <Link to="/">
          <Button variant="publicPrimary">Back to home</Button>
        </Link>
      </section>
    </PublicLayout>
  );
}
