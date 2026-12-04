import { describe, expect, it } from 'vitest';
import { attendancePayload, marksPayload } from './TeacherPages.jsx';
import { teacherMockRequest } from '../../mocks/teacherMock.js';

const roster = [
  { student: { _id: 'student-a' }, mark: null },
  { student: { _id: 'student-b' }, mark: null },
];

describe('Teacher workflow validation', () => {
  it('keeps unmarked attendance out of drafts and requires a complete register for submission', () => {
    expect(attendancePayload(roster, { 'student-a': 'PRESENT' }, false, 2)).toEqual({
      expectedVersion: 2,
      records: [{ studentId: 'student-a', status: 'PRESENT' }],
      submit: false,
    });
    expect(() => attendancePayload(roster, { 'student-a': 'PRESENT' }, true, 2)).toThrow(
      /every eligible student/,
    );
    expect(() => attendancePayload(roster, { 'student-a': 'LATE' }, false, 2)).toThrow(
      /Present or Absent/,
    );
  });

  it('distinguishes a zero score, an examination absence, and missing marks', () => {
    expect(
      marksPayload(
        roster,
        { 'student-a': '0', 'student-b': '0' },
        { 'student-a': false, 'student-b': true },
        { maxMarks: 100, session: 'session-a', class: 'class-a', subject: 'subject-a' },
        false,
      ).marks.map(({ score, absent }) => ({ score, absent })),
    ).toEqual([
      { score: 0, absent: false },
      { score: 0, absent: true },
    ]);
    expect(
      marksPayload(
        roster,
        { 'student-a': '12.25' },
        {},
        { maxMarks: 100, session: 'session-a', class: 'class-a', subject: 'subject-a' },
        true,
      ).marks,
    ).toHaveLength(1);
  });

  it('rejects out of range and over precision scores', () => {
    const context = { maxMarks: 10, session: 's', class: 'c', subject: 'x' };
    expect(() => marksPayload(roster, { 'student-a': '10.01' }, {}, context, false)).toThrow(
      /score from 0 to 10/,
    );
    expect(() => marksPayload(roster, { 'student-a': '1.234' }, {}, context, false)).toThrow(
      /two decimals/,
    );
  });

  it('rejects non-teacher roles and unassigned classes in synthetic teacher APIs', async () => {
    await expect(
      teacherMockRequest('/teacher/overview', {}, { role: 'SCHOOL_ADMIN' }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      teacherMockRequest(
        '/attendance/roster?sessionId=0000000000000000000000c9&classId=0000000000000000000000cb&date=2026-12-05',
        {},
        { role: 'TEACHER' },
      ),
    ).rejects.toMatchObject({ status: 403 });
  });
});
