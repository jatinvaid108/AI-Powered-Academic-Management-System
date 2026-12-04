import styles from './ui.module.css';

export function Alert({ children, tone = 'info' }) {
  return (
    <div
      className={`${styles.alert} ${styles[`alert${tone[0].toUpperCase()}${tone.slice(1)}`]}`}
      role={tone === 'danger' ? 'alert' : 'status'}
    >
      {children}
    </div>
  );
}

export function StatusBadge({ children, tone = 'neutral' }) {
  return (
    <span className={`${styles.badge} ${styles[`badge${tone[0].toUpperCase()}${tone.slice(1)}`]}`}>
      {children}
    </span>
  );
}

export function Spinner({ label = 'Loading' }) {
  return (
    <span className={styles.spinner} role="status">
      <span className="srOnly">{label}</span>
    </span>
  );
}

export function Skeleton({ className = '' }) {
  return <span className={`${styles.skeleton} ${className}`} aria-hidden="true" />;
}

export function EmptyState({ title = 'Nothing here yet', description }) {
  return (
    <section className={styles.emptyState}>
      <h2>{title}</h2>
      {description && <p>{description}</p>}
    </section>
  );
}

export function ErrorState({ title = 'We could not load this', onRetry }) {
  return (
    <section className={styles.emptyState} role="alert">
      <h2>{title}</h2>
      {onRetry && (
        <button className={styles.textLink} onClick={onRetry}>
          Try again
        </button>
      )}
    </section>
  );
}
