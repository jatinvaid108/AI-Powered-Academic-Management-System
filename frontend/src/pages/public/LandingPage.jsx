import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button.jsx';
import { PublicLayout } from '../../layouts/PublicLayout.jsx';
import styles from './publicPages.module.css';

const benefits = [
  ['For teachers', 'Keep attendance, notes and parent communication in one easy flow.'],
  ['For leaders', 'See what needs attention and make decisions with confidence.'],
  ['For families', 'Receive meaningful updates without chasing information.'],
];
const faqs = [
  'Can it work with our current process?',
  'Will it work for a small school?',
  'How does Classwise protect school data?',
  'Can our team get help getting started?',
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
            Classwise brings attendance, exams, communication and insights into one calm, connected
            workspace for schools.
          </p>
          <div className={styles.publicCtas}>
            <Link to="/request-demo">
              <Button variant="publicPrimary">See Classwise in action</Button>
            </Link>
            <a href="#platform">
              <Button variant="publicSecondary">Explore features</Button>
            </a>
          </div>
          <small>✓ No credit card &nbsp;·&nbsp; ✓ Set up with your team</small>
        </div>
        <PreviewCard className={styles.dailyPreview}>
          <h2>Today at a glance</h2>
          <div className={styles.previewStats}>
            <div className={styles.sagePanel}>
              <strong>92%</strong>
              <span>attendance today</span>
            </div>
            <div className={styles.bluePanel}>
              <strong>18</strong>
              <span>tasks in motion</span>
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
              Demo Student 03 <b>Late</b>
            </span>
          </div>
        </PreviewCard>
      </section>
      <section className={styles.trust}>
        <p>Built with educators, for the rhythm of real school life</p>
        <div>
          <span>School community</span>
          <span>Educator feedback</span>
          <span>Learning teams</span>
          <span>Local schools</span>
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
            <p>Give teachers an intuitive daily flow and families timely, clear updates.</p>
            <ul>
              <li>Live classroom status</li>
              <li>Family-ready notifications</li>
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
                Demo Student 04 <b>Late</b>
              </span>
            </div>
          </PreviewCard>
        </div>
        <div className={`${styles.workflow} ${styles.workflowReverse}`}>
          <PreviewCard>
            <h3>Report cards that tell the story</h3>
            <div className={styles.reportStudent}>
              <b>Demo Student 01</b>
              <Eyebrow>Overall · A-</Eyebrow>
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
              <li>Flexible grading</li>
              <li>Progress at a glance</li>
              <li>Thoughtful family communication</li>
            </ul>
          </div>
        </div>
      </section>
      <section className={`${styles.benefits} ${styles.section}`}>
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
          <span className={styles.aiLabel}>AI-assisted · Review before action</span>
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
      <section className={`${styles.faqs} ${styles.section}`}>
        <header className={styles.sectionHeading}>
          <Eyebrow>COMMON QUESTIONS</Eyebrow>
          <h2>Clear answers before you begin</h2>
        </header>
        <div>
          {faqs.map((faq) => (
            <article key={faq}>
              <b>{faq}</b>
              <span aria-hidden="true">+</span>
            </article>
          ))}
        </div>
      </section>
      <section className={styles.closing}>
        <Eyebrow tone="blue">READY WHEN YOU ARE</Eyebrow>
        <h2>Make more room for the work that matters.</h2>
        <p>See how Classwise can fit the rhythm of your school.</p>
        <Link to="/request-demo">
          <Button variant="publicSecondary">Book your tailored demo</Button>
        </Link>
      </section>
    </PublicLayout>
  );
}
