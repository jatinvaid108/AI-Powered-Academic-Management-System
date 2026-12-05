import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { AuthProvider } from '../../context/AuthContext.jsx';
import { resetMockSession } from '../../mocks/mockApi.js';
import { syntheticSchoolIds as ids } from '../../mocks/schoolMock.js';
import { AppRouter } from '../../routes/AppRouter.jsx';
import { authApi } from '../../services/authApi.js';
import { schoolApi, allSchoolRecords } from '../../services/schoolApi.js';
import { attendanceChanges, attendanceCounts } from './AttendancePage.jsx';
import { day, resourceConfig, today } from './schoolSchemas.js';

vi.mock('../../config/env.js', () => ({ appConfig: { isMockMode: true, apiBaseUrl: '/api' } }));
beforeEach(() => resetMockSession());
const login = (email = 'admin@classwise.invalid') =>
  authApi.login({ email, password: 'DemoPassword!1' });
const scope = () => ({ sessionId: ids.session, classId: ids.class, date: today() });

it('protects School Admin routes against Teacher and Super Admin sessions', async () => {
  for (const email of ['teacher@classwise.invalid', 'platform@classwise.invalid']) {
    await login(email);
    await expect(schoolApi.list('students')).rejects.toMatchObject({ status: 403 });
    const view = render(
      <MemoryRouter initialEntries={['/admin/students']}>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </MemoryRouter>,
    );
    expect(
      await screen.findByRole('heading', { name: 'Access not available' }),
    ).toBeInTheDocument();
    view.unmount();
    await authApi.logout();
  }
});

it('validates real dates, session intervals and subject-teacher requirements', () => {
  expect(day.safeParse('2026-02-30').success).toBe(false);
  expect(
    resourceConfig.sessions.schema.safeParse({
      name: 'Synthetic',
      startDate: '2026-12-05',
      endDateExclusive: '2026-12-04',
    }).success,
  ).toBe(false);
  expect(
    resourceConfig.assignments.schema.safeParse({
      sessionId: ids.session,
      classId: ids.class,
      teacherId: ids.teacher,
      kind: 'SUBJECT',
      subjectId: '',
      startDate: today(),
    }).success,
  ).toBe(false);
});

it('paginates academic directories and rejects duplicate admission identifiers', async () => {
  await login();
  expect((await schoolApi.list('students', { page: 1, limit: 10 })).items).toHaveLength(10);
  expect((await schoolApi.list('students', { page: 2, limit: 10 })).items).toHaveLength(2);
  expect(await allSchoolRecords('students')).toHaveLength(12);
  await expect(
    schoolApi.write('students', { name: 'Synthetic Duplicate', admissionId: 'SYN-STU-1' }),
  ).rejects.toMatchObject({ code: 'DUPLICATE_ADMISSION_ID' });
});

it('enforces the single active session and preserves closed history', async () => {
  await login();
  const year = Number(today().slice(0, 4));
  const { session } = await schoolApi.write('sessions', {
    name: 'Synthetic next session',
    startDate: `${year + 1}-01-01`,
    endDateExclusive: `${year + 2}-01-01`,
  });
  await expect(
    schoolApi.write(`sessions/${session._id}/status`, { status: 'ACTIVE' }, 'PATCH'),
  ).rejects.toMatchObject({ status: 409 });
  await schoolApi.write(`sessions/${ids.session}/status`, { status: 'CLOSED' }, 'PATCH');
  await schoolApi.write(`sessions/${session._id}/status`, { status: 'ACTIVE' }, 'PATCH');
  expect((await schoolApi.list('sessions', { status: 'CLOSED' })).total).toBe(1);
  await expect(
    schoolApi.write(
      `sessions/${ids.session}`,
      { name: 'Not allowed', startDate: `${year}-01-01`, endDateExclusive: `${year + 1}-01-01` },
      'PATCH',
    ),
  ).rejects.toMatchObject({ status: 409 });
});

it('preserves enrollment predecessors and rejects overlap and cross-scope references', async () => {
  await login();
  const { student, enrollments } = await schoolApi.detail(`students/${ids.student}`);
  const session = (await schoolApi.list('sessions')).items[0];
  await expect(
    schoolApi.write(`students/${student._id}/enrollments`, {
      sessionId: ids.session,
      classId: ids.class,
      startDate: session.startDate,
    }),
  ).rejects.toMatchObject({ status: 409 });
  const transferDate = `${session.startDate.slice(0, 4)}-01-02`;
  await schoolApi.write(`enrollments/${enrollments[0]._id}/transfer`, {
    classId: ids.otherClass,
    startDate: transferDate,
    endReason: 'Synthetic transfer',
  });
  const history = (await schoolApi.detail(`students/${ids.student}`)).enrollments;
  expect(history).toHaveLength(2);
  expect(history.find((row) => row._id === enrollments[0]._id)).toMatchObject({
    status: 'ENDED',
    endDateExclusive: transferDate,
  });
  await expect(
    schoolApi.write(`students/${ids.student}/enrollments`, {
      sessionId: ids.session,
      classId: 'ffffffffffffffffffffffff',
      startDate: transferDate,
    }),
  ).rejects.toMatchObject({ status: 404 });
});

