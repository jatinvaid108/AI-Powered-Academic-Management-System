import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button.jsx';
import { PublicLayout } from '../../layouts/PublicLayout.jsx';
import styles from './publicPages.module.css';

const benefits = [
  ['For teachers', 'Record attendance and marks for your assigned classes and subjects.'],
  ['For leaders', 'See what needs attention and make decisions with confidence.'],
  ['For administrators', 'Keep school records, staff access and academic setup organized.'],
];
const faqs = [
  [
    'What can staff manage?',
    'Authorized staff can manage academic setup, student records, attendance, examinations and report cards. Access depends on role and teaching assignments.',
  ],
  [
    'Who is Classwise built for?',
    'Classwise focuses on small and rural educational institutions. Request a demo to discuss your school’s workflow.',
  ],
  [
    'How is school access managed?',
    'Each staff account belongs to a school. The backend checks roles, school status and assignments before returning protected records.',
  ],
  [
    'How does our team get started?',
    'Request a demo to discuss your institution. School access is provisioned by authorized administrators; there is no public signup.',
  ],
];

function Eyebrow({ children, tone = 'sage' }) {
  return <span className={`${styles.eyebrow} ${styles[tone]}`}>{children}</span>;
}
function PreviewCard({ children, className = '' }) {
  return <section className={`${styles.preview} ${className}`}>{children}</section>;
}

