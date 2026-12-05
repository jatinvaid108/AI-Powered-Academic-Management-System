import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Link, Route, Routes, useParams, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button.jsx';
import { DataTable, Pagination } from '../../components/ui/DataTable.jsx';
import { Alert, ErrorState, Spinner } from '../../components/ui/Feedback.jsx';
import { SelectField, TextInput } from '../../components/ui/FormField.jsx';
import { teacherApi } from '../../services/teacherApi.js';
import { AccountSettingsPage } from '../auth/AccountPages.jsx';
import { Badge, NoRecords, SchoolPage, Stats } from '../school/SchoolUi.jsx';
import { recordId, today } from '../school/schoolSchemas.js';
import styles from './teacher.module.css';

const TeacherAnalyticsPage = lazy(() =>
  import('../school/F5Pages.jsx').then((m) => ({ default: m.TeacherAnalyticsPage })),
);
const TeacherInsightsPage = lazy(() =>
  import('../school/F5Pages.jsx').then((m) => ({ default: m.TeacherInsightsPage })),
);
const TeacherReportCardsPage = lazy(() =>
  import('../school/F5Pages.jsx').then((m) => ({ default: m.TeacherReportCardsPage })),
);
const TeacherResultsPage = lazy(() =>
  import('../school/F5Pages.jsx').then((m) => ({ default: m.TeacherResultsPage })),
);

function DeferredTeacherPage({ component: Page }) {
  return (
    <Suspense fallback={<Spinner label="Loading academic workspace" />}>
      <Page />
    </Suspense>
  );
}

function useLoad(loader, key = '') {
  const [state, setState] = useState({});
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let live = true;
    setState({});
    loader(controller.signal)
      .then((data) => {
        if (live) setState({ data });
      })
      .catch((error) => {
        if (live && error.name !== 'AbortError') setState({ error });
      });
    return () => {
      live = false;
      controller.abort();
    };
  }, [loader, key, tick]);
  return { ...state, reload: () => setTick((value) => value + 1) };
}
function Load({ state, children }) {
  if (state.error) return <ErrorState title={state.error.message} onRetry={state.reload} />;
  if (!state.data) return <Spinner />;
  return children(state.data);
}
function id(value) {
  return typeof value === 'string' ? value : recordId(value);
}
function classTitle(row) {
  return (
    `${row.class?.grade ?? ''}${row.class?.section ? ` · ${row.class.section}` : ''}` || 'Class'
  );
}
function isClassTeacher(row) {
  return row.assignments?.some((item) => item.kind === 'CLASS' && item.status === 'ACTIVE');
}
function Responsibilities({ row }) {
  return (
    <div className={styles.pills}>
      {isClassTeacher(row) && <Badge status="Class teacher" />}
      {row.assignments
        ?.filter((item) => item.kind === 'SUBJECT')
        .map((item) => (
          <Badge key={id(item)} status={item.subject?.name || 'Subject teacher'} />
        ))}
    </div>
  );
}

export function TeacherDashboard() {
  const load = useCallback(async (signal) => {
    const [overview, students] = await Promise.all([
      teacherApi.overview({}, signal),
      teacherApi.students({ page: 1, limit: 1 }, signal),
    ]);
    return { ...overview, studentTotal: students.total };
  }, []);
  const state = useLoad(load);
  return (
    <SchoolPage
      title="Teacher overview"
      description="Your assigned classes, students and academic responsibilities."
    >
      <Load state={state}>
        {(data) => (
          <>
            <Stats
              items={[
                ['Assigned classes', data.assignedClasses?.length || 0],
                ['Authorized students', data.studentTotal ?? '—'],
                ['Present today', data.attendance?.present ?? '—'],
                ['Attendance marked', data.attendance?.marked ?? '—'],
              ]}
            />
            {!data.activeSession && <Alert>No active academic session is available.</Alert>}
            <section className={styles.panel}>
              <header>
                <h2>Today’s responsibilities</h2>
                <span>{data.activeSession?.name || 'No active session'}</span>
              </header>
              <p>
                Attendance can be recorded by class teachers. Subject teachers can enter marks for
                an open examination.
              </p>
              <div className={styles.quick}>
                <Link to="/teacher/classes">Review classes</Link>
                <Link to="/teacher/attendance">Take attendance</Link>
                <Link to="/teacher/examinations">Enter marks</Link>
                <Link to="/teacher/students">Find a student</Link>
              </div>
            </section>
            <section className={styles.panel}>
              <h2>My classes and subjects</h2>
              {data.assignedClasses?.length ? (
                <DataTable
                  rows={data.assignedClasses}
                  getKey={(row) => id(row.class)}
                  columns={[
                    {
                      key: 'class',
                      label: 'Class',
                      render: (row) => (
                        <Link to={`/teacher/classes/${id(row.class)}`}>{classTitle(row)}</Link>
                      ),
                    },
                    {
                      key: 'session',
                      label: 'Session',
                      render: (row) =>
                        row.class?.sessionId === data.activeSession?._id
                          ? data.activeSession?.name
                          : 'Assigned session',
                    },
                    {
                      key: 'responsibilities',
                      label: 'Responsibilities',
                      render: (row) => <Responsibilities row={row} />,
                    },
                  ]}
                />
              ) : (
                <NoRecords title="No active class assignments" />
              )}
            </section>
          </>
        )}
      </Load>
    </SchoolPage>
  );
}

