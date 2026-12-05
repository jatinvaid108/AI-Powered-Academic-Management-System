import { zodResolver } from '@hookform/resolvers/zod';
import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { Button } from '../../components/ui/Button.jsx';
import { DataTable, Pagination } from '../../components/ui/DataTable.jsx';
import {
  Alert,
  EmptyState,
  ErrorState,
  Spinner,
  StatusBadge,
} from '../../components/ui/Feedback.jsx';
import { FormField, SelectField, TextInput } from '../../components/ui/FormField.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { platformApi } from '../../services/platformApi.js';
import { AccountSettingsPage } from '../auth/AccountPages.jsx';
import styles from './platform.module.css';

const id = (row) => row._id || row.id;
const schoolUrl = (row) => `/super-admin/schools/${id(row)}`;
const date = (value) => (value ? new Date(value).toLocaleString() : '—');
const label = (value = '') => value.replaceAll('_', ' ').toLowerCase();
const sum = (value = {}) => Object.values(value).reduce((total, count) => total + count, 0);
const statuses = {
  schools: ['ACTIVE', 'SUSPENDED'],
  admins: ['INVITED', 'ACTIVE', 'DISABLED'],
  'demo-requests': ['NEW', 'CONTACTED', 'CLOSED'],
};

function Badge({ status }) {
  return (
    <StatusBadge
      tone={
        status === 'ACTIVE' || status === 'CONTACTED'
          ? 'success'
          : status === 'DISABLED' || status === 'SUSPENDED'
            ? 'danger'
            : 'primary'
      }
    >
      {status}
    </StatusBadge>
  );
}

