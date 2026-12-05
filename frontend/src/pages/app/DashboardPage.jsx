import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button.jsx';
import { schoolApi } from '../../services/schoolApi.js';
import { LoadState, Stats, useSchoolLoad } from '../school/SchoolUi.jsx';
import styles from './dashboard.module.css';
import ui from '../platform/platform.module.css';

export function SchoolAdminDashboard() {
  const loader = useCallback((signal) => schoolApi.detail('overview', signal), []);
  const state = useSchoolLoad(loader);
  return (
    <main className={styles.dashboard}>
      <header className={styles.dashboardHeader}>
        <div>
          <h1>School overview</h1>
          <p>Your school’s academic records and daily attendance.</p>
        </div>
        <div>
          <span className={styles.dateBadge}>
            {new Date().toLocaleDateString(undefined, { dateStyle: 'medium', timeZone: 'UTC' })} ·
            UTC
          </span>
          <Button as={Link} to="/admin/students">
            Register a student
          </Button>
        </div>
      </header>
      <LoadState state={state}>
        {(overview) => (
          <>
            <Stats
              items={[
                [
                  'Total students',
                  overview.students.total,
                  `${overview.students.ACTIVE} active · ${overview.students.INACTIVE} inactive`,
                ],
                [
                  'Total teachers',
                  overview.teachers.total,
                  `${overview.teachers.ACTIVE} active · ${overview.teachers.INVITED} invited · ${overview.teachers.DISABLED} disabled`,
                ],
                [
                  'Active classes',
                  overview.classes.ACTIVE,
                  'Sections are managed with their class',
                ],
                [
                  'Attendance today',
                  overview.attendance.attendanceRate === null
                    ? 'N/A'
                    : `${overview.attendance.attendanceRate}%`,
                  `${overview.attendance.marked} marked students`,
                ],
              ]}
            />
            <section className={styles.twoColumn}>
              <article className={styles.chartCard}>
                <header>
                  <div>
                    <h2>Attendance overview</h2>
                    <p>Today (UTC) · stored school-wide records</p>
                  </div>
                  <Link to="/admin/attendance">Open attendance →</Link>
                </header>
                <dl className={ui.details}>
                  {[
                    ['Present', overview.attendance.present],
                    ['Absent', overview.attendance.absent],
                    ['Marked', overview.attendance.marked],
                    ['Unmarked / missing', overview.attendance.missing],
                    ['Registers', overview.attendance.registers],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value ?? '—'}</dd>
                    </div>
                  ))}
                </dl>
                <p className={styles.muted}>
                  Unrecorded dates are not absences. Attendance history and date-range summaries are
                  available in Attendance.
                </p>
              </article>
              <article className={styles.insights}>
                <h2>Academic setup</h2>
                <p>Active session: {overview.activeSession?.name || 'No active session'}</p>
                <div className={ui.actions}>
                  {[
                    ['Academic sessions', 'sessions'],
                    ['Classes and sections', 'classes'],
                    ['Subjects', 'subjects'],
                    ['Teacher assignments', 'assignments'],
                  ].map(([label, path]) => (
                    <Button as={Link} variant="appSecondary" key={path} to={`/admin/${path}`}>
                      {label}
                    </Button>
                  ))}
                </div>
              </article>
            </section>
            <section className={styles.twoColumn}>
              <article className={styles.activity}>
                <header>
                  <h2>Recent administrative activity</h2>
                </header>
                {overview.recentActivity.length ? (
                  <ul className={ui.activity}>
                    {overview.recentActivity.map((item, index) => (
                      <li key={item._id || index}>
                        <span>{item.action.replaceAll('_', ' ').toLowerCase()}</span>
                        <time dateTime={item.occurredAt}>
                          {new Date(item.occurredAt).toLocaleString()}
                        </time>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={styles.muted}>No recent administrative activity.</p>
                )}
              </article>
              <article className={styles.exams}>
                <h2>Quick actions</h2>
                <div className={ui.actions}>
                  <Button as={Link} to="/admin/teachers">
                    Manage teachers
                  </Button>
                  <Button as={Link} to="/admin/students" variant="appSecondary">
                    Manage students
                  </Button>
                </div>
                <h2>Upcoming academic modules</h2>
                <p className={styles.muted}>
                  Examinations, detailed results, report cards, advanced analytics and AI workflows
                  are scheduled for F5. No sample results or insights are shown.
                </p>
              </article>
            </section>
          </>
        )}
      </LoadState>
    </main>
  );
}
export function WorkspacePlaceholder() {
  return (
    <main className={styles.dashboard}>
      <section className={styles.placeholder}>
        <h1>This workspace is ready for its next feature slice.</h1>
        <p>This workflow is scheduled for its authorized frontend phase.</p>
      </section>
    </main>
  );
}
