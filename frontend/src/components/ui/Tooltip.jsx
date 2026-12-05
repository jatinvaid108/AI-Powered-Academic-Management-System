import styles from './ui.module.css';

export function Tooltip({ children, text }) {
  return (
    <span className={styles.tooltip} tabIndex={0}>
      {children}
      <span role="tooltip">{text}</span>
    </span>
  );
}
