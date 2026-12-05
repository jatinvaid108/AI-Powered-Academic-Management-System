import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '../../components/ui/Button.jsx';
import { DataTable, Pagination } from '../../components/ui/DataTable.jsx';
import { Alert, ErrorState, Spinner } from '../../components/ui/Feedback.jsx';
import { SelectField, TextInput } from '../../components/ui/FormField.jsx';
import { academicApi } from '../../services/academicApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { teacherApi } from '../../services/teacherApi.js';
import { allSchoolRecords } from '../../services/schoolApi.js';
import {
  Badge,
  NoRecords,
  SchoolPage,
  Stats,
  useSchoolLoad,
  useSchoolReferences,
} from './SchoolUi.jsx';
import { recordId, today } from './schoolSchemas.js';
import styles from '../platform/platform.module.css';

const id = (value) => (typeof value === 'string' ? value : recordId(value));
function useAction() {
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (action, success) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const value = await action();
      setNotice(success);
      return value;
    } catch (e) {
      setError(e.message);
      return null;
    } finally {
      setBusy(false);
    }
  };
  return { error, notice, busy, run };
}
function SelectReference({ label, name, rows, title, required = true, value }) {
  return (
    <label>
      {label}
      <SelectField name={name} required={required} defaultValue={value || ''}>
        <option value="">Choose {label.toLowerCase()}</option>
        {rows.map((row) => (
          <option key={id(row)} value={id(row)}>
            {title(row)}
          </option>
        ))}
      </SelectField>
    </label>
  );
}
function DownloadButton({ onClick, children = 'Download PDF' }) {
  const [error, setError] = useState('');
  const download = async () => {
    setError('');
    try {
      const blob = await onClick();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'classwise-report-card.pdf';
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e.message);
    }
  };
  return (
    <span>
      <Button size="small" variant="appSecondary" onClick={download}>
        {children}
      </Button>
      {error && <small role="alert">{error}</small>}
    </span>
  );
}