function useResource(load, key) {
  const [result, setResult] = useState({ key: null });
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((value) => value + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    load(controller.signal)
      .then((data) => {
        if (active) setResult({ key, revision, data });
      })
      .catch((error) => {
        if (active && error.name !== 'AbortError') setResult({ key, revision, error });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [load, key, revision]);
  return { ...result, loading: result.key !== key || result.revision !== revision, reload };
}

function ResourceState({ resource, children }) {
  if (resource.loading) return <Spinner />;
  if (resource.error)
    return <ErrorState title={resource.error.message} onRetry={resource.reload} />;
  return children(resource.data);
}

function Page({ title, description, actions, children }) {
  return (
    <main className={styles.page}>
      <header>
        <div>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </header>
      {children}
    </main>
  );
}

function Directory({ resource, kind, columns, revision = 0 }) {
  const [params, setParams] = useSearchParams();
  const rawPage = Number(params.get('page'));
  const page = Number.isInteger(rawPage) && rawPage > 0 && rawPage <= 10000 ? rawPage : 1;
  const search = (params.get('search') || '').slice(0, 100);
  const status = statuses[kind].includes(params.get('status')) ? params.get('status') : '';
  const sort = params.get('sort') === 'name' ? 'name' : 'recent';
  const key = JSON.stringify({ resource, page, search, status, sort, revision });
  const load = useCallback(
    (signal) =>
      platformApi.list(
        resource,
        { page, limit: 10, search, status, ...(kind === 'schools' ? { sort } : {}) },
        signal,
      ),
    [resource, page, search, status, sort, kind],
  );
  const result = useResource(load, key);
  const filter = (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setParams(
      Object.fromEntries(Object.entries({ ...values, page: '1' }).filter(([, value]) => value)),
    );
  };
  return (
    <section className={styles.card}>
      <form
        key={`${resource}-${search}-${status}-${sort}`}
        className={styles.filters}
        onSubmit={filter}
      >
        <label>
          Search
          <TextInput
            name="search"
            aria-label="Search records"
            defaultValue={search}
            maxLength={100}
            placeholder="Search records"
          />
        </label>
        <label>
          Status
          <SelectField name="status" aria-label="Filter by status" defaultValue={status}>
            <option value="">All statuses</option>
            {statuses[kind].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </SelectField>
        </label>
        {kind === 'schools' && (
          <label>
            Sort
            <SelectField name="sort" aria-label="Sort schools" defaultValue={sort}>
              <option value="recent">Most recent</option>
              <option value="name">School name</option>
            </SelectField>
          </label>
        )}
        <Button type="submit" variant="appSecondary">
          Apply filters
        </Button>
      </form>
      <ResourceState resource={result}>
        {(data) => (
          <>
            <p>
              {data.total} {data.total === 1 ? 'record' : 'records'}
            </p>
            {data.items.length ? (
              <DataTable rows={data.items} columns={columns} getKey={id} />
            ) : (
              <EmptyState title="No records found" description="Try another search or filter." />
            )}
            <Pagination
              page={page}
              totalPages={Math.max(page, Math.ceil(data.total / data.limit))}
              onChange={(next) => setParams({ ...Object.fromEntries(params), page: String(next) })}
            />
          </>
        )}
      </ResourceState>
    </section>
  );
}

function ConfirmAction({ action, onClose, onDone }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await action.run();
      const notice = result.activation
        ? result.activation.acceptedByProvider
          ? 'Gmail accepted the activation email for processing. Inbox delivery is not confirmed.'
          : 'Activation recorded. No email was sent; delivery is disabled or unavailable.'
        : 'Change saved.';
      onDone(notice);
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };
  return (
    <Modal title={action.title} busy={busy} onClose={onClose}>
      <div className={styles.form}>
        <p>{action.description}</p>
        {error && <Alert tone="danger">{error}</Alert>}
        <div className={styles.actions}>
          <Button disabled={busy} onClick={submit}>
            {busy ? 'Saving…' : 'Confirm'}
          </Button>
          <Button variant="appSecondary" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </Modal>
  );
}

const schoolColumns = [
  {
    key: 'name',
    label: 'School',
    render: (row) => (
      <Link className={styles.link} to={schoolUrl(row)}>
        {row.name}
      </Link>
    ),
  },
  { key: 'schoolCode', label: 'Code' },
  { key: 'status', label: 'Status', render: (row) => <Badge status={row.status} /> },
  { key: 'createdAt', label: 'Registered', render: (row) => date(row.createdAt) },
];

export function PlatformDashboard() {
  const load = useCallback((signal) => platformApi.overview(signal), []);
  const result = useResource(load, 'overview');
  return (
    <Page
      title="Platform overview"
      description="School access, administrator accounts and demo inquiries."
      actions={
        <>
          <Button as={Link} to="/super-admin/schools/new">
            Register school
          </Button>
          <Button as={Link} variant="appSecondary" to="/super-admin/demo-requests">
            Review inquiries
          </Button>
        </>
      }
    >
      <ResourceState resource={result}>
        {(data) => (
          <>
            <div className={styles.stats}>
              {[
                [
                  'Registered schools',
                  data.schools.total,
                  `${data.schools.ACTIVE} active · ${data.schools.SUSPENDED} suspended`,
                ],
                [
                  'School administrators',
                  sum(data.schoolAdmins),
                  `${data.schoolAdmins.ACTIVE} active · ${data.schoolAdmins.DISABLED} disabled`,
                ],
                ['Awaiting activation', data.schoolAdmins.INVITED, 'Invited School Admin accounts'],
                [
                  'New demo inquiries',
                  data.demoRequests.NEW,
                  `${data.demoRequests.CONTACTED} contacted · ${data.demoRequests.CLOSED} closed`,
                ],
              ].map(([title, value, hint]) => (
                <article className={styles.stat} key={title}>
                  <span>{title}</span>
                  <strong>{value}</strong>
                  <span>{hint}</span>
                </article>
              ))}
            </div>
            <section className={styles.card}>
              <header>
                <h2>Recently registered schools</h2>
                <Link className={styles.link} to="/super-admin/schools">
                  View all schools
                </Link>
              </header>
              {data.recentSchools.length ? (
                <DataTable columns={schoolColumns} rows={data.recentSchools} getKey={id} />
              ) : (
                <EmptyState title="No schools registered" />
              )}
            </section>
            <section className={styles.card}>
              <h2>Platform activity</h2>
              {data.activity.length ? (
                <ul className={styles.activity}>
                  {data.activity.map((entry, index) => (
                    <li key={entry._id || index}>
                      <span>{label(entry.action)}</span>
                      <time dateTime={entry.occurredAt}>{date(entry.occurredAt)}</time>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No recent administrative activity.</p>
              )}
            </section>
          </>
        )}
      </ResourceState>
    </Page>
  );
}

export function SchoolDirectory() {
  return (
    <Page
      title="Schools"
      description="Manage institution details and platform access."
      actions={
        <Button as={Link} to="/super-admin/schools/new">
          Register school
        </Button>
      }
    >
      <Directory resource="schools" kind="schools" columns={schoolColumns} />
    </Page>
  );
}

const optionalEmail = z.union([z.literal(''), z.email('Enter a valid email address.').max(254)]);
const schoolSchema = z.object({
  schoolCode: z.string().trim().min(1, 'Enter a school code.').max(80),
  name: z.string().trim().min(1, 'Enter the school name.').max(160),
  contactName: z.string().trim().max(120),
  contactEmail: optionalEmail,
  timezone: z.string().trim().max(100),
});
function SchoolForm({ school, onSaved }) {
  const editing = Boolean(school);
  const [error, setError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(editing ? schoolSchema.omit({ schoolCode: true }) : schoolSchema),
    defaultValues: {
      schoolCode: '',
      name: '',
      contactName: '',
      contactEmail: '',
      timezone: '',
      ...school,
    },
  });
  const submit = async (values) => {
    setError('');
    // Empty optional email cannot be sent to the current backend schema.
    const body = Object.fromEntries(
      Object.entries(values).filter(([key, value]) => key !== 'contactEmail' || value !== ''),
    );
    try {
      onSaved(
        await (editing
          ? platformApi.update(`schools/${id(school)}`, body)
          : platformApi.create('schools', body)),
      );
    } catch (failure) {
      setError(failure.message);
    }
  };
  return (
    <form className={styles.form} onSubmit={handleSubmit(submit)} noValidate>
      {error && <Alert tone="danger">{error}</Alert>}
      {(!editing ? [['schoolCode', 'School code', 80]] : [])
        .concat([
          ['name', 'School name', 160],
          ['contactName', 'Contact name', 120],
          ['contactEmail', 'Contact email', 254],
          ['timezone', 'Timezone (optional)', 100],
        ])
        .map(([key, title, max]) => (
          <FormField
            key={key}
            id={key}
            label={title}
            required={['schoolCode', 'name'].includes(key)}
            error={errors[key]?.message}
            hint={
              key === 'contactEmail' && editing
                ? 'Leave blank to retain the existing address. Clearing it is not supported by the API.'
                : key === 'timezone'
                  ? 'For example, Asia/Kolkata. No timezone is assigned automatically.'
                  : undefined
            }
          >
            <TextInput
              id={key}
              type={key === 'contactEmail' ? 'email' : 'text'}
              maxLength={max}
              error={errors[key]?.message}
              {...register(key)}
            />
          </FormField>
        ))}
      <Button type="submit" size="form" disabled={isSubmitting}>
        {isSubmitting ? 'Saving…' : editing ? 'Save school information' : 'Register school'}
      </Button>
    </form>
  );
}

export function RegisterSchool() {
  const navigate = useNavigate();
  return (
    <Page
      title="Register school"
      description="Create an institution, then provision its School Admin."
      actions={
        <Link className={styles.link} to="/super-admin/schools">
          Back to schools
        </Link>
      }
    >
      <section className={styles.card}>
        <SchoolForm
          onSaved={({ school }) => navigate(schoolUrl(school), { state: { created: true } })}
        />
      </section>
    </Page>
  );
}

export function SchoolDetail() {
  const { schoolId } = useParams();
  const load = useCallback(
    (signal) => platformApi.detail(`schools/${schoolId}`, signal),
    [schoolId],
  );
  const result = useResource(load, schoolId);
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState('');
  const [action, setAction] = useState(null);
  return (
    <Page
      title="School details"
      actions={
        <Link className={styles.link} to="/super-admin/schools">
          Back to schools
        </Link>
      }
    >
      {notice && <Alert tone="success">{notice}</Alert>}
      <ResourceState resource={result}>
        {({ school }) => (
          <>
            <section className={styles.card}>
              <header>
                <h2>{school.name}</h2>
                <Badge status={school.status} />
              </header>
              <dl className={styles.details}>
                {[
                  ['School code', school.schoolCode],
                  ['Contact name', school.contactName],
                  ['Contact email', school.contactEmail],
                  ['Timezone', school.timezone],
                  ['Registered', date(school.createdAt)],
                  ['Status changed', date(school.statusChangedAt)],
                ].map(([title, value]) => (
                  <Detail key={title} title={title} value={value} />
                ))}
              </dl>
              <div className={styles.actions}>
                <Button variant="appSecondary" onClick={() => setEditing((value) => !value)}>
                  {editing ? 'Cancel editing' : 'Edit information'}
                </Button>
                <Button as={Link} to={`${schoolUrl(school)}/admins`}>
                  Manage administrators
                </Button>
                <Button
                  variant="appSecondary"
                  onClick={() =>
                    setAction({
                      title: school.status === 'ACTIVE' ? 'Suspend school?' : 'Reactivate school?',
                      description:
                        school.status === 'ACTIVE'
                          ? 'All school users will lose access and their active sessions will be revoked. Academic records are retained.'
                          : 'School access will be restored. Previously revoked sessions remain signed out.',
                      run: () =>
                        platformApi.update(`schools/${schoolId}/status`, {
                          status: school.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                        }),
                    })
                  }
                >
                  {school.status === 'ACTIVE' ? 'Suspend school' : 'Reactivate school'}
                </Button>
              </div>
            </section>
            {editing && (
              <section className={styles.card}>
                <h2>Edit information</h2>
                <SchoolForm
                  key={id(school)}
                  school={school}
                  onSaved={() => {
                    setEditing(false);
                    setNotice('School information saved.');
                    result.reload();
                  }}
                />
              </section>
            )}
          </>
        )}
      </ResourceState>
      {action && (
        <ConfirmAction
          action={action}
          onClose={() => setAction(null)}
          onDone={(text) => {
            setAction(null);
            setNotice(text);
            result.reload();
          }}
        />
      )}
    </Page>
  );
}

function Detail({ title, value }) {
  return (
    <>
      <dt>{title}</dt>
      <dd>{value || '—'}</dd>
    </>
  );
}

function ProvisionAdmin({ schoolId, onSaved, onBusy }) {
  const [error, setError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(
      z.object({
        name: z.string().trim().min(1, 'Enter a name.').max(120),
        email: z.email('Enter a valid email address.').max(254),
      }),
    ),
  });
  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={handleSubmit(async (body) => {
        setError('');
        onBusy(true);
        try {
          onSaved(await platformApi.create(`schools/${schoolId}/admins`, body));
        } catch (failure) {
          setError(failure.message);
        } finally {
          onBusy(false);
        }
      })}
    >
      <p>
        An invited account is created. The administrator must activate it through the configured
        delivery channel.
      </p>
      {error && <Alert tone="danger">{error}</Alert>}
      {['name', 'email'].map((key) => (
        <FormField
          id={key}
          key={key}
          label={key === 'name' ? 'Administrator name' : 'Administrator email'}
          error={errors[key]?.message}
        >
          <TextInput
            id={key}
            type={key === 'email' ? 'email' : 'text'}
            error={errors[key]?.message}
            {...register(key)}
          />
        </FormField>
      ))}
      <Button size="form" type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Provisioning…' : 'Provision account'}
      </Button>
    </form>
  );
}

export function SchoolAdmins() {
  const { schoolId } = useParams();
  const load = useCallback(
    (signal) => platformApi.detail(`schools/${schoolId}`, signal),
    [schoolId],
  );
  const school = useResource(load, schoolId);
  const [provisioning, setProvisioning] = useState(false);
  const [provisionBusy, setProvisionBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState('');
  const [action, setAction] = useState(null);
  const complete = (text) => {
    setAction(null);
    setNotice(text);
    setRevision((value) => value + 1);
  };
  const changeStatus = (row, status) =>
    setAction({
      title: `Set account to ${label(status)}?`,
      description:
        status === 'DISABLED'
          ? 'This revokes active sessions and unused activation or recovery links.'
          : status === 'INVITED'
            ? 'Only an unactivated disabled account can return to invited. Reissue activation after restoring it. The server validates eligibility.'
            : 'Only a previously activated disabled account can return to active. The server validates eligibility.',
      run: () => platformApi.update(`schools/${schoolId}/admins/${id(row)}/status`, { status }),
    });
  const columns = [
    { key: 'name', label: 'Name' },
    { key: 'email', label: 'Email' },
    { key: 'status', label: 'Status', render: (row) => <Badge status={row.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <div className={styles.actions}>
          {row.status === 'INVITED' && (
            <Button
              size="small"
              variant="appSecondary"
              onClick={() =>
                setAction({
                  title: 'Reissue activation?',
                  description:
                    'Earlier unused activation links will be revoked. Delivery depends on the configured channel.',
                  run: () =>
                    platformApi.create(`schools/${schoolId}/admins/${id(row)}/reissue-activation`),
                })
              }
            >
              Reissue activation
            </Button>
          )}
          {row.status !== 'DISABLED' ? (
            <Button
              size="small"
              variant="appSecondary"
              onClick={() => changeStatus(row, 'DISABLED')}
            >
              Disable
            </Button>
          ) : (
            <>
              <Button
                size="small"
                variant="appSecondary"
                onClick={() => changeStatus(row, 'ACTIVE')}
              >
                Restore activated account
              </Button>
              <Button
                size="small"
                variant="appSecondary"
                onClick={() => changeStatus(row, 'INVITED')}
              >
                Restore unactivated account
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];
  return (
    <Page
      title="School administrators"
      actions={
        <Link className={styles.link} to={`/super-admin/schools/${schoolId}`}>
          Back to school
        </Link>
      }
    >
      {notice && <Alert>{notice}</Alert>}
      <ResourceState resource={school}>
        {(data) => (
          <section className={styles.card}>
            <header>
              <div>
                <h2>{data.school.name}</h2>
                <p>{data.school.schoolCode}</p>
              </div>
              <Button
                disabled={data.school.status !== 'ACTIVE'}
                onClick={() => setProvisioning(true)}
              >
                Provision School Admin
              </Button>
            </header>
            {data.school.status !== 'ACTIVE' && (
              <Alert>Reactivate this school before provisioning administrators.</Alert>
            )}
          </section>
        )}
      </ResourceState>
      {!school.loading && !school.error && (
        <Directory
          resource={`schools/${schoolId}/admins`}
          kind="admins"
          columns={columns}
          revision={revision}
        />
      )}
      {provisioning && (
        <Modal
          title="Provision School Admin"
          busy={provisionBusy}
          onClose={() => setProvisioning(false)}
        >
          <ProvisionAdmin
            onBusy={setProvisionBusy}
            schoolId={schoolId}
            onSaved={(data) => {
              setProvisioning(false);
              complete(
                data.activation.acceptedByProvider
                  ? 'Account provisioned. Gmail accepted the activation email for processing. Inbox delivery is not confirmed.'
                  : 'Account provisioned. No activation email was sent; delivery is disabled or unavailable.',
              );
            }}
          />
        </Modal>
      )}
      {action && (
        <ConfirmAction action={action} onClose={() => setAction(null)} onDone={complete} />
      )}
    </Page>
  );
}

export function DemoInbox() {
  const columns = [
    {
      key: 'institutionName',
      label: 'Institution',
      render: (row) => (
        <Link className={styles.link} to={`/super-admin/demo-requests/${id(row)}`}>
          {row.institutionName}
        </Link>
      ),
    },
    { key: 'fullName', label: 'Contact' },
    { key: 'workEmail', label: 'Email' },
    { key: 'status', label: 'Status', render: (row) => <Badge status={row.status} /> },
    { key: 'createdAt', label: 'Received', render: (row) => date(row.createdAt) },
  ];
  return (
    <Page
      title="Demo inquiries"
      description="Review requests and record manual follow-up. No automated school registration or email is sent."
    >
      <Directory resource="demo-requests" kind="demo-requests" columns={columns} />
    </Page>
  );
}

export function DemoDetail() {
  const { requestId } = useParams();
  const load = useCallback(
    (signal) => platformApi.detail(`demo-requests/${requestId}`, signal),
    [requestId],
  );
  const result = useResource(load, requestId);
  const [action, setAction] = useState(null);
  const [notice, setNotice] = useState('');
  return (
    <Page
      title="Demo request"
      actions={
        <Link className={styles.link} to="/super-admin/demo-requests">
          Back to inquiries
        </Link>
      }
    >
      {notice && <Alert tone="success">{notice}</Alert>}
      <ResourceState resource={result}>
        {({ demoRequest: row }) => (
          <section className={styles.card}>
            <header>
              <h2>{row.institutionName}</h2>
              <Badge status={row.status} />
            </header>
            <dl className={styles.details}>
              {[
                ['Contact', row.fullName],
                ['Work email', row.workEmail],
                ['Role', row.requesterRole],
                ['School size', row.schoolSizeRange],
                ['Priorities', row.priorities],
                ['Received', date(row.createdAt)],
                ['Last handled', date(row.handledAt)],
              ].map(([title, value]) => (
                <Detail key={title} title={title} value={value} />
              ))}
            </dl>
            <div className={styles.actions}>
              {statuses['demo-requests']
                .filter((status) => status !== row.status)
                .map((status) => (
                  <Button
                    key={status}
                    variant="appSecondary"
                    onClick={() =>
                      setAction({
                        title: `Mark as ${label(status)}?`,
                        description:
                          status === 'NEW'
                            ? 'This clears the handled-by and handled-at fields.'
                            : 'Record the follow-up status. This does not send a message or book a meeting.',
                        run: () =>
                          platformApi.update(`demo-requests/${requestId}/status`, { status }),
                      })
                    }
                  >
                    Mark {label(status)}
                  </Button>
                ))}
              <Button as={Link} to="/super-admin/schools/new">
                Register a school
              </Button>
            </div>
          </section>
        )}
      </ResourceState>
      {action && (
        <ConfirmAction
          action={action}
          onClose={() => setAction(null)}
          onDone={(text) => {
            setAction(null);
            setNotice(text);
            result.reload();
          }}
        />
      )}
    </Page>
  );
}

export function PlatformRoutes() {
  return (
    <Routes>
      <Route index element={<PlatformDashboard />} />
      <Route path="dashboard" element={<PlatformDashboard />} />
      <Route path="schools" element={<SchoolDirectory />} />
      <Route path="schools/new" element={<RegisterSchool />} />
      <Route path="schools/:schoolId" element={<SchoolDetail />} />
      <Route path="schools/:schoolId/admins" element={<SchoolAdmins />} />
      <Route path="demo-requests" element={<DemoInbox />} />
      <Route path="demo-requests/:requestId" element={<DemoDetail />} />
      <Route path="settings" element={<AccountSettingsPage />} />
      <Route
        path="*"
        element={
          <Page title="Page not found">
            <Link to="/super-admin/dashboard">Return to overview</Link>
          </Page>
        }
      />
    </Routes>
  );
}
