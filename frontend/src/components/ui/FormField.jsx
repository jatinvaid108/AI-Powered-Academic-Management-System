import styles from './ui.module.css';

export function FormField({ error, label, required, id, children, hint }) {
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className={styles.field}>
      <label htmlFor={id}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {children}
      {hint && !error && <p className={styles.hint}>{hint}</p>}
      {error && (
        <p id={errorId} className={styles.fieldError} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextInput({ error, id, ...props }) {
  return (
    <input
      id={id}
      className={`${styles.input} ${error ? styles.inputError : ''}`}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `${id}-error` : undefined}
      {...props}
    />
  );
}

export function SelectField({ error, id, children, ...props }) {
  return (
    <select
      id={id}
      className={`${styles.input} ${styles.select} ${error ? styles.inputError : ''}`}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `${id}-error` : undefined}
      {...props}
    >
      {children}
    </select>
  );
}