export function TeacherClasses() {
  const [params, setParams] = useSearchParams();
  const page = Number(params.get('page') || 1);
  const load = useCallback((signal) => teacherApi.classes({ page, limit: 20 }, signal), [page]);
  const state = useLoad(load, String(page));
  return (
    <SchoolPage title="My classes" description="Classes and subjects assigned to your account.">
      <Load state={state}>
        {(data) => (
          <>
            {data.items?.length ? (
              <DataTable
                rows={data.items}
                getKey={(row) => id(row.class)}
                columns={[
                  {
                    key: 'class',
                    label: 'Class / section',
                    render: (row) => (
                      <Link to={`/teacher/classes/${id(row.class)}`}>{classTitle(row)}</Link>
                    ),
                  },
                  {
                    key: 'session',
                    label: 'Academic session',
                    render: () => data.session?.name || '—',
                  },
                  {
                    key: 'responsibilities',
                    label: 'Responsibilities',
                    render: (row) => <Responsibilities row={row} />,
                  },
                  {
                    key: 'status',
                    label: 'Assignment status',
                    render: (row) => (
                      <Badge
                        status={
                          row.assignments?.every((a) => a.status === 'ACTIVE') ? 'ACTIVE' : 'ENDED'
                        }
                      />
                    ),
                  },
                ]}
              />
            ) : (
              <NoRecords title="No assigned classes" />
            )}
            <Pagination
              page={data.page || 1}
              totalPages={Math.max(1, Math.ceil((data.total || 0) / (data.limit || 20)))}
              onChange={(page) => setParams({ page: String(page) })}
            />
          </>
        )}
      </Load>
    </SchoolPage>
  );
}

export function TeacherClassDetail() {
  const { classId } = useParams();
  const load = useCallback(
    (signal) => teacherApi.roster(classId, { date: today() }, signal),
    [classId],
  );
  const state = useLoad(load, classId);
  return (
    <SchoolPage title="Class roster" description="Students enrolled in this assigned class.">
      <Load state={state}>
        {(data) => (
          <>
            <div className={styles.panel}>
              <h2>{classTitle({ class: data.class })}</h2>
              <p>
                Session {data.class?.sessionId} · Active enrollment on {today()}
              </p>
              {data.assignments?.map((a) => (
                <Badge
                  key={id(a)}
                  status={
                    a.kind === 'CLASS' ? 'Class teacher' : a.subject?.name || 'Subject teacher'
                  }
                />
              ))}
            </div>
            {data.enrollments?.length ? (
              <DataTable
                rows={data.enrollments}
                getKey={(row) => id(row.student)}
                columns={[
                  {
                    key: 'name',
                    label: 'Student',
                    render: (row) => (
                      <Link
                        to={`/teacher/students/${id(row.student)}?sessionId=${data.class.sessionId}&classId=${classId}`}
                      >
                        {row.student.name}
                      </Link>
                    ),
                  },
                  {
                    key: 'admission',
                    label: 'Admission ID',
                    render: (row) => row.student.admissionId,
                  },
                  {
                    key: 'roll',
                    label: 'Roll number',
                    render: (row) => row.enrollment.rollNumber || row.enrollment.rollKey || '—',
                  },
                  {
                    key: 'attendance',
                    label: 'Today',
                    render: (row) => <Badge status={row.attendance?.status || 'Unmarked'} />,
                  },
                ]}
              />
            ) : (
              <NoRecords title="No students enrolled in this class" />
            )}
          </>
        )}
      </Load>
    </SchoolPage>
  );
}

