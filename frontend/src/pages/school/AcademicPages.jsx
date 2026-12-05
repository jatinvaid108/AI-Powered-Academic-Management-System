import { lazy, Suspense, useCallback, useState } from 'react';
import { Link, Route, Routes, useParams, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button.jsx';
import { DataTable, Pagination } from '../../components/ui/DataTable.jsx';
import { Alert } from '../../components/ui/Feedback.jsx';
import { SelectField, TextInput } from '../../components/ui/FormField.jsx';
import { schoolApi } from '../../services/schoolApi.js';
import {
  ActionDialog,
  Badge,
  LoadState,
  NoRecords,
  referenceName,
  SchoolPage,
  SchoolReferences,
  useSchoolLoad,
  useSchoolReferences,
} from './SchoolUi.jsx';
import {
  classField,
  editFields,
  editSchema,
  endFields,
  endSchema,
  enrollmentFields,
  enrollmentSchema,
  recordId,
  resourceConfig,
  transferSchema,
} from './schoolSchemas.js';
import { AttendancePage } from './AttendancePage.jsx';
import styles from '../platform/platform.module.css';
import schoolStyles from './school.module.css';

const ExaminationsPage = lazy(() =>
  import('./F5Pages.jsx').then((m) => ({ default: m.ExaminationsPage })),
);
const ReportCardsPage = lazy(() =>
  import('./F5Pages.jsx').then((m) => ({ default: m.ReportCardsPage })),
);
const AnalyticsPage = lazy(() =>
  import('./F5Pages.jsx').then((m) => ({ default: m.AnalyticsPage })),
);
const InsightsPage = lazy(() => import('./F5Pages.jsx').then((m) => ({ default: m.InsightsPage })));

function DeferredAcademicPage({ component: Page }) {
  return (
    <Suspense
      fallback={
        <div role="status" aria-live="polite">
          Loading academic workspace…
        </div>
      }
    >
      <Page />
    </Suspense>
  );
}

function useActions(reload) {
  const [action, setAction] = useState(null);
  const [notice, setNotice] = useState('');
  const refs = useSchoolReferences();
  const dialog = action && (
    <ActionDialog
      action={action}
      onClose={() => setAction(null)}
      onComplete={(message) => {
        setNotice(message);
        setAction(null);
        reload();
        refs.reload();
      }}
    />
  );
  return { setAction, notice, dialog };
}
function editAction(resource, row) {
  return {
    title: `Edit ${resourceConfig[resource].singular}`,
    description:
      resource === 'teachers'
        ? 'Profile changes revoke this teacher’s active sessions.'
        : 'Existing academic history is retained.',
    fields: editFields(resource),
    schema: editSchema(resource),
    defaults: row,
    run: (body) => schoolApi.write(`${resource}/${recordId(row)}`, body, 'PATCH'),
  };
}
function statusAction(resource, row, status) {
  return {
    title: `Set ${resourceConfig[resource].singular} to ${status.toLowerCase()}?`,
    description:
      resource === 'sessions'
        ? 'Only one session may be active. Closing a session prevents new enrollments, assignments and attendance writes for it. History is retained.'
        : resource === 'teachers'
          ? 'Disabling revokes sessions and unused links. Restoring an activated account requires ACTIVE; an unactivated account requires INVITED. The server verifies eligibility.'
          : 'This changes availability while retaining academic history.',
    run: () =>
      schoolApi.write(
        `${resource}/${recordId(row)}${['sessions', 'teachers'].includes(resource) ? '/status' : ''}`,
        { status },
        'PATCH',
      ),
  };
}
function RowActions({ resource, row, onAction }) {
  const statuses =
    resource === 'sessions'
      ? row.status === 'PLANNED'
        ? ['ACTIVE']
        : row.status === 'ACTIVE'
          ? ['CLOSED']
          : []
      : resource === 'teachers'
        ? row.status === 'DISABLED'
          ? ['ACTIVE', 'INVITED']
          : ['DISABLED']
        : resource === 'students'
          ? [row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE']
          : ['subjects', 'classes'].includes(resource)
            ? [row.status === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE']
            : [];
  return (
    <div className={styles.actions}>
      {resource !== 'assignments' && !(resource === 'sessions' && row.status !== 'PLANNED') && (
        <Button
          size="small"
          variant="appSecondary"
          onClick={() => onAction(editAction(resource, row))}
        >
          Edit
        </Button>
      )}
      {statuses.map((status) => (
        <Button
          key={status}
          size="small"
          variant="appSecondary"
          onClick={() => onAction(statusAction(resource, row, status))}
        >
          {status === 'ACTIVE'
            ? resource === 'teachers'
              ? 'Restore activated'
              : 'Activate'
            : status === 'INVITED'
              ? 'Restore unactivated'
              : status === 'CLOSED'
                ? 'Close session'
                : status === 'ARCHIVED'
                  ? 'Archive'
                  : status === 'INACTIVE'
                    ? 'Deactivate'
                    : 'Disable'}
        </Button>
      ))}
      {resource === 'teachers' && row.status === 'INVITED' && (
        <Button
          size="small"
          variant="appSecondary"
          onClick={() =>
            onAction({
              title: 'Reissue teacher activation?',
              description:
                'Unused earlier activation links will be revoked. Delivery depends on the configured channel.',
              run: () => schoolApi.write(`teachers/${recordId(row)}/reissue-activation`),
            })
          }
        >
          Reissue activation
        </Button>
      )}
      {resource === 'assignments' && row.status === 'ACTIVE' && (
        <Button
          size="small"
          variant="appSecondary"
          onClick={() =>
            onAction({
              title: 'End teaching assignment',
              description:
                'The responsibility ends on this exclusive date. Historical permissions are retained.',
              fields: endFields,
              schema: endSchema,
              run: (body) => schoolApi.write(`assignments/${recordId(row)}/end`, body, 'PATCH'),
            })
          }
        >
          End assignment
        </Button>
      )}
    </div>
  );
}

export function AcademicDirectory({ resource, fixed = {}, embedded = false }) {
  const config = resourceConfig[resource];
  const [params, setParams] = useSearchParams();
  const refs = useSchoolReferences();
  const rawPage = Number(params.get('page'));
  const page = Number.isInteger(rawPage) && rawPage > 0 && rawPage <= 10000 ? rawPage : 1;
  const query = {
    page,
    limit: 10,
    search: resource !== 'assignments' ? (params.get('search') || '').slice(0, 100) : undefined,
    status: config.statuses.includes(params.get('status')) ? params.get('status') : undefined,
    ...Object.fromEntries(
      ['sessionId', 'classId', 'teacherId']
        .filter((key) => params.get(key))
        .map((key) => [key, params.get(key)]),
    ),
    ...fixed,
  };
  const queryKey = JSON.stringify(query);
  const loader = useCallback(
    (signal) => schoolApi.list(resource, JSON.parse(queryKey), signal),
    [resource, queryKey],
  );
  const state = useSchoolLoad(loader);
  const actions = useActions(state.reload);
  const create = () =>
    actions.setAction({
      title: resource === 'teachers' ? 'Provision teacher' : `Add ${config.singular}`,
      fields: config.fields,
      schema: config.schema,
      defaults: fixed,
      description:
        resource === 'students'
          ? 'This creates an academic record, not a login account. Enroll the student after registration.'
          : resource === 'teachers'
            ? 'The teacher sets a password through activation. Delivery availability will be reported after provisioning.'
            : resource === 'assignments'
              ? 'Class teachers can record attendance and review complete class reports. Subject teachers work within the assigned subject. Dates determine effective authorization.'
              : undefined,
      run: (body) =>
        schoolApi.write(
          resource,
          resource === 'assignments'
            ? { ...body, subjectId: body.kind === 'CLASS' ? null : body.subjectId }
            : body,
        ),
    });
  const columns =
    resource === 'assignments'
      ? [
          {
            key: 'teacherId',
            label: 'Teacher',
            render: (row) => referenceName(refs.data, 'teachers', row.teacherId),
          },
          {
            key: 'classId',
            label: 'Class',
            render: (row) => referenceName(refs.data, 'classes', row.classId),
          },
          {
            key: 'kind',
            label: 'Responsibility',
            render: (row) =>
              row.kind === 'CLASS'
                ? 'Class teacher'
                : `Subject teacher · ${referenceName(refs.data, 'subjects', row.subjectId)}`,
          },
          { key: 'startDate', label: 'From' },
          { key: 'endDateExclusive', label: 'Until (exclusive)' },
        ]
      : resource === 'classes'
        ? [
            {
              key: 'grade',
              label: 'Class and section',
              render: (row) => (
                <Link className={styles.link} to={`/admin/classes/${recordId(row)}`}>
                  {row.grade} {row.section}
                </Link>
              ),
            },
            {
              key: 'sessionId',
              label: 'Session',
              render: (row) => referenceName(refs.data, 'sessions', row.sessionId),
            },
            {
              key: 'subjectIds',
              label: 'Subjects',
              render: (row) =>
                row.subjectIds
                  ?.map((value) => referenceName(refs.data, 'subjects', value))
                  .join(', ') || 'None',
            },
          ]
        : [
            {
              key: 'name',
              label: resource === 'students' ? 'Student / admission ID' : 'Name',
              render: (row) => (
                <div className={schoolStyles.identity}>
                  {['students', 'teachers'].includes(resource) ? (
                    <Link className={styles.link} to={`/admin/${resource}/${recordId(row)}`}>
                      {row.name}
                    </Link>
                  ) : (
                    row.name
                  )}
                  {resource === 'students' && <small>{row.admissionId}</small>}
                </div>
              ),
            },
            ...({
              sessions: [
                { key: 'startDate', label: 'Start' },
                { key: 'endDateExclusive', label: 'End (exclusive)' },
              ],
              subjects: [{ key: 'code', label: 'Code' }],
              teachers: [{ key: 'email', label: 'Email' }],
              students: [{ key: 'registeredDate', label: 'Registered' }],
            }[resource] || []),
          ];
  columns.push(
    { key: 'status', label: 'Status', render: (row) => <Badge status={row.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => <RowActions resource={resource} row={row} onAction={actions.setAction} />,
    },
  );
  const body = (
    <>
      {refs.error && (
        <Alert tone="danger">
          Academic reference names and selectors could not load.{' '}
          <Button variant="appSecondary" onClick={refs.reload}>
            Retry references
          </Button>
        </Alert>
      )}
      {actions.notice && <Alert>{actions.notice}</Alert>}
      <section className={styles.card}>
        <header>
          <div>
            <h2>
              {embedded
                ? config.title
                : `${config.singular[0].toUpperCase()}${config.singular.slice(1)} directory`}
            </h2>
            <p>School-scoped records · 10 per page</p>
          </div>
          {embedded &&
            (resource === 'students' ? (
              <Button as={Link} to="/admin/students">
                Register / enroll students
              </Button>
            ) : (
              <Button onClick={create}>Add {config.singular}</Button>
            ))}
        </header>
        <form
          key={queryKey}
          className={styles.filters}
          onSubmit={(event) => {
            event.preventDefault();
            const values = Object.fromEntries(new FormData(event.currentTarget));
            setParams(
              Object.fromEntries(
                Object.entries({ ...values, page: '1' }).filter(([, value]) => value),
              ),
            );
          }}
        >
          {resource !== 'assignments' && (
            <label>
              Search
              <TextInput
                aria-label="Search records"
                name="search"
                defaultValue={query.search}
                maxLength={100}
                placeholder={
                  resource === 'students' ? 'Name or admission identifier' : 'Search by name'
                }
              />
            </label>
          )}
          <label>
            Status
            <SelectField name="status" defaultValue={query.status || ''}>
              <option value="">All statuses</option>
              {config.statuses.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </SelectField>
          </label>
          {['classes', 'students', 'assignments'].includes(resource) && !fixed.sessionId && (
            <ReferenceFilter
              source="sessions"
              name="sessionId"
              label="Session"
              value={query.sessionId}
              refs={refs.data}
            />
          )}
          {['students', 'assignments'].includes(resource) && !fixed.classId && (
            <ReferenceFilter
              source="classes"
              name="classId"
              label="Class and section"
              value={query.classId}
              refs={refs.data}
            />
          )}
          {resource === 'assignments' && !fixed.teacherId && (
            <ReferenceFilter
              source="teachers"
              name="teacherId"
              label="Teacher"
              value={query.teacherId}
              refs={refs.data}
            />
          )}
          <Button type="submit" variant="appSecondary">
            Apply filters
          </Button>
          <Button variant="appSecondary" onClick={() => setParams({})}>
            Clear filters
          </Button>
        </form>
        <LoadState state={state}>
          {(data) => (
            <>
              <p>{data.total} records</p>
              {data.items.length ? (
                <DataTable rows={data.items} columns={columns} getKey={recordId} />
              ) : (
                <NoRecords />
              )}
              <Pagination
                page={page}
                totalPages={Math.max(page, Math.ceil(data.total / data.limit))}
                onChange={(next) =>
                  setParams({ ...Object.fromEntries(params), page: String(next) })
                }
              />
            </>
          )}
        </LoadState>
      </section>
      {actions.dialog}
    </>
  );
  return embedded ? (
    body
  ) : (
    <SchoolPage
      title={config.title}
      description="Manage your school’s academic structure and records."
      actions={
        <Button onClick={create}>
          {resource === 'teachers' ? 'Provision teacher' : `Add ${config.singular}`}
        </Button>
      }
    >
      {body}
    </SchoolPage>
  );
}
function ReferenceFilter({ source, name, label, value, refs }) {
  return (
    <label>
      {label}
      <SelectField name={name} defaultValue={value || ''}>
        <option value="">All {label.toLowerCase()}</option>
        {refs?.[source]?.map((row) => (
          <option key={recordId(row)} value={recordId(row)}>
            {referenceName(refs, source, recordId(row))}
          </option>
        ))}
      </SelectField>
    </label>
  );
}
export function AcademicDetail({ resource }) {
  const { entityId } = useParams();
  const [classTab, setClassTab] = useState('students');
  const refs = useSchoolReferences();
  const loader = useCallback(
    async (signal) =>
      resource === 'classes'
        ? { references: true }
        : schoolApi.detail(`${resource}/${entityId}`, signal),
    [entityId, resource],
  );
  // Classes have no individual GET contract; the complete reference directory supplies the record.
  const state = useSchoolLoad(loader);
  const actions = useActions(state.reload);
  const row =
    resource === 'classes'
      ? refs.data?.classes.find((item) => recordId(item) === entityId)
      : state.data?.[resource === 'students' ? 'student' : 'teacher'];
  const enroll = () =>
    actions.setAction({
      title: 'Enroll student',
      description:
        'Enrollment requires an active session and class. Overlapping enrollment is rejected by the server.',
      fields: enrollmentFields,
      schema: enrollmentSchema,
      run: (body) => schoolApi.write(`students/${entityId}/enrollments`, body),
    });
  return (
    <SchoolPage
      title={`${resource === 'students' ? 'Student' : resource === 'teachers' ? 'Teacher' : 'Class'} details`}
      actions={
        <Link className={styles.link} to={`/admin/${resource}`}>
          Back to {resource}
        </Link>
      }
    >
      {actions.notice && <Alert>{actions.notice}</Alert>}
      <LoadState state={resource === 'classes' ? refs : state}>
        {() =>
          row ? (
            <>
              <section className={styles.card}>
                <header>
                  <div className={schoolStyles.profile}>
                    <span className={schoolStyles.avatar} aria-hidden="true">
                      {(row.name || row.grade).slice(0, 2).toUpperCase()}
                    </span>
                    <div>
                      <h2>{row.name || `${row.grade} · ${row.section || 'No section'}`}</h2>
                      <p>
                        {row.admissionId ||
                          row.email ||
                          referenceName(refs.data, 'sessions', row.sessionId)}
                      </p>
                    </div>
                    <Badge status={row.status} />
                  </div>
                  <RowActions resource={resource} row={row} onAction={actions.setAction} />
                </header>
              </section>
              {resource === 'students' && (
                <>
                  <nav className={schoolStyles.tabs} aria-label="Student sections">
                    <a href="#enrollment">Enrollment</a>
                    <Link to={`/admin/attendance?studentId=${entityId}`}>Attendance history</Link>
                    <Link to="/admin/examinations">Examinations (F5)</Link>
                    <Link to="/admin/report-cards">Report cards (F5)</Link>
                  </nav>
                  <section className={styles.card} id="enrollment">
                    <header>
                      <h2>Enrollment history</h2>
                      <Button onClick={enroll}>Enroll student</Button>
                    </header>
                    {state.data.enrollments.length ? (
                      <DataTable
                        rows={state.data.enrollments}
                        getKey={recordId}
                        columns={[
                          {
                            key: 'sessionId',
                            label: 'Session',
                            render: (item) => referenceName(refs.data, 'sessions', item.sessionId),
                          },
                          {
                            key: 'classId',
                            label: 'Class and section',
                            render: (item) => referenceName(refs.data, 'classes', item.classId),
                          },
                          { key: 'rollNumber', label: 'Roll no.' },
                          { key: 'startDate', label: 'From' },
                          { key: 'endDateExclusive', label: 'Until (exclusive)' },
                          { key: 'endReason', label: 'Transfer reason' },
                          {
                            key: 'status',
                            label: 'Status',
                            render: (item) => <Badge status={item.status} />,
                          },
                          {
                            key: 'actions',
                            label: 'Actions',
                            render: (item) =>
                              item.status === 'ACTIVE' && (
                                <Button
                                  size="small"
                                  variant="appSecondary"
                                  onClick={() =>
                                    actions.setAction({
                                      title: 'Transfer student',
                                      description:
                                        'This ends the current enrollment on the transfer date and creates a successor in the same active session. Historical attendance remains unchanged.',
                                      fields: [
                                        classField,
                                        ...enrollmentFields.slice(2),
                                        {
                                          key: 'endReason',
                                          label: 'Transfer reason',
                                          optional: true,
                                          maxLength: 120,
                                        },
                                      ],
                                      schema: transferSchema,
                                      fixedSession: item.sessionId,
                                      run: (body) =>
                                        schoolApi.write(
                                          `enrollments/${recordId(item)}/transfer`,
                                          body,
                                        ),
                                    })
                                  }
                                >
                                  Transfer
                                </Button>
                              ),
                          },
                        ]}
                      />
                    ) : (
                      <NoRecords title="Student is not enrolled yet" />
                    )}
                  </section>
                  <p>
                    Examination results, report cards and advanced insights will be integrated in
                    F5.
                  </p>
                </>
              )}
              {resource === 'teachers' && (
                <AcademicDirectory
                  key={entityId}
                  resource="assignments"
                  fixed={{ teacherId: entityId }}
                  embedded
                />
              )}
              {resource === 'classes' && (
                <>
                  <section className={styles.card}>
                    <h2>Subjects</h2>
                    <p>
                      {row.subjectIds
                        ?.map((value) => referenceName(refs.data, 'subjects', value))
                        .join(', ') || 'No subjects assigned'}
                    </p>
                  </section>
                  <div className={styles.actions} role="group" aria-label="Class details views">
                    <Button
                      variant={classTab === 'students' ? 'appPrimary' : 'appSecondary'}
                      onClick={() => setClassTab('students')}
                    >
                      Student roster
                    </Button>
                    <Button
                      variant={classTab === 'assignments' ? 'appPrimary' : 'appSecondary'}
                      onClick={() => setClassTab('assignments')}
                    >
                      Teaching assignments
                    </Button>
                  </div>
                  <AcademicDirectory
                    key={`${classTab}-${entityId}`}
                    resource={classTab}
                    fixed={{ sessionId: row.sessionId, classId: entityId }}
                    embedded
                  />
                </>
              )}
            </>
          ) : (
            <NoRecords title="Record not found" />
          )
        }
      </LoadState>
      {actions.dialog}
    </SchoolPage>
  );
}
export function SchoolRoutes() {
  return (
    <SchoolReferences>
      <Routes>
        {Object.keys(resourceConfig).map((resource) => (
          <Route
            key={resource}
            path={resource}
            element={<AcademicDirectory key={resource} resource={resource} />}
          />
        ))}
        {['students', 'teachers', 'classes'].map((resource) => (
          <Route
            key={resource}
            path={`${resource}/:entityId`}
            element={<AcademicDetail key={resource} resource={resource} />}
          />
        ))}
        <Route path="attendance" element={<AttendancePage />} />
        <Route
          path="examinations"
          element={<DeferredAcademicPage component={ExaminationsPage} />}
        />
        <Route path="report-cards" element={<DeferredAcademicPage component={ReportCardsPage} />} />
        <Route path="analytics" element={<DeferredAcademicPage component={AnalyticsPage} />} />
        <Route path="insights" element={<DeferredAcademicPage component={InsightsPage} />} />
        <Route
          path="*"
          element={
            <SchoolPage title="Page not found">
              <Link to="/admin/dashboard">Back to overview</Link>
            </SchoolPage>
          }
        />
      </Routes>
    </SchoolReferences>
  );
}
