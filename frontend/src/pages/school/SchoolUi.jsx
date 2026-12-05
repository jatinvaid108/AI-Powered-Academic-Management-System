import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '../../components/ui/Button.jsx';
import {
  Alert,
  EmptyState,
  ErrorState,
  Spinner,
  StatusBadge,
} from '../../components/ui/Feedback.jsx';
import { FormField, SelectField, TextInput } from '../../components/ui/FormField.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { allSchoolRecords } from '../../services/schoolApi.js';
import { recordId } from './schoolSchemas.js';
import styles from '../platform/platform.module.css';
import schoolStyles from './school.module.css';

export function useSchoolLoad(loader, key = '') {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState({});
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setState({});
    loader(controller.signal)
      .then((data) => {
        if (active) setState({ data });
      })
      .catch((error) => {
        if (active && error.name !== 'AbortError') setState({ error });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [loader, key, revision]);
  return { ...state, reload: useCallback(() => setRevision((value) => value + 1), []) };
}
export function LoadState({ state, children }) {
  if (state.error) return <ErrorState title={state.error.message} onRetry={state.reload} />;
  if (!state.data) return <Spinner />;
  return children(state.data);
}
const References = createContext(null);
export function SchoolReferences({ children }) {
  const load = useCallback(async (signal) => {
    const keys = ['sessions', 'classes', 'subjects', 'teachers'];
    const records = await Promise.all(keys.map((key) => allSchoolRecords(key, signal)));
    return Object.fromEntries(keys.map((key, index) => [key, records[index]]));
  }, []);
  const state = useSchoolLoad(load);
  return <References.Provider value={state}>{children}</References.Provider>;
}
export const useSchoolReferences = () => useContext(References);
export function referenceName(refs, source, value) {
  const row = refs?.[source]?.find((item) => recordId(item) === value);
  return row
    ? row.name || `${row.grade}${row.section ? ` · ${row.section}` : ''}`
    : value
      ? 'Record unavailable'
      : '—';
}
export function SchoolPage({ title, description, actions, children }) {
  return (
    <main className={styles.page}>
      <header>
        <div>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        <div className={styles.actions}>{actions}</div>
      </header>
      {children}
    </main>
  );
}
export function Badge({ status }) {
  return (
    <StatusBadge
      tone={
        ['ACTIVE', 'PRESENT', 'SUBMITTED'].includes(status)
          ? 'success'
          : ['DISABLED', 'INACTIVE', 'ABSENT'].includes(status)
            ? 'danger'
            : 'neutral'
      }
    >
      {status || 'Unmarked'}
    </StatusBadge>
  );
}
export function Stats({ items }) {
  return (
    <div className={styles.stats}>
      {items.map(([label, value, detail]) => (
        <article key={label} className={styles.stat}>
          <span>{label}</span>
          <strong>{value ?? '—'}</strong>
          {detail && <span>{detail}</span>}
        </article>
      ))}
    </div>
  );
}
export function AcademicForm({
  fields,
  schema,
  defaults = {},
  onSubmit,
  submitLabel = 'Save changes',
  onBusy = () => {},
  fixedSession,
}) {
  const refs = useSchoolReferences();
  const [error, setError] = useState('');
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: Object.fromEntries(
      fields.map((field) => [field.key, defaults[field.key] ?? (field.multiple ? [] : '')]),
    ),
  });
  const [sessionId, classId, kind] = useWatch({ control, name: ['sessionId', 'classId', 'kind'] });
  const selectedClass = refs?.data?.classes.find((row) => recordId(row) === classId);
  const submit = async (values) => {
    setError('');
    onBusy(true);
    try {
      await onSubmit(
        Object.fromEntries(
          Object.entries(values).filter(
            ([key, value]) => value !== '' || ['section', 'code'].includes(key),
          ),
        ),
      );
    } catch (failure) {
      setError(failure.message);
    } finally {
      onBusy(false);
    }
  };
  const needsRefs = fields.some((field) => field.source);
  if (needsRefs && !refs?.data) return <LoadState state={refs}>{() => null}</LoadState>;
  return (
    <form className={styles.form} onSubmit={handleSubmit(submit)} noValidate>
      {error && <Alert tone="danger">{error}</Alert>}
      {fields.map((field) => {
        if (field.key === 'subjectId' && kind === 'CLASS') return null;
        let choices = field.options;
        if (field.source) {
          let rows = refs.data[field.source];
          rows = rows.filter((row) => {
            if (field.source === 'sessions')
              return field.activeOnly ? row.status === 'ACTIVE' : row.status !== 'CLOSED';
            if (field.source === 'classes')
              return (
                row.status === 'ACTIVE' &&
                (!(sessionId || fixedSession) || row.sessionId === (sessionId || fixedSession))
              );
            if (field.source === 'teachers') return row.status === 'ACTIVE';
            if (field.source === 'subjects')
              return (
                row.status === 'ACTIVE' &&
                (field.key !== 'subjectId' || selectedClass?.subjectIds?.includes(recordId(row)))
              );
            return true;
          });
          choices = rows.map((row) => [
            recordId(row),
            referenceName(refs.data, field.source, recordId(row)),
          ]);
        }
        return (
          <FormField
            key={field.key}
            id={field.key}
            label={field.label}
            error={errors[field.key]?.message}
            required={!field.optional}
            hint={
              field.multiple
                ? 'Hold Ctrl / Command to select multiple subjects.'
                : field.key === 'endDateExclusive'
                  ? 'The end date is not included in the interval.'
                  : undefined
            }
          >
            {choices ? (
              <SelectField
                id={field.key}
                multiple={field.multiple}
                className={field.multiple ? schoolStyles.multi : undefined}
                error={errors[field.key]?.message}
                {...register(field.key)}
              >
                {!field.multiple && <option value="">Choose an option</option>}
                {choices.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </SelectField>
            ) : (
              <TextInput
                id={field.key}
                type={field.type || 'text'}
                maxLength={field.maxLength}
                error={errors[field.key]?.message}
                {...register(field.key)}
              />
            )}
          </FormField>
        );
      })}
      <Button type="submit" size="form" disabled={isSubmitting}>
        {isSubmitting ? 'Saving…' : submitLabel}
      </Button>
    </form>
  );
}
export function ActionDialog({ action, onClose, onComplete }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (body = {}) => {
    const result = await action.run(body);
    onComplete(
      result?.activation
        ? result.activation.acceptedByProvider
          ? 'Gmail accepted the activation email for processing. Inbox delivery is not confirmed.'
          : 'Account activation recorded. No email was sent; delivery is disabled or unavailable.'
        : 'Change saved.',
    );
  };
  return (
    <Modal title={action.title} busy={busy} onClose={onClose}>
      <div className={styles.form}>
        {action.description && <p>{action.description}</p>}
        {error && <Alert tone="danger">{error}</Alert>}
        {action.fields ? (
          <AcademicForm
            fields={action.fields}
            schema={action.schema}
            defaults={action.defaults}
            fixedSession={action.fixedSession}
            onBusy={setBusy}
            onSubmit={submit}
            submitLabel={action.submitLabel || 'Save changes'}
          />
        ) : (
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await submit();
              } catch (failure) {
                setError(failure.message);
                setBusy(false);
              }
            }}
          >
            {busy ? 'Saving…' : 'Confirm'}
          </Button>
        )}
        <Button variant="appSecondary" disabled={busy} onClick={onClose}>
          Cancel
        </Button>
      </div>
    </Modal>
  );
}
export function NoRecords({ title = 'No records found' }) {
  return (
    <EmptyState
      title={title}
      description="Adjust filters or create the required academic records."
    />
  );
}