export function TeacherStudents() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') || '');
  const [classId, setClassId] = useState(params.get('classId') || '');
  const page = Number(params.get('page') || 1);
  const load = useCallback(
    async (signal) => {
      const [students, classes] = await Promise.all([
        teacherApi.students(
          { page, limit: 20, ...(search ? { search } : {}), ...(classId ? { classId } : {}) },
          signal,
        ),
        teacherApi.classes({ limit: 100 }, signal),
      ]);
      return { ...students, classes: classes.items || [] };
    },
    [page, search, classId],
  );
  const state = useLoad(load, `${page}-${search}-${classId}`);
  return (
    <SchoolPage
      title="Assigned students"
      description="Student records within your active class and subject assignments."
    >
      <form
        className={styles.filters}
        onSubmit={(e) => {
          e.preventDefault();
          setParams({ ...(search ? { search } : {}), ...(classId ? { classId } : {}), page: '1' });
        }}
      >
        <label>
          Search name or admission ID
          <TextInput value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <label>
          Assigned class
          <SelectField value={classId} onChange={(e) => setClassId(e.target.value)}>
            <option value="">All assigned classes</option>
            {state.data?.classes.map((item) => (
              <option key={id(item.class)} value={id(item.class)}>
                {classTitle(item)}
              </option>
            ))}
          </SelectField>
        </label>
        <Button type="submit">Search</Button>
      </form>
      <Load state={state}>
        {(data) => (
          <>
            {data.items?.length ? (
              <DataTable
                rows={data.items}
                getKey={(row) => id(row.student)}
                columns={[
                  {
                    key: 'name',
                    label: 'Student',
                    render: (row) => (
                      <Link
                        to={`/teacher/students/${id(row.student)}?sessionId=${id(row.enrollment.sessionId)}&classId=${id(row.enrollment.classId)}`}
                      >
                        {row.student.name}
                      </Link>
                    ),
                  },
                  {
                    key: 'admissionId',
                    label: 'Admission ID',
                    render: (row) => row.student.admissionId,
                  },
                  {
                    key: 'roll',
                    label: 'Roll number',
                    render: (row) => row.enrollment.rollNumber || '—',
                  },
                  {
                    key: 'class',
                    label: 'Class',
                    render: (row) =>
                      `${row.enrollment.grade || ''} ${row.enrollment.section || ''}`,
                  },
                ]}
              />
            ) : (
              <NoRecords title="No authorized students match this search" />
            )}
            <Pagination
              page={data.page || page}
              totalPages={Math.max(1, Math.ceil((data.total || 0) / (data.limit || 20)))}
              onChange={(value) =>
                setParams({
                  ...(search ? { search } : {}),
                  ...(classId ? { classId } : {}),
                  page: String(value),
                })
              }
            />
          </>
        )}
      </Load>
    </SchoolPage>
  );
}

export function TeacherStudentDetail() {
  const { studentId } = useParams();
  const [params] = useSearchParams();
  const sessionId = params.get('sessionId') || '';
  const classId = params.get('classId') || '';
  const load = useCallback(
    async (signal) => {
      const [detail, assignments] = await Promise.all([
        teacherApi.student(studentId, { sessionId, classId }, signal),
        teacherApi.classes({ sessionId, classId, limit: 100 }, signal),
      ]);
      return {
        ...detail,
        attendanceAuthorized: assignments.items?.some(
          (item) => id(item.class) === classId && isClassTeacher(item),
        ),
      };
    },
    [studentId, sessionId, classId],
  );
  const state = useLoad(load, `${studentId}-${sessionId}-${classId}`);
  return (
    <SchoolPage
      title="Student details"
      description="Authorized profile, enrollment and attendance history."
    >
      <Load state={state}>
        {(data) => (
          <>
            <section className={styles.panel}>
              <h2>{data.student.name}</h2>
              <dl className={styles.details}>
                <dt>Admission ID</dt>
                <dd>{data.student.admissionId}</dd>
                <dt>Enrollment</dt>
                <dd>
                  {data.enrollment.rollNumber || '—'} · {data.enrollment.startDate} onward
                </dd>
                {data.attendanceAuthorized && (
                  <>
                    <dt>Attendance rate</dt>
                    <dd>
                      {data.attendance?.attendanceRate == null
                        ? 'Not available'
                        : `${data.attendance.attendanceRate}%`}
                    </dd>
                  </>
                )}
              </dl>
              {data.attendanceAuthorized && (
                <Stats
                  items={[
                    ['Present', data.attendance?.present ?? 0],
                    ['Absent', data.attendance?.absent ?? 0],
                    ['Marked', data.attendance?.marked ?? 0],
                    ['Unmarked', data.attendance?.missing ?? 0],
                  ]}
                />
              )}
            </section>
            {data.attendanceAuthorized && (
              <section className={styles.panel}>
                <h2>Attendance history</h2>
                {data.attendanceHistory?.length ? (
                  <DataTable
                    rows={data.attendanceHistory}
                    getKey={(row) => id(row)}
                    columns={[
                      { key: 'dateKey', label: 'Date' },
                      {
                        key: 'status',
                        label: 'Status',
                        render: (row) => <Badge status={row.status} />,
                      },
                    ]}
                  />
                ) : (
                  <NoRecords title="No attendance records available" />
                )}
              </section>
            )}
            {!data.attendanceAuthorized && (
              <Alert>Attendance details are available to the class teacher assignment only.</Alert>
            )}
          </>
        )}
      </Load>
    </SchoolPage>
  );
}

