import styles from './ui.module.css';

export function Button({
  children,
  className = '',
  variant = 'appPrimary',
  type = 'button',
  ...props
}) {
  return (
    <button type={type} className={`${styles.button} ${styles[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function IconButton({ label, children, className = '', ...props }) {
  return (
    <button
      type="button"
      className={`${styles.iconButton} ${className}`}
      aria-label={label}
      {...props}
    >
      {children}
    </button>
  );
}
