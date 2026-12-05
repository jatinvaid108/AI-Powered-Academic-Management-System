import styles from './ui.module.css';

export function Button({
  children,
  className = '',
  variant = 'appPrimary',
  size = 'dashboard',
  as: Component = 'button',
  type = 'button',
  ...props
}) {
  return (
    <Component
      type={Component === 'button' ? type : undefined}
      className={`${styles.button} ${styles[variant]} ${styles[size]} ${className}`}
      {...props}
    >
      {children}
    </Component>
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
