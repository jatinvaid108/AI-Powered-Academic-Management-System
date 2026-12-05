import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { Button } from '../../components/ui/Button.jsx';
import { DataTable, Pagination } from '../../components/ui/DataTable.jsx';
import { Alert } from '../../components/ui/Feedback.jsx';
import { SelectField, TextInput } from '../../components/ui/FormField.jsx';
import { schoolApi, allSchoolRecords } from '../../services/schoolApi.js';
import {
  ActionDialog,
  Badge,
  LoadState,
  NoRecords,
  referenceName,
  SchoolPage,
  Stats,
  useSchoolLoad,
  useSchoolReferences,
} from './SchoolUi.jsx';
import { day, recordId, today } from './schoolSchemas.js';
import styles from '../platform/platform.module.css';
import schoolStyles from './school.module.css';

export function attendanceChanges(roster, marks) {
  return roster
    .filter(
      (row) =>
        marks[recordId(row.student)] && marks[recordId(row.student)] !== row.attendance?.status,
    )
    .map((row) => ({ studentId: recordId(row.student), status: marks[recordId(row.student)] }));
}
export function attendanceCounts(roster, marks) {
  const present = roster.filter((row) => marks[recordId(row.student)] === 'PRESENT').length;
  const absent = roster.filter((row) => marks[recordId(row.student)] === 'ABSENT').length;
  return { present, absent, missing: roster.length - present - absent };
}
function AttendanceEditor({ data, scope, onSaved }) {
  const [marks, setMarks] = useState(() =>
    Object.fromEntries(
      data.roster.map((row) => [recordId(row.student), row.attendance?.status || '']),
    ),
  );
  const [action, setAction] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [correction, setCorrection] = useState(false);
  const register = data.register;
  const locked = register && register.status !== 'DRAFT';
  const counts = attendanceCounts(data.roster, marks);
  const changes = attendanceChanges(data.roster, marks);
  const records = changes.length
    ? changes
    : data.roster
        .filter((row) => row.attendance)
        .slice(0, 1)
        .map((row) => ({ studentId: recordId(row.student), status: row.attendance.status }));
  const save = async (submit) => {
    setError('');
    setBusy(true);
    try {
      await schoolApi.attendance(`registers${register ? `/${recordId(register)}` : ''}`, scope, {
        method: register ? 'PATCH' : 'POST',
        body: { expectedVersion: register?.version || 0, records, submit },
      });
      onSaved(
        submit
          ? 'Attendance submitted. Normal editing is now locked.'
          : 'Draft saved. Unmarked students remain unmarked.',
      );
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };
  const shown = data.roster.filter(
    (row) =>
      `${row.student.name} ${row.student.admissionId}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (!filter || (marks[recordId(row.student)] || 'UNMARKED') === filter),
  );
  return (
    <>
      <Stats
        items={[
          ['Eligible students', data.roster.length],
          ['Present', counts.present],
          ['Absent', counts.absent],
          ['Unmarked', counts.missing],
        ]}
      />
      <section className={styles.card}>
        <header>
          <div>
            <h2>Daily attendance register</h2>
            <p>
              {scope.date} · <Badge status={register?.status || 'Not started'} />
              {register && ` · Version ${register.version}`}
            </p>
          </div>
          {locked && (
            <Button variant="appSecondary" onClick={() => setCorrection((value) => !value)}>
              {correction ? 'Cancel correction' : 'Correct submitted register'}
            </Button>
          )}
        </header>
        {error && (
          <Alert tone="danger">
            {error} Reload the register before retrying a version conflict.
          </Alert>
        )}
        {locked && (
          <Alert>
            Submitted and locked registers require a reasoned School Admin correction. The register
            remains submitted/locked after correction.
          </Alert>
        )}
        <div className={styles.filters}>
          <label>
            Search student
            <TextInput value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <label>
            Attendance status
            <SelectField value={filter} onChange={(event) => setFilter(event.target.value)}>
              <option value="">All statuses</option>
              <option value="PRESENT">Present</option>
              <option value="ABSENT">Absent</option>
              <option value="UNMARKED">Unmarked</option>
            </SelectField>
          </label>
        </div>
        {shown.length ? (
          <DataTable
            rows={shown}
            getKey={(row) => recordId(row.student)}
            columns={[
              {
                key: 'rollNumber',
                label: 'Roll no.',
                render: (row) => row.enrollment.rollNumber || '—',
              },
              { key: 'name', label: 'Student', render: (row) => row.student.name },
              {
                key: 'admissionId',
                label: 'Admission ID',
                render: (row) => row.student.admissionId,
              },
              {
                key: 'status',
                label: 'Status',
                render: (row) => (
                  <SelectField
                    aria-label={`Attendance for ${row.student.name}`}
                    className={schoolStyles.attendanceSelect}
                    disabled={busy || (locked && !correction)}
                    value={marks[recordId(row.student)]}
                    onChange={(event) =>
                      setMarks((current) => ({
                        ...current,
                        [recordId(row.student)]: event.target.value,
                      }))
                    }
                  >
                    <option value="" disabled={Boolean(row.attendance)}>
                      Unmarked
                    </option>
                    <option value="PRESENT">Present</option>
                    <option value="ABSENT">Absent</option>
                  </SelectField>
                ),
              },
            ]}
          />
        ) : (
          <NoRecords
            title={
              data.roster.length ? 'No matching students' : 'No eligible enrollments for this date'
            }
          />
        )}
        <p>
          Only Present and Absent are recorded. Existing saved marks cannot be cleared to unmarked.
          Save at most 500 changed students per request.
        </p>
        {!locked ? (
          <div className={styles.actions}>
            <Button
              disabled={busy || !records.length || records.length > 500}
              onClick={() => save(false)}
            >
              Save draft
            </Button>
            <Button
              disabled={busy || counts.missing > 0 || !records.length || records.length > 500}
              onClick={() =>
                setAction({
                  title: 'Submit attendance?',
                  description:
                    'All eligible students are marked. Submission locks normal editing. Further changes require an audited correction reason.',
                  run: async () => {
                    const result = await schoolApi.attendance(
                      `registers${register ? `/${recordId(register)}` : ''}`,
                      scope,
                      {
                        method: register ? 'PATCH' : 'POST',
                        body: { expectedVersion: register?.version || 0, records, submit: true },
                      },
                    );
                    return result;
                  },
                })
              }
            >
              Submit register
            </Button>
          </div>
        ) : (
          correction && (
            <Button
              disabled={!changes.length || changes.length > 500}
              onClick={() =>
                setAction({
                  title: 'Confirm attendance correction',
                  description:
                    'Explain why these stored attendance statuses must change. The server audits the before/after values and reason.',
                  fields: [{ key: 'reason', label: 'Correction reason', maxLength: 500 }],
                  schema: z.object({
                    reason: z.string().trim().min(1, 'A reason is required.').max(500),
                  }),
                  run: (body) =>
                    schoolApi.attendance(
                      `registers/${recordId(register)}/corrections`,
                      {},
                      {
                        method: 'POST',
                        body: { ...body, expectedVersion: register.version, records: changes },
                      },
                    ),
                })
              }
            >
              Save correction
            </Button>
          )
        )}
      </section>
      {action && (
        <ActionDialog
          action={action}
          onClose={() => setAction(null)}
          onComplete={() => {
            setAction(null);
            onSaved(
              locked ? 'Attendance corrected with an audit reason.' : 'Attendance submitted.',
            );
          }}
        />
      )}
    </>
  );
}

function AttendanceHistory({ initialStudent = '', summaryOnly = false, onOpen }) {
  const refs = useSchoolReferences();
  const [studentFilter, setStudentFilter] = useState(initialStudent);
  const [query, setQuery] = useState({ studentId: initialStudent, page: 1, limit: 10 });
  const loader = useCallback(
    async (signal) => {
      const [history, summary] = await Promise.all([
        schoolApi.attendance('registers', query, { signal }),
        schoolApi.attendance('summary', query, { signal }),
      ]);
      return { history, summary };
    },
    [query],
  );
  const state = useSchoolLoad(loader);
  const loadStudents = useCallback((signal) => allSchoolRecords('students', signal), []);
  const students = useSchoolLoad(loadStudents);
  return (
    <section className={styles.card}>
      <h2>{summaryOnly ? 'Attendance summary' : 'Attendance history'}</h2>
      <form
        className={styles.filters}
        onSubmit={(event) => {
          event.preventDefault();
          const values = Object.fromEntries(new FormData(event.currentTarget));
          setQuery({
            ...Object.fromEntries(Object.entries(values).filter(([, value]) => value)),
            page: 1,
            limit: 10,
          });
        }}
      >
        <label>
          Session
          <SelectField name="sessionId">
            <option value="">All sessions</option>
            {refs.data?.sessions.map((row) => (
              <option key={recordId(row)} value={recordId(row)}>
                {row.name}
              </option>
            ))}
          </SelectField>
        </label>
        <label>
          Class and section
          <SelectField name="classId">
            <option value="">All classes</option>
            {refs.data?.classes.map((row) => (
              <option key={recordId(row)} value={recordId(row)}>
                {referenceName(refs.data, 'classes', recordId(row))}
              </option>
            ))}
          </SelectField>
        </label>
        <label>
          Student
          <SelectField
            name="studentId"
            value={studentFilter}
            onChange={(event) => setStudentFilter(event.target.value)}
          >
            <option value="">All students</option>
            {students.data?.map((row) => (
              <option key={recordId(row)} value={recordId(row)}>
                {row.name} · {row.admissionId}
              </option>
            ))}
          </SelectField>
        </label>
        <label>
          From date
          <TextInput name="fromDate" type="date" />
        </label>
        <label>
          To date
          <TextInput name="toDate" type="date" />
        </label>
        <label>
          Register status
          <SelectField name="status">
            <option value="">All register statuses</option>
            {['DRAFT', 'SUBMITTED', 'LOCKED'].map((status) => (
              <option key={status}>{status}</option>
            ))}
          </SelectField>
        </label>
        <Button type="submit">Apply history filters</Button>
      </form>
      {students.error && (
        <Alert tone="danger">
          Student selectors could not load.{' '}
          <Button onClick={students.reload}>Retry students</Button>
        </Alert>
      )}
      <LoadState state={state}>
        {({ history, summary }) => (
          <>
            <p>
              Summary includes submitted and locked registers only; drafts and the register-status
              filter affect the history list, not these totals. Unrecorded dates are not counted as
              absences.
            </p>
            <Stats
              items={[
                ['Present', summary.present],
                ['Absent', summary.absent],
                ['Missing', summary.missing],
                [
                  'Attendance rate',
                  summary.attendanceRate === null ? 'N/A' : `${summary.attendanceRate}%`,
                ],
              ]}
            />
            {!summaryOnly &&
              (history.items.length ? (
                <>
                  <DataTable
                    rows={history.items}
                    getKey={recordId}
                    columns={[
                      { key: 'dateKey', label: 'Date' },
                      {
                        key: 'classId',
                        label: 'Class',
                        render: (row) => referenceName(refs.data, 'classes', row.classId),
                      },
                      {
                        key: 'status',
                        label: 'Status',
                        render: (row) => <Badge status={row.status} />,
                      },
                      { key: 'version', label: 'Version' },
                      {
                        key: 'submittedAt',
                        label: 'Submitted',
                        render: (row) =>
                          row.submittedAt
                            ? new Date(row.submittedAt).toLocaleString()
                            : 'Not submitted',
                      },
                      {
                        key: 'actions',
                        label: 'Review',
                        render: (row) =>
                          refs.data?.sessions.some(
                            (session) =>
                              recordId(session) === row.sessionId && session.status === 'ACTIVE',
                          ) ? (
                            <Button
                              size="small"
                              variant="appSecondary"
                              onClick={() =>
                                onOpen({
                                  sessionId: row.sessionId,
                                  classId: row.classId,
                                  date: row.dateKey,
                                })
                              }
                            >
                              Open register
                            </Button>
                          ) : (
                            'Historical register (closed session)'
                          ),
                      },
                    ]}
                  />
                  <Pagination
                    page={query.page}
                    totalPages={Math.max(query.page, Math.ceil(history.total / history.limit))}
                    onChange={(page) => setQuery((current) => ({ ...current, page }))}
                  />
                </>
              ) : (
                <NoRecords title="No attendance registers in this range" />
              ))}
          </>
        )}
      </LoadState>
    </section>
  );
}
export function AttendancePage() {
  const refs = useSchoolReferences();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState(params.get('studentId') ? 'history' : 'daily');
  const [scope, setScope] = useState(() =>
    params.get('classId') && params.get('sessionId')
      ? {
          sessionId: params.get('sessionId'),
          classId: params.get('classId'),
          date: params.get('date') || today(),
        }
      : null,
  );
  const [notice, setNotice] = useState('');
  const [filterError, setFilterError] = useState('');
  const [chosenSession, setChosenSession] = useState(params.get('sessionId') || '');
  const loader = useCallback(
    (signal) =>
      scope ? schoolApi.attendance('roster', scope, { signal }) : Promise.resolve({ empty: true }),
    [scope],
  );
  const state = useSchoolLoad(loader);
  return (
    <SchoolPage
      title="Attendance"
      description="Review daily attendance, class records and absences."
    >
      <div className={styles.actions} role="group" aria-label="Attendance views">
        {[
          ['daily', 'Daily register'],
          ['summary', 'Class summary'],
          ['history', 'Attendance history'],
        ].map(([value, label]) => (
          <Button
            key={value}
            variant={tab === value ? 'appPrimary' : 'appSecondary'}
            aria-pressed={tab === value}
            onClick={() => setTab(value)}
          >
            {label}
          </Button>
        ))}
      </div>
      {notice && <Alert>{notice}</Alert>}
      {tab === 'daily' ? (
        <>
          <section className={styles.card}>
            <LoadState state={refs}>
              {(data) => (
                <form
                  className={styles.filters}
                  onSubmit={(event) => {
                    event.preventDefault();
                    const values = Object.fromEntries(new FormData(event.currentTarget));
                    if (
                      !values.sessionId ||
                      !values.classId ||
                      !day.safeParse(values.date).success ||
                      values.date > today()
                    ) {
                      setFilterError(
                        'Choose an active session, class and a valid date no later than today (UTC).',
                      );
                      return;
                    }
                    setFilterError('');
                    setNotice('');
                    setScope(values);
                    setParams(values);
                  }}
                >
                  <label>
                    Academic session
                    <SelectField
                      name="sessionId"
                      value={chosenSession}
                      onChange={(event) => setChosenSession(event.target.value)}
                      required
                    >
                      <option value="">Choose active session</option>
                      {data.sessions
                        .filter((row) => row.status === 'ACTIVE')
                        .map((row) => (
                          <option key={recordId(row)} value={recordId(row)}>
                            {row.name}
                          </option>
                        ))}
                    </SelectField>
                  </label>
                  <label>
                    Class and section
                    <SelectField
                      key={chosenSession}
                      name="classId"
                      required
                      defaultValue={scope?.classId || ''}
                    >
                      <option value="">Choose class</option>
                      {data.classes
                        .filter((row) => row.status === 'ACTIVE' && row.sessionId === chosenSession)
                        .map((row) => (
                          <option key={recordId(row)} value={recordId(row)}>
                            {referenceName(data, 'classes', recordId(row))}
                          </option>
                        ))}
                    </SelectField>
                  </label>
                  <label>
                    Attendance date
                    <TextInput
                      type="date"
                      name="date"
                      required
                      max={today()}
                      defaultValue={scope?.date || today()}
                    />
                  </label>
                  <Button type="submit">Load register</Button>
                </form>
              )}
            </LoadState>
            <p>
              Daily marking and corrections require an active session and class. The backend
              currently uses the UTC date boundary.
            </p>
            {filterError && <Alert tone="danger">{filterError}</Alert>}
          </section>
          <LoadState state={state}>
            {(data) =>
              data.empty ? (
                <NoRecords title="Choose a class and date to load attendance" />
              ) : (
                <>
                  <AttendanceEditor
                    key={`${JSON.stringify(scope)}-${data.register?.version ?? 'new'}`}
                    data={data}
                    scope={scope}
                    onSaved={(message) => {
                      setNotice(message);
                      state.reload();
                    }}
                  />
                  <Button variant="appSecondary" onClick={state.reload}>
                    Reload stored register
                  </Button>
                </>
              )
            }
          </LoadState>
        </>
      ) : (
        <AttendanceHistory
          onOpen={(values) => {
            setChosenSession(values.sessionId);
            setScope(values);
            setParams(values);
            setTab('daily');
          }}
          key={`${tab}-${params.get('studentId') || ''}`}
          initialStudent={params.get('studentId') || ''}
          summaryOnly={tab === 'summary'}
        />
      )}
    </SchoolPage>
  );
}