export function attendancePayload(roster, marks, submit, version) {
  const records = roster.flatMap((row) => {
    const studentId = id(row.student);
    const status = marks[studentId] || row.attendance?.status;
    if (status && !['PRESENT', 'ABSENT'].includes(status)) {
      throw new Error('Attendance must be Present or Absent.');
    }
    return status ? [{ studentId, status }] : [];
  });
  if (submit && records.length !== roster.length)
    throw new Error('Mark every eligible student before submitting.');
  if (!records.length) throw new Error('Mark at least one student before saving.');
  return { expectedVersion: version || 0, records, submit };
}
export function marksPayload(roster, values, absences, configs, submit) {
  const marks = roster
    .map((row) => {
      const studentId = id(row.student);
      const value = values[studentId];
      const absent = Boolean(absences[studentId]);
      if ((value === undefined || value === '') && !absent) return null;
      const score = absent ? 0 : Number(value);
      const mark = row.mark;
      if (
        !Number.isFinite(score) ||
        score < 0 ||
        score > configs.maxMarks ||
        Number(score.toFixed(2)) !== score
      )
        throw new Error(`Enter a score from 0 to ${configs.maxMarks}, with at most two decimals.`);
      return { studentId, score, absent, expectedVersion: mark?.version || 0, submit };
    })
    .filter(Boolean);
  if (!marks.length) throw new Error('Enter at least one mark.');
  return {
    sessionId: id(configs.session),
    classId: id(configs.class),
    subjectId: id(configs.subject),
    marks,
  };
}

