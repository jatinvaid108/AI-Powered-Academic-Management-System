import { Link } from 'react-router-dom';
import styles from './ui.module.css';

export function BrandMark({ to = '/', inverse = false }) {
  return (
    <Link
      className={`${styles.brand} ${inverse ? styles.brandInverse : ''}`}
      to={to}
      aria-label="Classwise home"
    >
      <span className={styles.brandDot} aria-hidden="true" />
      <span>Classwise</span>
    </Link>
  );
}
