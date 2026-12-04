import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, ErrorState, Skeleton, StatusBadge } from '../../components/ui/Feedback.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { apiRequest } from '../../services/apiClient.js';
import styles from './dashboard.module.css';

const chart = [
  { day: 'Mon 23', value: 92 },
  { day: 'Tue 24', value: 96 },
  { day: 'Wed 25', value: 89 },
  { day: 'Thu 26', value: 95 },
  { day: 'Fri 27', value: 94 },
];
const exams = [
  { day: '08', subject: 'Mathematics', detail: 'Class 10 · 10:00 AM' },
  { day: '10', subject: 'English', detail: 'Class 8 · 10:00 AM' },
  { day: '12', subject: 'Science', detail: 'Class 9 · 10:00 AM' },
];
function activityText(item) {
  return (
    {
      ATTENDANCE_SUBMITTED: 'Attendance submitted',
      MARK_UPDATED: 'Mathematics marks updated',
      STUDENT_CREATED: 'New student registered',
    }[item.action] || 'Academic workspace updated'
  );
}
function percent(attendance) {
  return attendance?.attendanceRate === null || attendance?.attendanceRate === undefined
    ? '—'
    : `${Math.round(attendance.attendanceRate)}%`;
}

function StatCard({ label, value, detail }) {
  return (
    <article className={styles.statCard}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}
function AttendanceChart() {
  return (
    <article className={styles.chartCard}>
      <header>
        <div>
          <h2>Attendance overview</h2>
          <p>23–27 Nov 2026 · School-wide attendance</p>
        </div>
        <span>Last week</span>
      </header>
      <div
        className={styles.chart}
        role="img"
        aria-label="Illustrative attendance rates: Monday 92%, Tuesday 96%, Wednesday 89%, Thursday 95%, Friday 94%."
      >
        <div className={styles.axis}>
          {[100, 75, 50, 25, 0].map((value) => (
            <span key={value}>{value}%</span>
          ))}
        </div>
        <div className={styles.bars}>
          {chart.map((item, index) => (
            <div key={item.day}>
              <b>{item.value}%</b>
              <i
                className={index === 4 ? styles.currentBar : ''}
                style={{ height: `${item.value}%` }}
              />
              <span>{item.day}</span>
            </div>
          ))}
        </div>
      </div>
      <p className={styles.legend}>
        <i /> Daily attendance rate
      </p>
      <details className={styles.chartData}>
        <summary>View chart data</summary>
        <ul>
          {chart.map((item) => (
            <li key={item.day}>
              {item.day}: {item.value}%
            </li>
          ))}
        </ul>
      </details>
    </article>
  );
}

export function SchoolAdminDashboard() {
  const [state, setState] = useState({ status: 'loading', data: null, error: null });
  const load = useCallback(async () => {
    setState({ status: 'loading', data: null, error: null });
    try {
      setState({ status: 'ready', data: await apiRequest('/admin/overview'), error: null });
    } catch (error) {
      setState({ status: 'error', data: null, error });
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  if (state.status === 'error')
    return (
      <main className={styles.dashboard}>
        <ErrorState title={state.error.message} onRetry={load} />
      </main>
    );
  const overview = state.data;
  const activity = overview?.recentActivity || [];
  return (
    <main className={styles.dashboard}>
      <header className={styles.dashboardHeader}>
        <div>
          <h1>School overview</h1>
          <p>Here’s what’s happening at your school today.</p>
        </div>
        <div>
          <span className={styles.dateBadge}>Wed, 2 Dec 2026</span>
          <Button>+ Quick action</Button>
        </div>
      </header>
      {state.status === 'loading' ? (
        <div className={styles.loadingGrid}>
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className={styles.statSkeleton} />
          ))}
        </div>
      ) : (
        <>
          <div className={styles.metricGrid}>
            <StatCard
              label="Total students"
              value={overview.students.total}
              detail={`Across ${overview.classes.ACTIVE} active classes`}
            />
            <StatCard
              label="Total teachers"
              value={overview.teachers.total}
              detail="Active teaching staff"
            />
            <StatCard
              label="Attendance today"
              value={percent(overview.attendance)}
              detail={
                overview.attendance.marked
                  ? `${overview.attendance.present} of ${overview.attendance.marked} students present`
                  : 'No attendance has been marked'
              }
            />
            <StatCard label="Upcoming exams" value="—" detail="Available with examination data" />
          </div>
          <section className={styles.twoColumn}>
            <AttendanceChart />
            <article className={styles.insights}>
              <header>
                <h2>Academic insights</h2>
                <StatusBadge tone="primary">AI-assisted</StatusBadge>
              </header>
              <p>Review signals before taking action.</p>
              <Alert>
                Live insight thresholds and current evidence load with the analytics module. This
                foundation does not fabricate AI signals.
              </Alert>
              <Link to="/admin/analytics">Review all insights →</Link>
            </article>
          </section>
          <section className={styles.twoColumn}>
            <article className={styles.activity}>
              <header>
                <h2>Recent activity</h2>
                <Link to="/admin/analytics">View all</Link>
              </header>
              {activity.length ? (
                activity.slice(0, 4).map((item, index) => (
                  <div className={styles.activityRow} key={`${item.action}-${index}`}>
                    <i aria-hidden="true" />
                    <div>
                      <strong>{activityText(item)}</strong>
                      <span>{item.entityType.replaceAll('_', ' ').toLowerCase()}</span>
                    </div>
                    <time dateTime={item.occurredAt}>{index === 0 ? 'Today' : 'Earlier'}</time>
                  </div>
                ))
              ) : (
                <p className={styles.muted}>No recent activity yet.</p>
              )}
            </article>
            <article className={styles.exams}>
              <h2>Upcoming exams</h2>
              <p className={styles.muted}>
                Connect the examinations module to see authorized upcoming assessments.
              </p>
              {exams.map((exam) => (
                <div className={styles.examRow} key={exam.day}>
                  <time>
                    <b>{exam.day}</b>
                    <span>DEC</span>
                  </time>
                  <div>
                    <strong>{exam.subject}</strong>
                    <span>{exam.detail}</span>
                  </div>
                </div>
              ))}
              <Link to="/admin/examinations">View examination schedule →</Link>
            </article>
          </section>
          <p className={styles.dataNote}>
            Live school-scoped overview · Academic session{' '}
            {overview.activeSession?.name || 'not selected'}
          </p>
        </>
      )}
    </main>
  );
}

export function WorkspacePlaceholder() {
  return (
    <main className={styles.dashboard}>
      <section className={styles.placeholder}>
        <h1>This workspace is ready for its next feature slice.</h1>
        <p>
          The F1 shell, navigation, access boundary and shared design system are in place. It
          intentionally does not present sample records or a completed workflow before the
          corresponding API and UI phase.
        </p>
      </section>
    </main>
  );
}