export function TeacherAttendance() {
  const [scope, setScope] = useState({});
  const [view, setView] = useState('daily');
  const [notice, setNotice] = useState('');
  const [revision, setRevision] = useState(0);
  const load = useCallback(
    async (signal) => {
      const [classes, overview] = await Promise.all([
        teacherApi.classes({ limit: 100 }, signal),
        teacherApi.overview({ date: scope.date || today() }, signal),
      ]);
      return { classes: classes.items || [], overview };
    },
    [scope.date],
  );
  const refs = useLoad(load, String(revision));
  const choices = refs.data?.classes || [];
  const classTeachers = choices.filter(isClassTeacher);
  const active = classTeachers.find((row) => id(row.class) === scope.classId);
  const registerLoad = useCallback(
    async (signal) => {
      if (!scope.classId || !scope.date || !active) return { empty: true };
      const sessionId = id(active.class.sessionId);
      const [roster, history] = await Promise.all([
        teacherApi.attendance(
          'roster',
          { sessionId, classId: scope.classId, date: scope.date },
          { signal },
        ),
        teacherApi.attendance(
          'registers',
          {
            sessionId,
            classId: scope.classId,
            fromDate: scope.date,
            toDate: scope.date,
            limit: 10,
          },
          { signal },
        ),
      ]);
      return { roster, register: history.items?.[0] || null };
    },
    [scope.classId, scope.date, active],
  );
  const register = useLoad(registerLoad, `${scope.classId}-${scope.date}-${revision}`);
  const historyLoad = useCallback(
    async (signal) => {
      if (!scope.classId || !active) return null;
      const query = {
        sessionId: id(active.class.sessionId),
        classId: scope.classId,
        fromDate: scope.fromDate || scope.date,
        toDate: scope.toDate || scope.date,
        page: 1,
        limit: 50,
      };
      const [history, summary] = await Promise.all([
        teacherApi.attendance('registers', query, { signal }),
        teacherApi.attendance('summary', query, { signal }),
      ]);
      return { history, summary };
    },
    [scope.classId, scope.date, scope.fromDate, scope.toDate, active],
  );
  const attendanceHistory = useLoad(
    historyLoad,
    `${scope.classId}-${scope.fromDate}-${scope.toDate}-${revision}`,
  );
  const [marks, setMarks] = useState({});
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const roster = register.data?.roster?.roster || [];
    setMarks(
      Object.fromEntries(roster.map((row) => [id(row.student), row.attendance?.status || ''])),
    );
  }, [register.data]);
  const save = async (submit) => {
    setFailure('');
    setBusy(true);
    try {
      const payload = attendancePayload(
        register.data.roster.roster,
        marks,
        submit,
        register.data.register?.version,
      );
      const query = {
        sessionId: id(active.class.sessionId),
        classId: scope.classId,
        date: scope.date,
      };
      const current = register.data.register;
      await teacherApi.attendance(`registers${current ? `/${id(current)}` : ''}`, query, {
        method: current ? 'PATCH' : 'POST',
        body: payload,
      });
      setNotice(submit ? 'Attendance submitted and locked.' : 'Attendance draft saved.');
      setRevision((v) => v + 1);
    } catch (error) {
      setFailure(
        error.code === 'VERSION_CONFLICT'
          ? 'The register changed elsewhere. Reload it before editing again.'
          : error.message,
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <SchoolPage
      title="Attendance"
      description="Class teachers may save and submit the daily register."
    >
      <Load state={refs}>
        {() => (
          <>
            <form
              className={styles.filters}
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const fromDate = f.get('fromDate');
                const toDate = f.get('toDate');
                if (fromDate > toDate || toDate > today()) {
                  setFailure('Choose a valid date range ending no later than today.');
                  return;
                }
                setScope({ classId: f.get('classId'), date: f.get('date'), fromDate, toDate });
                setNotice('');
                setFailure('');
              }}
            >
              <label>
                Assigned class
                <SelectField name="classId" required defaultValue={scope.classId || ''}>
                  <option value="">Choose class</option>
                  {classTeachers.map((row) => (
                    <option key={id(row.class)} value={id(row.class)}>
                      {classTitle(row)}
                    </option>
                  ))}
                </SelectField>
              </label>
              <label>
                Date
                <TextInput
                  name="date"
                  type="date"
                  max={today()}
                  defaultValue={scope.date || today()}
                  required
                />
              </label>
              <label>
                History from
                <TextInput
                  name="fromDate"
                  type="date"
                  max={today()}
                  defaultValue={scope.fromDate || today()}
                  required
                />
              </label>
              <label>
                Through
                <TextInput
                  name="toDate"
                  type="date"
                  max={today()}
                  defaultValue={scope.toDate || today()}
                  required
                />
              </label>
              <Button type="submit">Load register</Button>
            </form>
            <div className={styles.quick} aria-label="Attendance views">
              <Button
                variant={view === 'daily' ? 'appPrimary' : 'appSecondary'}
                aria-pressed={view === 'daily'}
                onClick={() => setView('daily')}
              >
                Daily register
              </Button>
              <Button
                variant={view === 'history' ? 'appPrimary' : 'appSecondary'}
                aria-pressed={view === 'history'}
                onClick={() => setView('history')}
              >
                History &amp; summary
              </Button>
            </div>
            {!classTeachers.length && (
              <Alert>
                Your account has no class teacher assignment. Subject teacher assignments cannot
                record attendance.
              </Alert>
            )}
            {notice && <Alert tone="success">{notice}</Alert>}
            {failure && <Alert tone="danger">{failure}</Alert>}
            {scope.classId && view === 'daily' && (
              <Load state={register}>
                {(data) =>
                  data.empty ? (
                    <NoRecords title="Choose a class and date" />
                  ) : (
                    (() => {
                      const roster = data.roster.roster || [];
                      const locked = data.register && data.register.status !== 'DRAFT';
                      const present = roster.filter(
                        (r) => (marks[id(r.student)] || r.attendance?.status) === 'PRESENT',
                      ).length;
                      const absent = roster.filter(
                        (r) => (marks[id(r.student)] || r.attendance?.status) === 'ABSENT',
                      ).length;
                      return (
                        <>
                          <Stats
                            items={[
                              ['Eligible', roster.length],
                              ['Present', present],
                              ['Absent', absent],
                              ['Unmarked', roster.length - present - absent],
                            ]}
                          />
                          <section className={styles.panel}>
                            <header>
                              <h2>Daily register · {scope.date}</h2>
                              <Badge status={data.register?.status || 'Not started'} />
                            </header>
                            {locked && (
                              <Alert>
                                Submitted registers are read only for teachers. Contact the School
                                Admin for a correction.
                              </Alert>
                            )}
                            {roster.length ? (
                              <DataTable
                                rows={roster}
                                getKey={(row) => id(row.student)}
                                columns={[
                                  {
                                    key: 'student',
                                    label: 'Student',
                                    render: (row) => (
                                      <>
                                        {row.student.name}
                                        <small>{row.student.admissionId}</small>
                                      </>
                                    ),
                                  },
                                  {
                                    key: 'status',
                                    label: 'Attendance',
                                    render: (row) => (
                                      <SelectField
                                        aria-label={`Attendance for ${row.student.name}`}
                                        value={marks[id(row.student)] || ''}
                                        disabled={locked}
                                        onChange={(e) =>
                                          setMarks((v) => ({
                                            ...v,
                                            [id(row.student)]: e.target.value,
                                          }))
                                        }
                                      >
                                        <option value="">Unmarked</option>
                                        <option value="PRESENT">Present</option>
                                        <option value="ABSENT">Absent</option>
                                      </SelectField>
                                    ),
                                  },
                                ]}
                              />
                            ) : (
                              <NoRecords title="No eligible students" />
                            )}
                            {!locked && (
                              <div className={styles.actions}>
                                <Button
                                  variant="appSecondary"
                                  disabled={busy || !roster.length}
                                  onClick={() => save(false)}
                                >
                                  Save draft
                                </Button>
                                <Button
                                  disabled={busy || !roster.length}
                                  onClick={() => save(true)}
                                >
                                  Submit register
                                </Button>
                              </div>
                            )}
                          </section>
                        </>
                      );
                    })()
                  )
                }
              </Load>
            )}
            {scope.classId && view === 'history' && (
              <Load state={attendanceHistory}>
                {(data) =>
                  data && (
                    <>
                      <Stats
                        items={[
                          ['Present', data.summary.present],
                          ['Absent', data.summary.absent],
                          [
                            'Attendance rate',
                            data.summary.attendanceRate == null
                              ? '—'
                              : `${data.summary.attendanceRate}%`,
                          ],
                          ['Submitted registers', data.summary.registers],
                        ]}
                      />
                      <section className={styles.panel}>
                        <h2>Attendance history</h2>
                        {data.history.items?.length ? (
                          <DataTable
                            rows={data.history.items}
                            getKey={(row) => id(row)}
                            columns={[
                              { key: 'dateKey', label: 'Date' },
                              {
                                key: 'status',
                                label: 'Status',
                                render: (row) => <Badge status={row.status} />,
                              },
                              { key: 'version', label: 'Version' },
                            ]}
                          />
                        ) : (
                          <NoRecords title="No attendance registers in this date range" />
                        )}
                      </section>
                    </>
                  )
                }
              </Load>
            )}
          </>
        )}
      </Load>
    </SchoolPage>
  );
}