it('provisions teachers without invented delivery and enforces restoration eligibility', async () => {
  await login();
  const result = await schoolApi.write('teachers', {
    name: 'Synthetic Invite',
    email: 'invite@example.invalid',
  });
  expect(result.activation).toEqual({ delivered: false, mode: 'disabled' });
  const path = `teachers/${result.teacher._id}`;
  await schoolApi.write(`${path}/status`, { status: 'DISABLED' }, 'PATCH');
  await expect(
    schoolApi.write(`${path}/status`, { status: 'ACTIVE' }, 'PATCH'),
  ).rejects.toMatchObject({ status: 409 });
  await schoolApi.write(`${path}/status`, { status: 'INVITED' }, 'PATCH');
  expect((await schoolApi.write(`${path}/reissue-activation`)).activation.delivered).toBe(false);
});

it('validates teaching responsibilities and ends assignments without deleting them', async () => {
  await login();
  const session = (await schoolApi.list('sessions')).items[0];
  const body = {
    sessionId: ids.session,
    classId: ids.class,
    teacherId: ids.teacher,
    kind: 'CLASS',
    subjectId: null,
    startDate: session.startDate,
  };
  const { assignment } = await schoolApi.write('assignments', body);
  await expect(schoolApi.write('assignments', body)).rejects.toMatchObject({ status: 409 });
  await expect(
    schoolApi.write('assignments', {
      ...body,
      kind: 'SUBJECT',
      subjectId: 'ffffffffffffffffffffffff',
    }),
  ).rejects.toMatchObject({ status: 409 });
  await schoolApi.write(
    `assignments/${assignment._id}/end`,
    { endDateExclusive: `${session.startDate.slice(0, 4)}-01-02` },
    'PATCH',
  );
  expect((await schoolApi.list('assignments', { status: 'ENDED' })).total).toBe(1);
});

it('keeps unmarked distinct, rejects incomplete submission, stale versions and normal submitted writes', async () => {
  await login();
  const roster = await schoolApi.attendance('roster', scope());
  expect(roster.summary).toMatchObject({ missing: 12, absent: 0, attendanceRate: null });
  const records = roster.roster.map((row) => ({ studentId: row.student._id, status: 'PRESENT' }));
  await expect(
    schoolApi.attendance('registers', scope(), {
      method: 'POST',
      body: { expectedVersion: 0, records: records.slice(0, 1), submit: true },
    }),
  ).rejects.toMatchObject({ code: 'INCOMPLETE_REGISTER' });
  const draft = await schoolApi.attendance('registers', scope(), {
    method: 'POST',
    body: { expectedVersion: 0, records: records.slice(0, 1), submit: false },
  });
  expect(draft.summary).toMatchObject({ present: 1, absent: 0, missing: 11 });
  const path = `registers/${draft.register._id}`;
  await expect(
    schoolApi.attendance(path, scope(), {
      method: 'PATCH',
      body: { expectedVersion: 0, records, submit: true },
    }),
  ).rejects.toMatchObject({ code: 'VERSION_CONFLICT' });
  const submitted = await schoolApi.attendance(path, scope(), {
    method: 'PATCH',
    body: { expectedVersion: 1, records, submit: true },
  });
  await expect(
    schoolApi.attendance(path, scope(), {
      method: 'PATCH',
      body: { expectedVersion: 2, records, submit: false },
    }),
  ).rejects.toMatchObject({ code: 'VERSION_CONFLICT' });
  const correction = {
    expectedVersion: submitted.register.version,
    records: [{ ...records[0], status: 'ABSENT' }],
  };
  await expect(
    schoolApi.attendance(`${path}/corrections`, {}, { method: 'POST', body: correction }),
  ).rejects.toMatchObject({ status: 400 });
  const corrected = await schoolApi.attendance(
    `${path}/corrections`,
    {},
    { method: 'POST', body: { ...correction, reason: 'Synthetic correction evidence' } },
  );
  expect(corrected.register.status).toBe('SUBMITTED');
  expect(
    (await schoolApi.attendance('summary', { sessionId: ids.session, classId: ids.class })).absent,
  ).toBe(1);
});

it('derives only changed attendance rows without converting unmarked to absent', () => {
  const roster = [
    { student: { _id: 'a' }, attendance: null },
    { student: { _id: 'b' }, attendance: { status: 'PRESENT' } },
  ];
  expect(attendanceChanges(roster, { a: '', b: 'ABSENT' })).toEqual([
    { studentId: 'b', status: 'ABSENT' },
  ]);
  expect(attendanceCounts(roster, { a: '', b: 'ABSENT' })).toEqual({
    present: 0,
    absent: 1,
    missing: 1,
  });
});