export function ExaminationsPage() {
  const refs = useSchoolReferences();
  const action = useAction();
  const [filters, setFilters] = useState({});
  const [transitionReason, setTransitionReason] = useState('');
  const [selection, setSelection] = useState(null);
  const [review, setReview] = useState(null);
  const load = useCallback(
    (signal) => academicApi.exams({ page: 1, limit: 20, ...filters }, signal),
    [filters],
  );
  const state = useSchoolLoad(load);
  const submit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const subjectIds = data.getAll('subjectId');
    const maximums = data.getAll('maxMarks');
    const dates = data.getAll('examDate');
    const classId = data.get('classId');
    const body = {
      name: data.get('name'),
      sessionId: data.get('sessionId'),
      classConfigs: [
        {
          classId,
          subjects: subjectIds.map((subjectId, i) => ({
            subjectId,
            maxMarks: Number(maximums[i]),
            ...(dates[i] ? { examDate: dates[i] } : {}),
          })),
        },
      ],
    };
    const result = await action.run(() => academicApi.createExam(body), 'Examination created.');
    if (result) {
      form.reset();
      state.reload();
    }
  };
  const transition = (exam, status) =>
    action
      .run(
        () =>
          exam.status === 'REVIEW' && status === 'OPEN'
            ? academicApi.reopenExam(id(exam), {
                expectedVersion: exam.version,
                reason: transitionReason,
              })
            : academicApi.transitionExam(id(exam), {
                status,
                expectedVersion: exam.version,
                ...(exam.status === 'FINALIZED' ? { reason: transitionReason } : {}),
              }),
        `Examination moved to ${status}.`,
      )
      .then((result) => result && state.reload());
  return (
    <SchoolPage
      title="Examinations"
      description="Configure examinations, review submitted marks and manage results."
      actions={
        <Link to="/admin/analytics" className={styles.link}>
          Academic analytics
        </Link>
      }
    >
      {(action.error || action.notice) && (
        <Alert tone={action.error ? 'danger' : 'success'}>{action.error || action.notice}</Alert>
      )}
      <section className={styles.card}>
        <h2>Create examination</h2>
        <form className={styles.form} onSubmit={submit}>
          <label>
            Examination name
            <TextInput name="name" required maxLength={120} placeholder="e.g. Term 1 Assessment" />
          </label>
          <SelectReference
            label="Academic session"
            name="sessionId"
            rows={refs.data?.sessions || []}
            title={(row) => row.name}
          />
          <SelectReference
            label="Class"
            name="classId"
            rows={refs.data?.classes || []}
            title={(row) => `${row.grade} ${row.section || ''}`}
          />
          <SelectReference
            label="Subject"
            name="subjectId"
            rows={refs.data?.subjects || []}
            title={(row) => `${row.name}${row.code ? ` · ${row.code}` : ''}`}
          />
          <label>
            Maximum marks
            <TextInput name="maxMarks" type="number" min="0.01" step="0.01" required />
          </label>
          <label>
            Examination date
            <TextInput name="examDate" type="date" required />
          </label>
          <Button type="submit" disabled={action.busy}>
            Create draft
          </Button>
        </form>
        <p>
          Set up one class and subject at a time. Add further subjects and classes through Edit
          while the examination is in draft.
        </p>
      </section>
      <section className={styles.card}>
        <header>
          <h2>Examination list</h2>
        </header>
        <label>
          Reason for reopening or amending results
          <TextInput
            value={transitionReason}
            onChange={(e) => setTransitionReason(e.target.value)}
            maxLength={500}
          />
        </label>
        <form
          className={styles.filters}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            setFilters({ page: 1, ...Object.fromEntries([...data].filter(([, value]) => value)) });
          }}
        >
          <label>
            Search examinations
            <TextInput
              name="search"
              placeholder="Examination name"
              maxLength={100}
              defaultValue={filters.search || ''}
            />
          </label>
          <label>
            Status
            <SelectField name="status" defaultValue={filters.status || ''}>
              <option value="">All statuses</option>
              {['DRAFT', 'OPEN', 'REVIEW', 'FINALIZED'].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </SelectField>
          </label>
          <SelectReference
            label="Session"
            name="sessionId"
            required={false}
            rows={refs.data?.sessions || []}
            title={(row) => row.name}
            value={filters.sessionId}
          />
          <SelectReference
            label="Class"
            name="classId"
            required={false}
            rows={refs.data?.classes || []}
            title={(row) => `${row.grade} ${row.section || ''}`}
            value={filters.classId}
          />
          <Button type="submit" variant="appSecondary">
            Filter
          </Button>
        </form>
        <Load state={state}>
          {(data) => {
            const rows = data.items;
            return rows.length ? (
              <>
                <DataTable
                  rows={rows}
                  getKey={id}
                  columns={[
                    {
                      key: 'name',
                      label: 'Examination',
                      render: (row) => (
                        <button className={styles.link} onClick={() => setSelection(id(row))}>
                          {row.name}
                        </button>
                      ),
                    },
                    {
                      key: 'sessionId',
                      label: 'Session',
                      render: (row) =>
                        refs.data?.sessions.find((x) => id(x) === id(row.sessionId))?.name ||
                        'Session',
                    },
                    {
                      key: 'classConfigs',
                      label: 'Scope',
                      render: (row) =>
                        `${row.classConfigs?.length || 0} classes · ${row.classConfigs?.reduce((n, c) => n + c.subjects.length, 0) || 0} subjects`,
                    },
                    {
                      key: 'progress',
                      label: 'Marks review',
                      render: () => 'Open examination to view actual submitted progress',
                    },
                    {
                      key: 'status',
                      label: 'Status',
                      render: (row) => <Badge status={row.status} />,
                    },
                    {
                      key: 'actions',
                      label: 'Actions',
                      render: (row) => (
                        <div className={styles.actions}>
                          <Button
                            size="small"
                            variant="appSecondary"
                            onClick={() => setReview(row)}
                          >
                            Results
                          </Button>
                          {row.status === 'DRAFT' && (
                            <Button
                              size="small"
                              onClick={() => transition(row, 'OPEN')}
                              disabled={action.busy}
                            >
                              Open
                            </Button>
                          )}
                          {row.status === 'OPEN' && (
                            <Button
                              size="small"
                              variant="appSecondary"
                              onClick={() => transition(row, 'REVIEW')}
                            >
                              Review
                            </Button>
                          )}
                          {row.status === 'REVIEW' && (
                            <>
                              <Button
                                size="small"
                                variant="appSecondary"
                                onClick={() => transition(row, 'OPEN')}
                                disabled={action.busy || !transitionReason.trim()}
                              >
                                Reopen
                              </Button>
                              <Button
                                size="small"
                                onClick={() => transition(row, 'FINALIZED')}
                                disabled={action.busy}
                              >
                                Finalize
                              </Button>
                            </>
                          )}
                          {row.status === 'FINALIZED' && (
                            <Button
                              size="small"
                              variant="appSecondary"
                              disabled={!transitionReason.trim() || action.busy}
                              onClick={() => transition(row, 'REVIEW')}
                            >
                              Reopen for amendment
                            </Button>
                          )}
                        </div>
                      ),
                    },
                  ]}
                />
                <Pagination
                  page={data.page}
                  totalPages={Math.max(1, Math.ceil(data.total / data.limit))}
                  onChange={(page) => setFilters((current) => ({ ...current, page }))}
                />
              </>
            ) : (
              <NoRecords title="No examinations match these filters" />
            );
          }}
        </Load>
      </section>
      {selection && <ExamDetail examId={selection} onClose={() => setSelection(null)} />}
      {review && <ResultsPanel exam={review} onClose={() => setReview(null)} />}
    </SchoolPage>
  );
}
function Load({ state, children }) {
  if (state.error) return <ErrorState title={state.error.message} onRetry={state.reload} />;
  if (!state.data) return <Spinner />;
  return children(state.data);
}
function ExamDetail({ examId, onClose }) {
  const refs = useSchoolReferences();
  const action = useAction();
  const [scope, setScope] = useState(null);
  const [roster, setRoster] = useState(null);
  const [values, setValues] = useState({});
  const [absences, setAbsences] = useState({});
  const [reason, setReason] = useState('');
  const load = useCallback((signal) => academicApi.exam(examId, {}, signal), [examId]);
  const state = useSchoolLoad(load);
  if (state.error)
    return (
      <section className={styles.card}>
        <ErrorState title={state.error.message} onRetry={state.reload} />
        <Button onClick={onClose}>Close</Button>
      </section>
    );
  if (!state.data) return <Spinner />;
  const exam = state.data.examination || state.data;
  const config = exam.classConfigs?.find((c) => id(c.classId) === scope?.classId);
  const subject = config?.subjects.find((s) => id(s.subjectId) === scope?.subjectId);
  const openRoster = async (classId, subjectId) => {
    const result = await action.run(
      () => academicApi.roster(examId, { sessionId: id(exam.sessionId), classId, subjectId }),
      'Roster loaded.',
    );
    if (result) {
      setRoster(result);
      setScope({ classId, subjectId });
      setValues(Object.fromEntries(result.roster.map((r) => [id(r.student), r.mark?.score ?? ''])));
      setAbsences(
        Object.fromEntries(result.roster.map((r) => [id(r.student), Boolean(r.mark?.absence)])),
      );
    }
  };
  const save = async (submit) => {
    const marks = roster.roster
      .filter(
        (r) =>
          absences[id(r.student)] ||
          (values[id(r.student)] !== '' && values[id(r.student)] !== null),
      )
      .map((r) => ({
        studentId: id(r.student),
        score: absences[id(r.student)] ? 0 : Number(values[id(r.student)]),
        absent: Boolean(absences[id(r.student)]),
        expectedVersion: r.mark?.version || 0,
        submit,
      }));
    if (!marks.length) return;
    const out = await action.run(
      () => academicApi.saveMarks(examId, { sessionId: id(exam.sessionId), ...scope, marks }),
      submit ? 'Marks submitted.' : 'Marks saved as draft.',
    );
    if (out) {
      const next = await academicApi.roster(examId, { sessionId: id(exam.sessionId), ...scope });
      setRoster(next);
    }
  };
  return (
    <section className={styles.card}>
      <header>
        <div>
          <h2>
            {exam.name} · {exam.status}
          </h2>
          <p>
            Version {exam.version} · Result revision {exam.resultRevision}
          </p>
        </div>
        <Button variant="appSecondary" onClick={onClose}>
          Close
        </Button>
      </header>
      {action.error && <Alert tone="danger">{action.error}</Alert>}
      {action.notice && <Alert>{action.notice}</Alert>}
      {exam.status === 'DRAFT' && (
        <form
          className={styles.filters}
          onSubmit={async (e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const name = String(form.get('name')).trim();
            const classId = String(form.get('editClassId') || '');
            const subjectId = String(form.get('editSubjectId') || '');
            if (
              (classId || subjectId) &&
              (!classId || !subjectId || !Number(form.get('editMaxMarks')))
            ) {
              await action.run(async () => {
                throw new Error('Choose both a class and subject, and enter maximum marks.');
              });
              return;
            }
            const classConfigs = exam.classConfigs.map((item) => ({
              ...item,
              classId: id(item.classId),
              subjects: item.subjects.map((subject) => ({
                ...subject,
                subjectId: id(subject.subjectId),
              })),
            }));
            if (classId && subjectId) {
              let target = classConfigs.find((item) => item.classId === classId);
              if (!target) {
                target = { classId, subjects: [] };
                classConfigs.push(target);
              }
              const subject = {
                subjectId,
                maxMarks: Number(form.get('editMaxMarks')),
                examDate: String(form.get('editExamDate')),
              };
              const prior = target.subjects.find((item) => item.subjectId === subjectId);
              if (prior) Object.assign(prior, subject);
              else target.subjects.push(subject);
            }
            const updated = await action.run(
              () =>
                academicApi.updateExam(examId, {
                  name,
                  ...(classId && subjectId ? { classConfigs } : {}),
                  expectedVersion: exam.version,
                }),
              'Examination updated.',
            );
            if (updated) state.reload();
          }}
        >
          <label>
            Edit examination name
            <TextInput name="name" defaultValue={exam.name} maxLength={120} required />
          </label>
          <SelectReference
            label="Add or edit class"
            name="editClassId"
            required={false}
            rows={
              refs.data?.classes.filter((row) => id(row.sessionId) === id(exam.sessionId)) || []
            }
            title={(row) => `${row.grade} ${row.section || ''}`}
          />
          <SelectReference
            label="Add or edit subject"
            name="editSubjectId"
            required={false}
            rows={refs.data?.subjects || []}
            title={(row) => row.name}
          />
          <label>
            Maximum marks for selected subject
            <TextInput name="editMaxMarks" type="number" min="0.01" step="0.01" />
          </label>
          <label>
            Examination date
            <TextInput name="editExamDate" type="date" />
          </label>
          <Button type="submit" disabled={action.busy}>
            Save draft changes
          </Button>
        </form>
      )}
      {(exam.classConfigs || []).map((c) => (
        <article key={id(c.classId)}>
          <h3>
            {refs.data?.classes.find((r) => id(r) === id(c.classId))?.grade || 'Class'}{' '}
            {refs.data?.classes.find((r) => id(r) === id(c.classId))?.section}
          </h3>
          <div className={styles.actions}>
            {c.subjects.map((s) => (
              <Button
                key={id(s.subjectId)}
                variant="appSecondary"
                onClick={() => openRoster(id(c.classId), id(s.subjectId))}
              >
                {refs.data?.subjects.find((r) => id(r) === id(s.subjectId))?.name || 'Subject'} ·{' '}
                {s.maxMarks} marks
              </Button>
            ))}
          </div>
        </article>
      ))}
      {roster && (
        <div>
          <h3>Mark review · {subject?.maxMarks} maximum</h3>
          <p>
            Missing, zero and examination absence are distinct. Results and totals are calculated by
            the server.
          </p>
          <Stats
            items={[
              ['Eligible students', roster.roster.length],
              ['Submitted', roster.roster.filter((row) => row.mark?.status === 'SUBMITTED').length],
              ['Draft', roster.roster.filter((row) => row.mark?.status === 'DRAFT').length],
              [
                'Missing / incomplete',
                roster.roster.filter((row) => !row.mark || row.mark.status !== 'SUBMITTED').length,
              ],
            ]}
          />
          <DataTable
            rows={roster.roster}
            getKey={(r) => id(r.student)}
            columns={[
              {
                key: 'student',
                label: 'Student',
                render: (r) => (
                  <>
                    {r.student.name}
                    <small>{r.student.admissionId}</small>
                  </>
                ),
              },
              {
                key: 'score',
                label: 'Score',
                render: (r) => (
                  <TextInput
                    aria-label={`Score for ${r.student.name}`}
                    type="number"
                    min="0"
                    max={subject.maxMarks}
                    step="0.01"
                    placeholder="Missing"
                    value={values[id(r.student)] ?? ''}
                    disabled={
                      Boolean(absences[id(r.student)]) ||
                      (roster.examination.status !== 'OPEN' &&
                        !(roster.examination.status === 'REVIEW' && r.mark?.status === 'SUBMITTED'))
                    }
                    onChange={(e) => setValues((v) => ({ ...v, [id(r.student)]: e.target.value }))}
                  />
                ),
              },
              {
                key: 'absence',
                label: 'Exam absence',
                render: (r) => (
                  <label>
                    <input
                      type="checkbox"
                      aria-label={`Absent for ${r.student.name}`}
                      checked={Boolean(absences[id(r.student)])}
                      disabled={
                        roster.examination.status !== 'OPEN' &&
                        !(roster.examination.status === 'REVIEW' && r.mark?.status === 'SUBMITTED')
                      }
                      onChange={(e) => {
                        setAbsences((v) => ({ ...v, [id(r.student)]: e.target.checked }));
                        if (e.target.checked) setValues((v) => ({ ...v, [id(r.student)]: '0' }));
                      }}
                    />{' '}
                    Absent
                  </label>
                ),
              },
              {
                key: 'status',
                label: 'Submission',
                render: (r) => <Badge status={r.mark?.status || 'MISSING'} />,
              },
              {
                key: 'correction',
                label: 'Correction',
                render: (r) =>
                  r.mark?.status === 'SUBMITTED' && (
                    <Button
                      size="small"
                      variant="appSecondary"
                      onClick={async () => {
                        const score = absences[id(r.student)] ? 0 : Number(values[id(r.student)]);
                        if (
                          !reason.trim() ||
                          (values[id(r.student)] === '' && !absences[id(r.student)])
                        ) {
                          action.run(async () => {
                            throw new Error('Enter a correction score or absence and a reason.');
                          });
                          return;
                        }
                        const result = await action.run(
                          () =>
                            academicApi.correctMark(examId, id(r.mark), {
                              expectedVersion: r.mark.version,
                              score,
                              absent: Boolean(absences[id(r.student)]),
                              submit: true,
                              reason,
                            }),
                          'Mark corrected with reason.',
                        );
                        if (result) openRoster(scope.classId, scope.subjectId);
                      }}
                    >
                      Apply correction
                    </Button>
                  ),
              },
            ]}
          />
          <label>
            Correction reason
            <TextInput value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
          </label>
          <div className={styles.actions}>
            <Button
              variant="appSecondary"
              disabled={action.busy || exam.status !== 'OPEN'}
              onClick={() => save(false)}
            >
              Save drafts
            </Button>
            <Button disabled={action.busy || exam.status !== 'OPEN'} onClick={() => save(true)}>
              Submit marks
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
function ResultsPanel({ exam, onClose }) {
  const load = useCallback((signal) => academicApi.results(id(exam), {}, signal), [exam]);
  const state = useSchoolLoad(load);
  return (
    <section className={styles.card}>
      <header>
        <h2>Results · {exam.name}</h2>
        <Button variant="appSecondary" onClick={onClose}>
          Close results
        </Button>
      </header>
      <Load state={state}>
        {(data) => (
          <>
            <Stats
              items={[
                ['Classes', data.summary.classes],
                ['Students', data.summary.students],
                ['Complete', data.summary.complete],
                ['Incomplete', data.summary.incomplete],
              ]}
            />
            {data.items.map((group) => (
              <div key={id(group.classId)}>
                <h3>Class results{group.restricted ? ' · authorized subjects only' : ''}</h3>
                {group.configurationIncomplete ? (
                  <Alert>Subject dates are incomplete; results are unavailable.</Alert>
                ) : (
                  <DataTable
                    rows={group.results}
                    getKey={(r) => id(r.student)}
                    columns={[
                      {
                        key: 'student',
                        label: 'Student',
                        render: (r) => r.student?.name || 'Student',
                      },
                      {
                        key: 'subjects',
                        label: 'Subject results',
                        render: (r) =>
                          (r.subjects || [])
                            .map(
                              (s) =>
                                `${s.score === null ? 'Missing' : s.score}/${s.maxMarks}${s.absence ? ' (Absent)' : ''}`,
                            )
                            .join(' · '),
                      },
                      {
                        key: 'totals',
                        label: 'Total',
                        render: (r) =>
                          r.totals
                            ? `${r.totals.obtained}/${r.totals.maximum} · ${r.totals.percentage == null ? 'N/A' : `${r.totals.percentage}%`}`
                            : r.complete === false
                              ? 'Incomplete'
                              : '—',
                      },
                      {
                        key: 'grade',
                        label: 'Grade / outcome',
                        render: (r) => r.grade ?? r.passStatus ?? '—',
                      },
                      {
                        key: 'complete',
                        label: 'Status',
                        render: (r) => <Badge status={r.complete ? 'COMPLETE' : 'INCOMPLETE'} />,
                      },
                      {
                        key: 'correction',
                        label: 'Correction process',
                        render: () =>
                          exam.status === 'FINALIZED'
                            ? 'School Admin must reopen results with a reason before correcting through the marks roster.'
                            : 'Use the marks roster to submit a correction with its required reason.',
                      },
                    ]}
                  />
                )}
              </div>
            ))}
          </>
        )}
      </Load>
    </section>
  );
}

export function ReportCardsPage() {
  const refs = useSchoolReferences();
  const { user } = useAuth();
  const action = useAction();
  const [filters, setFilters] = useState({});
  const [draft, setDraft] = useState(null);
  const load = useCallback(
    (signal) => academicApi.reports({ page: 1, limit: 50, ...filters }, signal),
    [filters],
  );
  const state = useSchoolLoad(load);
  const examLoad = useCallback(async (signal) => {
    const [exams, students] = await Promise.all([
      academicApi.exams({ page: 1, limit: 100 }, signal),
      allSchoolRecords('students', signal),
    ]);
    return { exams: exams.items, students };
  }, []);
  const choices = useSchoolLoad(examLoad);
  const request = async (event, operation) => {
    event.preventDefault();
    const d = Object.fromEntries(new FormData(event.currentTarget));
    const body = {
      examId: d.examId,
      classId: d.classId,
      ...(d.studentId ? { studentId: d.studentId } : {}),
    };
    const result = await action.run(() => operation(body), 'Report request completed.');
    if (result && result.items?.length) setDraft({ report: result.items[0], drafts: result.items });
    else if (result && !result.items) setDraft(result.report || result);
  };
  return (
    <SchoolPage
      title="Report cards"
      description="Preview drafts and manage issued report card history."
    >
      {action.error && <Alert tone="danger">{action.error}</Alert>}
      {action.notice && <Alert>{action.notice}</Alert>}
      <section className={styles.card}>
        <h2>Generate preview</h2>
        <Load state={choices}>
          {(options) => (
            <>
              <form className={styles.form} onSubmit={(e) => request(e, academicApi.draftReport)}>
                <SelectReference
                  label="Examination"
                  name="examId"
                  rows={options.exams}
                  title={(r) => `${r.name} · ${r.status}`}
                />
                <SelectReference
                  label="Class"
                  name="classId"
                  rows={refs.data?.classes || []}
                  title={(r) => `${r.grade} ${r.section || ''}`}
                />
                <SelectReference
                  label="Student"
                  name="studentId"
                  rows={options.students}
                  title={(r) => `${r.name} · ${r.admissionId}`}
                />
                <Button type="submit" disabled={action.busy}>
                  Preview draft
                </Button>
              </form>
              <form className={styles.form} onSubmit={(e) => request(e, academicApi.classDrafts)}>
                <SelectReference
                  label="Examination"
                  name="examId"
                  rows={options.exams}
                  title={(r) => `${r.name} · ${r.status}`}
                />
                <SelectReference
                  label="Class"
                  name="classId"
                  rows={refs.data?.classes || []}
                  title={(r) => `${r.grade} ${r.section || ''}`}
                />
                <Button type="submit" variant="appSecondary" disabled={action.busy}>
                  Generate class drafts
                </Button>
              </form>
            </>
          )}
        </Load>
      </section>
      {draft && (
        <ReportPreview
          value={draft}
          onClose={() => setDraft(null)}
          onIssued={() => {
            setDraft(null);
            state.reload();
          }}
          onChoose={setDraft}
          canIssue={user?.role === 'SCHOOL_ADMIN'}
        />
      )}
      <section className={styles.card}>
        <header>
          <h2>Issued cards and history</h2>
        </header>
        <form
          className={styles.filters}
          onSubmit={(e) => {
            e.preventDefault();
            const d = Object.fromEntries([...new FormData(e.currentTarget)].filter(([, v]) => v));
            setFilters(d);
          }}
        >
          <label>
            Status
            <SelectField name="status">
              <option value="">All</option>
              {['ISSUED', 'SUPERSEDED', 'VOID'].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </SelectField>
          </label>
          <Button type="submit" variant="appSecondary">
            Filter
          </Button>
        </form>
        <Load state={state}>
          {(data) =>
            data.items.length ? (
              <DataTable
                rows={data.items}
                getKey={id}
                columns={[
                  {
                    key: 'snapshot',
                    label: 'Student',
                    render: (r) => r.snapshot?.student?.name || r.studentId,
                  },
                  {
                    key: 'exam',
                    label: 'Examination',
                    render: (r) => r.snapshot?.examination?.name || r.examId,
                  },
                  {
                    key: 'issuedAt',
                    label: 'Issued',
                    render: (r) => (r.issuedAt ? new Date(r.issuedAt).toLocaleDateString() : '—'),
                  },
                  {
                    key: 'status',
                    label: 'Record status',
                    render: (r) => <Badge status={r.status} />,
                  },
                  {
                    key: 'download',
                    label: 'PDF',
                    render: (r) => (
                      <DownloadButton onClick={() => academicApi.downloadReport(id(r))} />
                    ),
                  },
                  {
                    key: 'actions',
                    label: 'Admin actions',
                    render: (r) =>
                      user?.role === 'SCHOOL_ADMIN' &&
                      r.status === 'ISSUED' && (
                        <Button
                          size="small"
                          variant="appSecondary"
                          onClick={async () => {
                            const snapshot = r.snapshot;
                            const body = {
                              examId: snapshot.examination.id,
                              classId: snapshot.class.id,
                              studentId: snapshot.student.id,
                            };
                            const report = await action.run(
                              () => academicApi.draftReport(body),
                              'Current result draft loaded.',
                            );
                            if (report) setDraft({ report: report.report, supersedeId: id(r) });
                          }}
                        >
                          Amend / supersede
                        </Button>
                      ),
                  },
                ]}
              />
            ) : (
              <NoRecords title="No issued report cards" />
            )
          }
        </Load>
      </section>
    </SchoolPage>
  );
}
function ReportPreview({ value, onClose, onChoose, onIssued, canIssue }) {
  const report = value.report || value;
  const exam = report.examination || report;
  const student = report.student;
  const [reason, setReason] = useState('');
  const action = useAction();
  const body = {
    examId: id(exam),
    classId: id(report.class?.id || report.classId),
    studentId: id(student),
  };
  return (
    <section className={styles.card}>
      <header>
        <h2>Draft preview · not issued</h2>
        <Button variant="appSecondary" onClick={onClose}>
          Close preview
        </Button>
      </header>
      <p>
        {student?.name || 'Student'} · {exam.name || 'Examination'} ·{' '}
        {report.complete ? 'Complete' : 'Incomplete'} · {report.totals?.percentage ?? '—'}%
      </p>
      {report.subjects && (
        <DataTable
          rows={report.subjects}
          getKey={(row) => row.subjectId}
          columns={[
            { key: 'subjectName', label: 'Subject' },
            {
              key: 'score',
              label: 'Score',
              render: (row) => (row.score === null ? 'Missing' : row.score),
            },
            { key: 'maximum', label: 'Maximum', render: (row) => row.maxMarks },
            {
              key: 'percentage',
              label: 'Percentage',
              render: (row) => (row.percentage == null ? '—' : `${row.percentage}%`),
            },
            { key: 'grade', label: 'Grade', render: (row) => row.grade || '—' },
            { key: 'result', label: 'Outcome', render: (row) => row.passStatus || row.status },
          ]}
        />
      )}
      {report.attendance && (
        <p>
          Attendance:{' '}
          {report.attendance.rate == null ? 'Not available' : `${report.attendance.rate}%`} (
          {report.attendance.present}/{report.attendance.marked} marked)
        </p>
      )}
      {report.remark && (
        <section>
          <h3>Approved remark</h3>
          <p>{report.remark.text}</p>
        </section>
      )}
      {!!value.drafts?.length && (
        <div className={styles.actions} aria-label="Class report drafts">
          {value.drafts.map((item, index) => (
            <Button
              key={item.student.id}
              variant={item.student.id === student?.id ? 'appPrimary' : 'appSecondary'}
              onClick={() => onChoose({ ...value, report: item })}
            >
              {item.student.name || `Student ${index + 1}`}
            </Button>
          ))}
        </div>
      )}
      <DownloadButton onClick={() => academicApi.downloadDraft(body)} />
      {canIssue && !value.supersedeId && report.complete && exam.status === 'FINALIZED' && (
        <Button
          disabled={action.busy}
          onClick={() =>
            action
              .run(() => academicApi.issueReport(body), 'Official report card issued.')
              .then((x) => x && onIssued())
          }
        >
          Issue official card
        </Button>
      )}
      {value.supersedeId && canIssue && (
        <>
          <label>
            Amendment reason
            <TextInput value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
          </label>
          <Button
            disabled={!reason.trim() || action.busy}
            onClick={() =>
              action
                .run(
                  () => academicApi.supersedeReport(value.supersedeId, { ...body, reason }),
                  'Prior official card superseded.',
                )
                .then((x) => x && onIssued())
            }
          >
            Supersede issued card
          </Button>
        </>
      )}
      {action.error && <Alert tone="danger">{action.error}</Alert>}
      {action.notice && <Alert>{action.notice}</Alert>}
    </section>
  );
}

export function AnalyticsPage() {
  const refs = useSchoolReferences();
  const studentsLoad = useCallback((signal) => allSchoolRecords('students', signal), []);
  const students = useSchoolLoad(studentsLoad);
  const [filters, setFilters] = useState({
    sessionId: '',
    classId: '',
    subjectId: '',
    fromDate: '',
    toDate: '',
  });
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [studentId, setStudentId] = useState('');
  const [studentData, setStudentData] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
    if (!body.sessionId || !body.classId) {
      setError('Select an academic session and class.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      setData(await academicApi.analytics(body));
    } catch (x) {
      setError(x.message);
      setData(null);
    } finally {
      setLoading(false);
    }
  };
  const loadStudent = async () => {
    if (!studentId || !filters.sessionId || !filters.classId) return;
    setLoading(true);
    setError('');
    try {
      setStudentData(
        await academicApi.studentAnalytics(
          studentId,
          Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
        ),
      );
    } catch (failure) {
      setError(failure.message);
      setStudentData(null);
    } finally {
      setLoading(false);
    }
  };
  return (
    <SchoolPage
      title="Academic analytics"
      description="Attendance and examination summaries from authorized school records."
    >
      <section className={styles.card}>
        <form className={styles.filters} onSubmit={submit}>
          <label>
            Session
            <SelectField
              value={filters.sessionId}
              onChange={(e) => setFilters((current) => ({ ...current, sessionId: e.target.value }))}
            >
              <option value="">Choose session</option>
              {refs.data?.sessions.map((r) => (
                <option key={id(r)} value={id(r)}>
                  {r.name}
                </option>
              ))}
            </SelectField>
          </label>
          <label>
            Class
            <SelectField
              value={filters.classId}
              onChange={(e) => setFilters((current) => ({ ...current, classId: e.target.value }))}
            >
              <option value="">Choose class</option>
              {refs.data?.classes
                .filter((c) => !filters.sessionId || id(c.sessionId) === filters.sessionId)
                .map((r) => (
                  <option key={id(r)} value={id(r)}>
                    {r.grade} {r.section}
                  </option>
                ))}
            </SelectField>
          </label>
          <label>
            Subject (optional)
            <SelectField
              value={filters.subjectId}
              onChange={(e) => setFilters((current) => ({ ...current, subjectId: e.target.value }))}
            >
              <option value="">All subjects</option>
              {refs.data?.subjects.map((r) => (
                <option key={id(r)} value={id(r)}>
                  {r.name}
                </option>
              ))}
            </SelectField>
          </label>
          <label>
            From
            <TextInput
              type="date"
              value={filters.fromDate}
              onChange={(e) => setFilters((current) => ({ ...current, fromDate: e.target.value }))}
            />
          </label>
          <label>
            To
            <TextInput
              type="date"
              value={filters.toDate || today()}
              onChange={(e) => setFilters((current) => ({ ...current, toDate: e.target.value }))}
            />
          </label>
          <Button type="submit" disabled={loading}>
            Load analytics
          </Button>
        </form>
        {error && <Alert tone="danger">{error}</Alert>}
        {loading && <Spinner />}
        {data && (
          <>
            <Stats
              items={[
                [
                  'Attendance rate',
                  data.attendance?.rate == null ? 'N/A' : `${data.attendance.rate}%`,
                ],
                ['Present', data.attendance?.present ?? '—'],
                ['Marked days', data.attendance?.marked ?? '—'],
                ['Examinations', data.examinations?.length ?? 0],
              ]}
            />
            <h2>Attendance trend</h2>
            {data.attendance?.trend?.length ? (
              <>
                <div
                  role="img"
                  aria-label="Attendance percentage over time"
                  style={{ width: '100%', height: 260 }}
                >
                  <ResponsiveContainer>
                    <LineChart data={data.attendance.trend}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis domain={[0, 100]} unit="%" />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="rate"
                        stroke="var(--color-primary)"
                        connectNulls={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <DataTable
                  rows={data.attendance.trend}
                  getKey={(r) => r.date}
                  columns={[
                    { key: 'date', label: 'Date' },
                    { key: 'present', label: 'Present' },
                    { key: 'marked', label: 'Marked' },
                    {
                      key: 'rate',
                      label: 'Rate',
                      render: (r) => (r.rate == null ? 'N/A' : `${r.rate}%`),
                    },
                  ]}
                />
              </>
            ) : (
              <NoRecords title="No attendance trend data for this period" />
            )}
            <h2>Subject performance</h2>
            {data.subjects?.some((row) => row.averagePercentage != null) && (
              <div
                role="img"
                aria-label="Average marks by subject"
                style={{ width: '100%', height: 260 }}
              >
                <ResponsiveContainer>
                  <BarChart data={data.subjects.filter((row) => row.averagePercentage != null)}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="subjectName" />
                    <YAxis domain={[0, 100]} unit="%" />
                    <Tooltip />
                    <Bar dataKey="averagePercentage" fill="var(--color-primary)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
            <DataTable
              rows={data.subjects || []}
              getKey={(r) => r.subjectId}
              columns={[
                { key: 'subjectName', label: 'Subject' },
                { key: 'markEntries', label: 'Submitted marks' },
                {
                  key: 'averagePercentage',
                  label: 'Average',
                  render: (r) => (r.averagePercentage == null ? 'N/A' : `${r.averagePercentage}%`),
                },
              ]}
            />
            <h2>Examination comparison</h2>
            {data.examinations?.some((row) => row.percentage != null) && (
              <div
                role="img"
                aria-label="Examination performance comparison"
                style={{ width: '100%', height: 260 }}
              >
                <ResponsiveContainer>
                  <BarChart data={data.examinations.filter((row) => row.percentage != null)}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="examination" />
                    <YAxis domain={[0, 100]} unit="%" />
                    <Tooltip />
                    <Bar dataKey="percentage" fill="var(--color-primary)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
            <DataTable
              rows={data.examinations || []}
              getKey={(r) => r.examId}
              columns={[
                { key: 'examination', label: 'Examination' },
                { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
                {
                  key: 'percentage',
                  label: 'Average',
                  render: (r) => (r.percentage == null ? 'N/A' : `${r.percentage}%`),
                },
                {
                  key: 'provisional',
                  label: 'Result',
                  render: (r) => (r.provisional ? 'Provisional' : 'Finalized'),
                },
              ]}
            />
            <h2>Student performance change</h2>
            <div className={styles.filters}>
              <label>
                Student
                <SelectField
                  value={studentId}
                  onChange={(event) => setStudentId(event.target.value)}
                >
                  <option value="">Choose student</option>
                  {students.data?.map((row) => (
                    <option key={id(row)} value={id(row)}>
                      {row.name} · {row.admissionId}
                    </option>
                  ))}
                </SelectField>
              </label>
              <Button disabled={!studentId || loading} onClick={loadStudent}>
                Load student trend
              </Button>
            </div>
            {studentData && (
              <>
                <Stats
                  items={[
                    [
                      'Change from previous comparable examination',
                      studentData.indicators?.performanceChange == null
                        ? 'N/A'
                        : `${studentData.indicators.performanceChange} points`,
                    ],
                    ['Comparable results', studentData.indicators?.evidenceCount ?? '—'],
                  ]}
                />
                {studentData.attendance && (
                  <p>
                    Attendance:{' '}
                    {studentData.attendance.rate == null
                      ? 'N/A'
                      : `${studentData.attendance.rate}%`}
                  </p>
                )}
                <DataTable
                  rows={studentData.examinations || []}
                  getKey={(row) => row.examId}
                  columns={[
                    { key: 'examination', label: 'Examination' },
                    {
                      key: 'status',
                      label: 'Status',
                      render: (row) => <Badge status={row.status} />,
                    },
                    {
                      key: 'percentage',
                      label: 'Result',
                      render: (row) => (row.percentage == null ? 'N/A' : `${row.percentage}%`),
                    },
                    {
                      key: 'complete',
                      label: 'Evidence',
                      render: (row) => (row.complete ? 'Complete' : 'Incomplete'),
                    },
                  ]}
                />
              </>
            )}
          </>
        )}
      </section>
    </SchoolPage>
  );
}

export function InsightsPage() {
  const refs = useSchoolReferences();
  const action = useAction();
  const load = useCallback((signal) => academicApi.insights({ page: 1, limit: 50 }, signal), []);
  const state = useSchoolLoad(load);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const studentsLoad = useCallback((signal) => allSchoolRecords('students', signal), []);
  const students = useSchoolLoad(studentsLoad);
  const generate = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries([...new FormData(e.currentTarget)].filter(([, v]) => v));
    const result = await action.run(
      () => academicApi.generateInsights(body),
      'Insight generation request completed.',
    );
    if (result) {
      setSelected(result);
      state.reload();
    }
  };
  return (
    <SchoolPage
      title="AI academic insights"
      description="Deterministic indicators with optional AI explanations for staff review."
    >
      <form className={styles.form} onSubmit={generate}>
        <SelectReference
          label="Session"
          name="sessionId"
          rows={refs.data?.sessions || []}
          title={(r) => r.name}
        />
        <SelectReference
          label="Class"
          name="classId"
          rows={refs.data?.classes || []}
          title={(r) => `${r.grade} ${r.section || ''}`}
        />
        <SelectReference
          label="Student"
          name="studentId"
          rows={students.data || []}
          title={(r) => `${r.name} · ${r.admissionId}`}
        />
        <Button type="submit" disabled={action.busy}>
          Generate insights
        </Button>
      </form>
      {action.error && <Alert tone="danger">{action.error}</Alert>}
      {action.notice && <Alert>{action.notice}</Alert>}
      {selected && (
        <>
          <Alert>
            {selected.status === 'RULES_ONLY_AI_DISABLED'
              ? 'AI explanations are disabled. Deterministic indicators are shown where supported.'
              : selected.status === 'INSUFFICIENT_EVIDENCE'
                ? 'There is not enough comparable evidence to generate an insight.'
                : selected.status === 'GENERATED'
                  ? 'AI-assisted suggestions are drafts for staff review.'
                  : `Generation status: ${selected.status}`}
          </Alert>
          {selected.items?.length > 0 && (
            <section className={styles.card}>
              <h2>Generated indicators and advisory drafts</h2>
              <DataTable
                rows={selected.items}
                getKey={(row) => id(row)}
                columns={[
                  { key: 'kind', label: 'Type', render: (row) => row.kind.replaceAll('_', ' ') },
                  { key: 'source', label: 'Source', render: (row) => row.source },
                  {
                    key: 'draftText',
                    label: 'Advisory text',
                    render: (row) => row.draftText || 'Deterministic indicator',
                  },
                  {
                    key: 'status',
                    label: 'Review',
                    render: (row) => <Badge status={row.status} />,
                  },
                ]}
              />
            </section>
          )}
        </>
      )}
      {detail && (
        <section className={styles.card}>
          <header>
            <h2>Insight detail</h2>
            <Button variant="appSecondary" onClick={() => setDetail(null)}>
              Close detail
            </Button>
          </header>
          <p>
            {detail.kind.replaceAll('_', ' ')} · {detail.status} · {detail.source}
          </p>
          <p>
            {detail.draftText ||
              detail.reviewedText ||
              'No generated explanation. Review the deterministic indicators below.'}
          </p>
          <pre>{JSON.stringify(detail.indicators, null, 2)}</pre>
        </section>
      )}
      <section className={styles.card}>
        <h2>Student insights and remarks</h2>
        <Load state={state}>
          {(data) =>
            data.items.length ? (
              <DataTable
                rows={data.items}
                getKey={id}
                columns={[
                  { key: 'kind', label: 'Type', render: (r) => r.kind.replaceAll('_', ' ') },
                  {
                    key: 'studentId',
                    label: 'Student',
                    render: (r) => r.studentId,
                  },
                  { key: 'status', label: 'Review', render: (r) => <Badge status={r.status} /> },
                  {
                    key: 'text',
                    label: 'Explanation / approved remark',
                    render: (r) => r.reviewedText || r.draftText || 'Indicator only',
                  },
                  {
                    key: 'actions',
                    label: 'Actions',
                    render: (r) => (
                      <div className={styles.actions}>
                        <Button
                          size="small"
                          variant="appSecondary"
                          onClick={async () => {
                            const result = await action.run(
                              () => academicApi.insight(id(r)),
                              'Insight details loaded.',
                            );
                            if (result) setDetail(result.insight);
                          }}
                        >
                          Details
                        </Button>
                        {r.status === 'DRAFT' && (
                          <>
                            <form
                              onSubmit={async (e) => {
                                e.preventDefault();
                                const text = new FormData(e.currentTarget).get('reviewText');
                                const result = await action.run(
                                  () =>
                                    academicApi.reviewInsight(id(r), { action: 'APPROVE', text }),
                                  'Insight approved with staff-reviewed wording.',
                                );
                                if (result) state.reload();
                              }}
                            >
                              <TextInput
                                name="reviewText"
                                aria-label="Staff reviewed insight wording"
                                required
                                maxLength={500}
                                placeholder="Enter reviewed wording"
                              />
                              <Button type="submit" size="small">
                                Approve
                              </Button>
                            </form>
                            <Button
                              size="small"
                              variant="appSecondary"
                              onClick={() =>
                                action
                                  .run(
                                    () => academicApi.reviewInsight(id(r), { action: 'DISCARD' }),
                                    'Insight discarded.',
                                  )
                                  .then((result) => result && state.reload())
                              }
                            >
                              Discard
                            </Button>
                          </>
                        )}
                      </div>
                    ),
                  },
                ]}
              />
            ) : (
              <NoRecords title="No insights or remarks yet" />
            )
          }
        </Load>
      </section>
      <section className={styles.card}>
        <h2>Manual personalized remark</h2>
        <form
          className={styles.form}
          onSubmit={async (e) => {
            e.preventDefault();
            const d = Object.fromEntries(new FormData(e.currentTarget));
            const result = await action.run(
              () => academicApi.manualRemark(d),
              'Remark saved as a draft.',
            );
            if (result) state.reload();
          }}
        >
          <SelectReference
            label="Session"
            name="sessionId"
            rows={refs.data?.sessions || []}
            title={(r) => r.name}
          />
          <SelectReference
            label="Class"
            name="classId"
            rows={refs.data?.classes || []}
            title={(r) => `${r.grade} ${r.section || ''}`}
          />
          <SelectReference
            label="Student"
            name="studentId"
            rows={students.data || []}
            title={(r) => `${r.name} · ${r.admissionId}`}
          />
          <label>
            Remark
            <TextInput name="text" required maxLength={500} />
          </label>
          <Button type="submit" disabled={action.busy}>
            Save remark draft
          </Button>
        </form>
      </section>
      <p>
        AI content remains advisory; staff review is required. Approved remarks can be selected by
        the report card policy. Existing issued snapshots do not change.
      </p>
    </SchoolPage>
  );
}

export function TeacherResultsPage() {
  const [examId, setExamId] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(
    (signal) => teacherApi.examinations({ page: 1, limit: 100 }, signal),
    [],
  );
  const state = useSchoolLoad(load);
  const show = async () => {
    setBusy(true);
    setError('');
    try {
      setData(await academicApi.results(examId));
    } catch (e) {
      setError(e.message);
      setData(null);
    } finally {
      setBusy(false);
    }
  };
  return (
    <SchoolPage
      title="My students’ results"
      description="View results within your active class or subject assignments."
    >
      <section className={styles.card}>
        <label>
          Examination
          <SelectField value={examId} onChange={(e) => setExamId(e.target.value)}>
            <option value="">Choose examination</option>
            {state.data?.items?.map((ex) => (
              <option key={id(ex)} value={id(ex)}>
                {ex.name} · {ex.status}
              </option>
            ))}
          </SelectField>
        </label>
        <Button disabled={!examId || busy} onClick={show}>
          Load results
        </Button>
        {error && <Alert tone="danger">{error}</Alert>}
        {busy && <Spinner />}
        {data && (
          <>
            {data.items.map((group) => (
              <div key={id(group.classId)}>
                <h2>
                  Authorized result scope {group.restricted ? '· assigned subjects only' : ''}
                </h2>
                {group.configurationIncomplete ? (
                  <Alert>Result configuration is incomplete.</Alert>
                ) : (
                  <DataTable
                    rows={group.results}
                    getKey={(r) => id(r.student)}
                    columns={[
                      {
                        key: 'student',
                        label: 'Student',
                        render: (r) => r.student?.name || 'Student',
                      },
                      {
                        key: 'subjects',
                        label: 'Subjects',
                        render: (r) =>
                          (r.subjects || [])
                            .map(
                              (s) =>
                                `${s.score === null ? 'Missing' : s.score}/${s.maxMarks}${s.absence ? ' absent' : ''}`,
                            )
                            .join(' · '),
                      },
                      {
                        key: 'total',
                        label: 'Total',
                        render: (r) =>
                          r.totals
                            ? `${r.totals.obtained}/${r.totals.maximum} · ${r.totals.percentage == null ? 'N/A' : `${r.totals.percentage}%`}`
                            : 'Incomplete',
                      },
                      { key: 'grade', label: 'Grade', render: (r) => r.grade || '—' },
                      {
                        key: 'status',
                        label: 'Status',
                        render: (r) => <Badge status={r.complete ? 'COMPLETE' : 'INCOMPLETE'} />,
                      },
                    ]}
                  />
                )}
              </div>
            ))}
          </>
        )}
      </section>
    </SchoolPage>
  );
}

export function TeacherReportCardsPage() {
  const [selection, setSelection] = useState({ classId: '', studentId: '' });
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const classesLoad = useCallback((signal) => teacherApi.classes({ limit: 100 }, signal), []);
  const examsLoad = useCallback((signal) => teacherApi.examinations({ limit: 100 }, signal), []);
  const studentsLoad = useCallback(
    (signal) =>
      selection.classId
        ? teacherApi.roster(selection.classId, { limit: 100 }, signal)
        : Promise.resolve({ items: [] }),
    [selection.classId],
  );
  const students = useSchoolLoad(studentsLoad);
  const exams = useSchoolLoad(examsLoad);
  const classes = useSchoolLoad(classesLoad);
  const load = useCallback((signal) => academicApi.reports({ page: 1, limit: 50 }, signal), []);
  const state = useSchoolLoad(load);
  const makeDraft = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    try {
      const response = await academicApi.draftReport({
        examId: new FormData(event.currentTarget).get('examId'),
        classId: selection.classId,
        studentId: selection.studentId,
      });
      setDraft(response.report);
    } catch (failure) {
      setError(failure.message);
    }
  };
  return (
    <SchoolPage
      title="Authorized report cards"
      description="Review available report card history and download permitted PDFs."
    >
      {error && <Alert tone="danger">{error}</Alert>}
      {notice && <Alert>{notice}</Alert>}
      <section className={styles.card}>
        <h2>Preview a permitted draft</h2>
        <form className={styles.form} onSubmit={makeDraft}>
          <label>
            Examination
            <SelectField name="examId" required>
              <option value="">Choose examination</option>
              {exams.data?.items?.map((ex) => (
                <option key={id(ex)} value={id(ex)}>
                  {ex.name} · {ex.status}
                </option>
              ))}
            </SelectField>
          </label>
          <label>
            Assigned class
            <SelectField
              value={selection.classId}
              required
              onChange={(e) => setSelection({ classId: e.target.value, studentId: '' })}
            >
              <option value="">Choose class</option>
              {classes.data?.items?.map((row) => (
                <option key={id(row.class)} value={id(row.class)}>
                  {row.class.grade} {row.class.section}
                </option>
              ))}
            </SelectField>
          </label>
          <label>
            Authorized student
            <SelectField
              value={selection.studentId}
              required
              onChange={(e) => setSelection({ ...selection, studentId: e.target.value })}
            >
              <option value="">Choose student</option>
              {students.data?.items?.map((row) => (
                <option key={id(row.student)} value={id(row.student)}>
                  {row.student.name} · {row.student.admissionId}
                </option>
              ))}
            </SelectField>
          </label>
          <Button type="submit">Preview draft</Button>
        </form>
      </section>
      {draft && <ReportPreview value={draft} onClose={() => setDraft(null)} canIssue={false} />}
      <section className={styles.card}>
        <Load state={state}>
          {(data) =>
            data.items.length ? (
              <DataTable
                rows={data.items}
                getKey={id}
                columns={[
                  {
                    key: 'student',
                    label: 'Student',
                    render: (r) => r.snapshot?.student?.name || 'Authorized student',
                  },
                  {
                    key: 'examination',
                    label: 'Examination',
                    render: (r) => r.snapshot?.examination?.name || 'Examination',
                  },
                  {
                    key: 'issued',
                    label: 'Issued',
                    render: (r) => (r.issuedAt ? new Date(r.issuedAt).toLocaleDateString() : '—'),
                  },
                  { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
                  {
                    key: 'pdf',
                    label: 'Download',
                    render: (r) => (
                      <DownloadButton onClick={() => academicApi.downloadReport(id(r))} />
                    ),
                  },
                ]}
              />
            ) : (
              <NoRecords title="No authorized report cards" />
            )
          }
        </Load>
      </section>
    </SchoolPage>
  );
}

export function TeacherInsightsPage() {
  const classesLoad = useCallback((signal) => teacherApi.classes({ limit: 100 }, signal), []);
  const classes = useSchoolLoad(classesLoad);
  const [scope, setScope] = useState({ classId: '', studentId: '', subjectId: '' });
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [remark, setRemark] = useState('');
  const insightsLoad = useCallback(
    (signal) => academicApi.insights({ page: 1, limit: 50 }, signal),
    [],
  );
  const insightState = useSchoolLoad(insightsLoad);
  const studentsLoad = useCallback(
    (signal) =>
      scope.classId
        ? teacherApi.roster(scope.classId, { limit: 100 }, signal)
        : Promise.resolve({ items: [] }),
    [scope.classId],
  );
  const students = useSchoolLoad(studentsLoad);
  const assigned = classes.data?.items?.find((row) => id(row.class) === scope.classId);
  const subjects = assigned?.assignments?.filter((item) => item.kind === 'SUBJECT') || [];
  const generate = async (event) => {
    event.preventDefault();
    setError('');
    setData(null);
    try {
      setData(
        await academicApi.generateInsights({
          sessionId: id(assigned.class.sessionId),
          classId: scope.classId,
          studentId: scope.studentId,
          ...(scope.subjectId ? { subjectId: scope.subjectId } : {}),
        }),
      );
    } catch (failure) {
      setError(failure.message);
    }
  };
  const saveRemark = async (event) => {
    event.preventDefault();
    setError('');
    try {
      await academicApi.manualRemark({
        sessionId: id(assigned.class.sessionId),
        classId: scope.classId,
        studentId: scope.studentId,
        ...(scope.subjectId ? { subjectId: scope.subjectId } : {}),
        text: remark,
      });
      setRemark('');
      setData({ status: 'REMARK_DRAFT_SAVED', items: [] });
    } catch (failure) {
      setError(failure.message);
    }
  };
  return (
    <SchoolPage
      title="My academic insights"
      description="Review assignment-scoped indicators and prepare remarks for human review."
    >
      <section className={styles.card}>
        <form className={styles.form} onSubmit={generate}>
          <label>
            Assigned class
            <SelectField
              required
              value={scope.classId}
              onChange={(event) =>
                setScope({ classId: event.target.value, studentId: '', subjectId: '' })
              }
            >
              <option value="">Choose class</option>
              {classes.data?.items?.map((row) => (
                <option key={id(row.class)} value={id(row.class)}>
                  {row.class.grade} {row.class.section}
                </option>
              ))}
            </SelectField>
          </label>
          <label>
            Student
            <SelectField
              required
              value={scope.studentId}
              onChange={(event) => setScope({ ...scope, studentId: event.target.value })}
            >
              <option value="">Choose student</option>
              {students.data?.items?.map((row) => (
                <option key={id(row.student)} value={id(row.student)}>
                  {row.student.name} · {row.student.admissionId}
                </option>
              ))}
            </SelectField>
          </label>
          {subjects.length > 0 && (
            <label>
              Subject (select for subject-teacher insights)
              <SelectField
                value={scope.subjectId}
                onChange={(event) => setScope({ ...scope, subjectId: event.target.value })}
              >
                <option value="">Class teacher scope</option>
                {subjects.map((item) => (
                  <option key={id(item.subjectId)} value={id(item.subjectId)}>
                    {item.subject?.name || 'Assigned subject'}
                  </option>
                ))}
              </SelectField>
            </label>
          )}
          <Button type="submit" disabled={!assigned || !scope.studentId}>
            Generate indicators
          </Button>
        </form>
        {error && <Alert tone="danger">{error}</Alert>}
        {data && (
          <>
            <Alert>
              {data.status === 'INSUFFICIENT_EVIDENCE'
                ? 'Insufficient evidence for a supported insight.'
                : data.status === 'RULES_ONLY_AI_DISABLED'
                  ? 'AI explanation is disabled; deterministic indicators are available when rules match.'
                  : data.status === 'GENERATED'
                    ? 'Generated suggestions are advisory drafts and need staff review.'
                    : data.status}
            </Alert>
            {data.items?.length > 0 && (
              <DataTable
                rows={data.items}
                getKey={id}
                columns={[
                  { key: 'kind', label: 'Type', render: (row) => row.kind.replaceAll('_', ' ') },
                  { key: 'source', label: 'Source' },
                  {
                    key: 'draftText',
                    label: 'Draft explanation',
                    render: (row) => row.draftText || 'Deterministic indicator',
                  },
                  {
                    key: 'indicators',
                    label: 'Evidence',
                    render: (row) => JSON.stringify(row.indicators),
                  },
                ]}
              />
            )}
          </>
        )}
      </section>
      <section className={styles.card}>
        <h2>Review assigned insights and remarks</h2>
        {insightState.error ? (
          <ErrorState title={insightState.error.message} onRetry={insightState.reload} />
        ) : !insightState.data ? (
          <Spinner />
        ) : insightState.data.items.length ? (
          <DataTable
            rows={insightState.data.items}
            getKey={id}
            columns={[
              { key: 'kind', label: 'Type', render: (row) => row.kind.replaceAll('_', ' ') },
              { key: 'source', label: 'Source' },
              { key: 'status', label: 'Review', render: (row) => <Badge status={row.status} /> },
              {
                key: 'draftText',
                label: 'Draft',
                render: (row) => row.draftText || 'Deterministic indicator',
              },
              {
                key: 'review',
                label: 'Review action',
                render: (row) =>
                  row.status === 'DRAFT' && (
                    <div className={styles.actions}>
                      <form
                        onSubmit={async (event) => {
                          event.preventDefault();
                          const text = new FormData(event.currentTarget).get('reviewText');
                          try {
                            await academicApi.reviewInsight(id(row), { action: 'APPROVE', text });
                            insightState.reload();
                          } catch (failure) {
                            setError(failure.message);
                          }
                        }}
                      >
                        <TextInput
                          name="reviewText"
                          aria-label="Teacher reviewed wording"
                          required
                          maxLength={500}
                          placeholder="Reviewed wording"
                        />
                        <Button type="submit" size="small">
                          Approve
                        </Button>
                      </form>
                      <Button
                        size="small"
                        variant="appSecondary"
                        onClick={async () => {
                          try {
                            await academicApi.reviewInsight(id(row), { action: 'DISCARD' });
                            insightState.reload();
                          } catch (failure) {
                            setError(failure.message);
                          }
                        }}
                      >
                        Discard
                      </Button>
                    </div>
                  ),
              },
            ]}
          />
        ) : (
          <NoRecords title="No assigned insights or remarks" />
        )}
      </section>
      <section className={styles.card}>
        <h2>Personalized remark draft</h2>
        <form className={styles.form} onSubmit={saveRemark}>
          <label>
            Remark
            <TextInput
              value={remark}
              onChange={(event) => setRemark(event.target.value)}
              maxLength={500}
              required
            />
          </label>
          <Button type="submit" disabled={!assigned || !scope.studentId}>
            Save remark draft
          </Button>
        </form>
        <p>
          Approved remark workflow follows the backend assignment and review rules. Issued report
          card snapshots stay unchanged.
        </p>
      </section>
    </SchoolPage>
  );
}

export function TeacherAnalyticsPage() {
  const load = useCallback((signal) => teacherApi.classes({ limit: 100 }, signal), []);
  const classes = useSchoolLoad(load);
  const [selected, setSelected] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [studentId, setStudentId] = useState('');
  const [studentData, setStudentData] = useState(null);
  const parts = selected.split('|');
  const selectedClassId = parts[1];
  const rosterLoad = useCallback(
    (signal) =>
      selectedClassId
        ? teacherApi.roster(selectedClassId, { limit: 100 }, signal)
        : Promise.resolve({ items: [] }),
    [selectedClassId],
  );
  const roster = useSchoolLoad(rosterLoad);
  const show = async () => {
    setError('');
    setData(null);
    try {
      setData(
        await academicApi.analytics({
          sessionId: parts[0],
          classId: parts[1],
          ...(parts[2] ? { subjectId: parts[2] } : {}),
        }),
      );
    } catch (e) {
      setError(e.message);
    }
  };
  const showStudent = async () => {
    setError('');
    try {
      setStudentData(
        await academicApi.studentAnalytics(studentId, {
          sessionId: parts[0],
          classId: parts[1],
          ...(parts[2] ? { subjectId: parts[2] } : {}),
        }),
      );
    } catch (failure) {
      setError(failure.message);
      setStudentData(null);
    }
  };
  return (
    <SchoolPage
      title="Class insights"
      description="Academic analytics are restricted by your teaching assignments."
    >
      <section className={styles.card}>
        <label>
          Assigned class
          <SelectField
            value={selected}
            onChange={(e) => {
              setSelected(e.target.value);
              setStudentId('');
              setStudentData(null);
              setData(null);
            }}
          >
            <option value="">Choose class</option>
            {classes.data?.items?.flatMap((row) => [
              ...(row.assignments?.some((assignment) => assignment.kind === 'CLASS')
                ? [
                    <option
                      key={`${id(row.class)}-class`}
                      value={`${id(row.class.sessionId)}|${id(row.class)}|`}
                    >
                      {row.class.grade} {row.class.section} · class-teacher scope
                    </option>,
                  ]
                : []),
              ...(row.assignments || [])
                .filter((assignment) => assignment.kind === 'SUBJECT')
                .map((assignment) => (
                  <option
                    key={`${id(row.class)}-${id(assignment.subjectId)}`}
                    value={`${id(row.class.sessionId)}|${id(row.class)}|${id(assignment.subjectId)}`}
                  >
                    {row.class.grade} {row.class.section} · {assignment.subject?.name || 'Subject'}
                  </option>
                )),
            ])}
          </SelectField>
        </label>
        <Button disabled={!selected} onClick={show}>
          Load class analytics
        </Button>
        {error && <Alert tone="danger">{error}</Alert>}
        {data && (
          <>
            <Stats
              items={[
                [
                  'Attendance',
                  data.attendance?.rate == null ? 'Not available' : `${data.attendance.rate}%`,
                ],
                ['Submitted exams', data.examinations?.length ?? 0],
              ]}
            />
            <p>
              Attendance figures appear only when your class-teacher assignment grants that access.
              Subject-only teachers do not receive attendance aggregates.
            </p>
            <DataTable
              rows={data.examinations || []}
              getKey={(r) => r.examId}
              columns={[
                { key: 'examination', label: 'Examination' },
                { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
                {
                  key: 'percentage',
                  label: 'Average',
                  render: (r) => (r.percentage == null ? 'N/A' : `${r.percentage}%`),
                },
              ]}
            />
          </>
        )}
        {data && (
          <section>
            <h2>Student performance change</h2>
            <div className={styles.filters}>
              <label>
                Assigned student
                <SelectField
                  value={studentId}
                  onChange={(event) => setStudentId(event.target.value)}
                >
                  <option value="">Choose student</option>
                  {roster.data?.items?.map((row) => (
                    <option key={id(row.student)} value={id(row.student)}>
                      {row.student.name} · {row.student.admissionId}
                    </option>
                  ))}
                </SelectField>
              </label>
              <Button disabled={!studentId} onClick={showStudent}>
                Load student trend
              </Button>
            </div>
            {studentData && (
              <>
                <Stats
                  items={[
                    [
                      'Change from previous comparable examination',
                      studentData.indicators?.performanceChange == null
                        ? 'N/A'
                        : `${studentData.indicators.performanceChange} points`,
                    ],
                    ['Comparable results', studentData.indicators?.evidenceCount ?? '—'],
                  ]}
                />
                {studentData.attendance && (
                  <p>
                    Attendance:{' '}
                    {studentData.attendance.rate == null
                      ? 'N/A'
                      : `${studentData.attendance.rate}%`}
                  </p>
                )}
                <DataTable
                  rows={studentData.examinations || []}
                  getKey={(row) => row.examId}
                  columns={[
                    { key: 'examination', label: 'Examination' },
                    {
                      key: 'status',
                      label: 'Status',
                      render: (row) => <Badge status={row.status} />,
                    },
                    {
                      key: 'percentage',
                      label: 'Result',
                      render: (row) => (row.percentage == null ? 'N/A' : `${row.percentage}%`),
                    },
                    {
                      key: 'complete',
                      label: 'Evidence',
                      render: (row) => (row.complete ? 'Complete' : 'Incomplete'),
                    },
                  ]}
                />
              </>
            )}
          </section>
        )}
      </section>
    </SchoolPage>
  );
}