export function TeacherExaminations() {
  const [selected, setSelected] = useState(null);
  const [values, setValues] = useState({});
  const [absences, setAbsences] = useState({});
  const [failure, setFailure] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const examsLoad = useCallback(async (signal) => {
    const [examinations, assignments] = await Promise.all([
      teacherApi.examinations({ page: 1, limit: 100 }, signal),
      teacherApi.classes({ limit: 100 }, signal),
    ]);
    return { ...examinations, assignedClasses: assignments.items || [] };
  }, []);
  const exams = useLoad(examsLoad);
  const rosterLoad = useCallback(
    (signal) =>
      selected
        ? teacherApi.examinationRoster(
            id(selected.exam),
            {
              sessionId: id(selected.exam.sessionId),
              classId: selected.classId,
              subjectId: selected.subjectId,
            },
            signal,
          )
        : Promise.resolve(null),
    [selected],
  );
  const rosterState = useLoad(
    rosterLoad,
    selected ? `${id(selected.exam)}-${selected.classId}-${selected.subjectId}` : 'none',
  );
  const edit = async (exam, config, subject) => {
    setFailure('');
    setNotice('');
    setValues({});
    setAbsences({});
    setSelected({ exam, classId: id(config.classId), subjectId: id(subject.subjectId) });
  };
  const save = async (submit) => {
    try {
      setFailure('');
      setBusy(true);
      const data = rosterState.data;
      const body = marksPayload(
        data.roster,
        values,
        absences,
        {
          maxMarks: data.subjectConfig.maxMarks,
          session: data.examination.sessionId,
          class: data.classConfig.classId,
          subject: data.subjectConfig.subjectId,
        },
        submit,
      );
      await teacherApi.saveMarks(id(data.examination), body);
      setNotice(submit ? 'Marks submitted.' : 'Marks draft saved.');
      rosterState.reload();
    } catch (error) {
      setFailure(
        error.code === 'VERSION_CONFLICT'
          ? 'Marks changed elsewhere or the exam is no longer open. Reload the roster.'
          : error.message,
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <SchoolPage
      title="Examinations"
      description="Enter marks only for assigned subjects in examinations opened by the School Admin."
    >
      <Load state={exams}>
        {(data) => (
          <>
            {data.items?.length ? (
              data.items.map((exam) => (
                <section className={styles.panel} key={id(exam)}>
                  <header>
                    <h2>{exam.name}</h2>
                    <Badge status={exam.status} />
                  </header>
                  {exam.classConfigs?.map((config) => (
                    <div className={styles.examConfig} key={id(config.classId)}>
                      {(() => {
                        const assigned = data.assignedClasses.find(
                          (row) => id(row.class) === id(config.classId),
                        );
                        return (
                          <strong>{assigned ? classTitle(assigned) : 'Assigned class'}</strong>
                        );
                      })()}
                      {config.subjects?.map((subject) => (
                        <Button
                          key={id(subject.subjectId)}
                          variant="appSecondary"
                          disabled={exam.status !== 'OPEN' || !subject.examDate}
                          onClick={() => edit(exam, config, subject)}
                        >
                          {(() => {
                            const assigned = data.assignedClasses.find(
                              (row) => id(row.class) === id(config.classId),
                            );
                            const subjectName = assigned?.assignments.find(
                              (assignment) => id(assignment.subjectId) === id(subject.subjectId),
                            )?.subject?.name;
                            return `Enter marks${subjectName ? ` · ${subjectName}` : ''} · ${subject.examDate || 'Date not set'}`;
                          })()}
                        </Button>
                      ))}
                    </div>
                  ))}
                  {exam.status === 'DRAFT' && (
                    <p>
                      Awaiting School Admin to open the examination. Examination setup and lifecycle
                      remain admin controlled.
                    </p>
                  )}
                </section>
              ))
            ) : (
              <NoRecords title="No examinations available for your assignments" />
            )}
            {failure && <Alert tone="danger">{failure}</Alert>}
            {notice && <Alert tone="success">{notice}</Alert>}
            {selected && (
              <Load state={rosterState}>
                {(data) =>
                  data && (
                    <section className={styles.panel}>
                      <header>
                        <h2>
                          {data.examination.name} · {data.subjectConfig.maxMarks} marks
                        </h2>
                        <Button variant="appSecondary" onClick={() => setSelected(null)}>
                          Close
                        </Button>
                      </header>
                      <p>
                        Scores can be drafted or submitted while the examination is OPEN. Empty
                        means missing; zero is a valid score; examination absence is recorded
                        separately.
                      </p>
                      {data.roster?.length ? (
                        <DataTable
                          rows={data.roster}
                          getKey={(row) => id(row.student)}
                          columns={[
                            {
                              key: 'student',
                              label: 'Student',
                              render: (row) => (
                                <>
                                  {row.student.name}
                                  <small>{row.student.admissionId}</small>
                                </>
                              ),
                            },
                            {
                              key: 'score',
                              label: 'Score',
                              render: (row) => (
                                <TextInput
                                  aria-label={`Marks for ${row.student.name}`}
                                  type="number"
                                  min="0"
                                  max={data.subjectConfig.maxMarks}
                                  step="0.01"
                                  placeholder="Missing"
                                  value={values[id(row.student)] ?? row.mark?.score ?? ''}
                                  disabled={
                                    data.examination.status !== 'OPEN' ||
                                    (absences[id(row.student)] ?? row.mark?.absence)
                                  }
                                  onChange={(e) =>
                                    setValues((v) => ({ ...v, [id(row.student)]: e.target.value }))
                                  }
                                />
                              ),
                            },
                            {
                              key: 'absence',
                              label: 'Examination absence',
                              render: (row) => (
                                <input
                                  aria-label={`Absent for ${row.student.name}`}
                                  type="checkbox"
                                  checked={absences[id(row.student)] ?? Boolean(row.mark?.absence)}
                                  disabled={data.examination.status !== 'OPEN'}
                                  onChange={(e) =>
                                    setAbsences((v) => ({
                                      ...v,
                                      [id(row.student)]: e.target.checked,
                                    }))
                                  }
                                />
                              ),
                            },
                            {
                              key: 'status',
                              label: 'Status',
                              render: (row) => <Badge status={row.mark?.status || 'MISSING'} />,
                            },
                          ]}
                        />
                      ) : (
                        <NoRecords title="No eligible students for this subject" />
                      )}
                      {data.examination.status === 'OPEN' && (
                        <div className={styles.actions}>
                          <Button
                            variant="appSecondary"
                            disabled={busy}
                            onClick={() => save(false)}
                          >
                            Save marks draft
                          </Button>
                          <Button disabled={busy} onClick={() => save(true)}>
                            Submit marks
                          </Button>
                        </div>
                      )}
                    </section>
                  )
                }
              </Load>
            )}
          </>
        )}
      </Load>
    </SchoolPage>
  );
}

export function TeacherSubjects() {
  const load = useCallback((signal) => teacherApi.classes({ limit: 100 }, signal), []);
  const state = useLoad(load);
  return (
    <SchoolPage title="My subjects" description="Subject teaching assignments for your classes.">
      <Load state={state}>
        {(data) => {
          const rows = (data.items || []).flatMap((item) =>
            (item.assignments || [])
              .filter((assignment) => assignment.kind === 'SUBJECT')
              .map((assignment) => ({ assignment, academicClass: item.class })),
          );
          return rows.length ? (
            <DataTable
              rows={rows}
              getKey={(row) => id(row.assignment)}
              columns={[
                {
                  key: 'subject',
                  label: 'Subject',
                  render: (row) => row.assignment.subject?.name || 'Subject',
                },
                {
                  key: 'class',
                  label: 'Class / section',
                  render: (row) => classTitle({ class: row.academicClass }),
                },
                {
                  key: 'session',
                  label: 'Academic session',
                  render: () => data.session?.name || '—',
                },
                {
                  key: 'period',
                  label: 'Assignment period',
                  render: (row) =>
                    `${row.assignment.startDate || 'Session start'} – ${row.assignment.endDateExclusive || 'Ongoing'}`,
                },
                {
                  key: 'status',
                  label: 'Status',
                  render: (row) => <Badge status={row.assignment.status} />,
                },
              ]}
            />
          ) : (
            <NoRecords title="No subject assignments" />
          );
        }}
      </Load>
    </SchoolPage>
  );
}

export function TeacherRoutes() {
  return (
    <Routes>
      <Route path="dashboard" element={<TeacherDashboard />} />
      <Route path="classes" element={<TeacherClasses />} />
      <Route path="classes/:classId" element={<TeacherClassDetail />} />
      <Route path="students" element={<TeacherStudents />} />
      <Route path="students/:studentId" element={<TeacherStudentDetail />} />
      <Route path="attendance" element={<TeacherAttendance />} />
      <Route path="examinations" element={<TeacherExaminations />} />
      <Route path="results" element={<DeferredTeacherPage component={TeacherResultsPage} />} />
      <Route
        path="report-cards"
        element={<DeferredTeacherPage component={TeacherReportCardsPage} />}
      />
      <Route path="analytics" element={<DeferredTeacherPage component={TeacherAnalyticsPage} />} />
      <Route path="insights" element={<DeferredTeacherPage component={TeacherInsightsPage} />} />
      <Route path="subjects" element={<TeacherSubjects />} />
      <Route path="settings" element={<AccountSettingsPage />} />
      <Route path="*" element={<TeacherDashboard />} />
    </Routes>
  );
}