export function LandingPage() {
  return (
    <PublicLayout>
      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <Eyebrow tone="sand">BUILT FOR BETTER SCHOOL DAYS</Eyebrow>
          <h1>Less admin. More time for every learner.</h1>
          <p>
            Classwise brings attendance, exams, report cards and insights into one calm, connected
            workspace for schools.
          </p>
          <div className={styles.publicCtas}>
            <Button as={Link} to="/request-demo" size="hero" variant="publicPrimary">
              See Classwise in action
            </Button>
            <Button as="a" href="#platform" size="hero" variant="publicSecondary">
              Explore features
            </Button>
          </div>
          <small>Staff-managed access · No public signup</small>
        </div>
        <PreviewCard className={styles.dailyPreview}>
          <h2>Today at a glance</h2>
          <small>Illustrative synthetic data</small>
          <div className={styles.previewStats}>
            <div className={styles.sagePanel}>
              <strong>92%</strong>
              <span>attendance today</span>
            </div>
            <div className={styles.bluePanel}>
              <strong>18</strong>
              <span>active teachers</span>
            </div>
          </div>
          <b>Grade 9 · Section A</b>
          <div className={styles.statusRows}>
            <span>
              Demo Student 01 <b>Present</b>
            </span>
            <span>
              Demo Student 02 <b>Present</b>
            </span>
            <span>
              Demo Student 03 <b>Absent</b>
            </span>
          </div>
        </PreviewCard>
      </section>
      <section className={styles.trust}>
        <p>Built for the rhythm of the school day</p>
        <div>
          <span>Attendance</span>
          <span>Academic records</span>
          <span>Report cards</span>
          <span>Staff insights</span>
        </div>
      </section>
      <section className={`${styles.platform} ${styles.section}`} id="platform">
        <header className={styles.sectionHeading}>
          <Eyebrow>ONE CONNECTED PLATFORM</Eyebrow>
          <h2>Everything your school needs to stay in sync</h2>
          <p>Purpose-built flows for the work that happens every day—not a generic dashboard.</p>
        </header>
        <div className={styles.workflow}>
          <div>
            <h3>Attendance that takes a minute, not a meeting.</h3>
            <p>
              Give authorized teachers a clear daily register and staff a shared attendance record.
            </p>
            <ul>
              <li>Present and absent records</li>
              <li>Draft and submitted registers</li>
              <li>Simple trends for leaders</li>
            </ul>
          </div>
          <PreviewCard>
            <h3>Attendance, without the paper chase</h3>
            <Eyebrow tone="blue">9A · 31 learners</Eyebrow>
            <div className={styles.statusRows}>
              <span>
                Demo Student 01 <b>Present</b>
              </span>
              <span>
                Demo Student 02 <b>Present</b>
              </span>
              <span>
                Demo Student 03 <b>Present</b>
              </span>
              <span>
                Demo Student 04 <b>Absent</b>
              </span>
            </div>
          </PreviewCard>
        </div>
        <div className={`${styles.workflow} ${styles.workflowReverse}`}>
          <PreviewCard>
            <h3>Report cards that tell the story</h3>
            <div className={styles.reportStudent}>
              <b>Demo Student 01</b>
              <Eyebrow>Illustrative marks</Eyebrow>
            </div>
            <div className={styles.markRows}>
              <span>
                English <i style={{ width: '88%' }} />
                88
              </span>
              <span>
                Maths <i style={{ width: '92%' }} />
                92
              </span>
              <span>
                Science <i style={{ width: '84%' }} />
                84
              </span>
            </div>
          </PreviewCard>
          <div>
            <h3>Exams and report cards, with context.</h3>
            <p>
              Bring assessment data together so every report is clear, useful and ready to share.
            </p>
            <ul>
              <li>Deterministic results</li>
              <li>Progress at a glance</li>
              <li>Authorized PDF report cards</li>
            </ul>
          </div>
        </div>
      </section>
      <section className={`${styles.benefits} ${styles.section}`} id="roles">
        <header className={styles.sectionHeading}>
          <Eyebrow>A CALMER WAY TO RUN SCHOOL</Eyebrow>
          <h2>More clarity for every role</h2>
          <p>
            Classwise helps teams spend less energy coordinating and more energy supporting
            learners.
          </p>
        </header>
        <div className={styles.benefitGrid}>
          {benefits.map(([title, body]) => (
            <article key={title}>
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </div>
      </section>
      <section className={`${styles.aiBand} ${styles.section}`}>
        <div>
          <Eyebrow tone="sand">THOUGHTFUL AI, HUMAN DECISIONS</Eyebrow>
          <h2>See the signals. Keep the judgment human.</h2>
          <p>
            Classwise turns verified attendance and performance patterns into clear, reviewable
            context for staff.
          </p>
          <a href="#how-it-works">See how insights work →</a>
        </div>
        <PreviewCard>
          <span className={styles.aiLabel}>Illustrative insight · Review before action</span>
          <h3>Attendance pattern to review</h3>
          <p>
            Demo Student 01 has recorded absences across recent marked days. This is a signal for
            staff review, not an automated decision.
          </p>
          <span className={styles.reviewChip}>Ready for staff review</span>
        </PreviewCard>
      </section>
      <section className={`${styles.howItWorks} ${styles.section}`} id="how-it-works">
        <header className={styles.sectionHeading}>
          <Eyebrow tone="sand">A STEADIER START</Eyebrow>
          <h2>Built around the school day</h2>
        </header>
        <div>
          {[
            ['01', 'Set up your school', 'Create the core structure with your team.'],
            ['02', 'Keep daily work moving', 'Attendance, records and exams stay in one place.'],
            [
              '03',
              'Review what needs attention',
              'Use data and staff judgment to support learners.',
            ],
          ].map(([number, title, body]) => (
            <article key={number}>
              <span>{number}</span>
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </div>
      </section>
      <section className={`${styles.faqs} ${styles.section}`} id="questions">
        <header className={styles.sectionHeading}>
          <Eyebrow>COMMON QUESTIONS</Eyebrow>
          <h2>Clear answers before you begin</h2>
        </header>
        <div>
          {faqs.map(([faq, answer]) => (
            <details key={faq}>
              <summary>{faq}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
      <section className={styles.closing}>
        <Eyebrow tone="blue">READY WHEN YOU ARE</Eyebrow>
        <h2>Make more room for the work that matters.</h2>
        <p>See how Classwise can fit the rhythm of your school.</p>
        <Button as={Link} to="/request-demo" size="hero" variant="publicSecondary">
          Book your tailored demo
        </Button>
      </section>
    </PublicLayout>
  );
}
