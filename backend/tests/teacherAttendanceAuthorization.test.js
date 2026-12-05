import { beforeEach, describe, expect, it, vi } from 'vitest';

const fixture = vi.hoisted(() => ({
  schoolId: '0123456789abcdef01234567',
  otherSchoolId: 'abcdef0123456789abcdef01',
  teacherId: '111111111111111111111111',
  sessionId: '222222222222222222222222',
  classId: '333333333333333333333333',
  studentId: '444444444444444444444444',
  enrollmentId: '555555555555555555555555',
  assignments: [],
  registers: [],
  records: [],
  student: null,
  enrollment: null,
  attendanceRegisterQueries: [],
  attendanceRecordQueries: [],
  classAssignments: [],
  schoolForClass: '0123456789abcdef01234567',
  hasSubjectAssignment: true,
  attendanceAggregations: [],
  insights: [],
  insight: null,
}));

function dateMatches(date, ranges = []) {
  return ranges.some(({ dateKey }) =>
    date >= dateKey.$gte &&
    (!dateKey.$lte || date <= dateKey.$lte) &&
    (!dateKey.$lt || date < dateKey.$lt),
  );
}

vi.mock('../src/modules/academic/teacherAssignment.model.js', () => ({
  TeacherAssignment: {
    find: (query) => ({
      lean: async () => fixture.assignments.filter((row) =>
        row.schoolId === query.schoolId && row.teacherId === query.teacherId &&
        row.sessionId === query.sessionId && row.classId === query.classId &&
        (!query.kind || row.kind === query.kind) && row.status === query.status &&
        row.startDate <= query.startDate.$lte &&
        (!row.endDateExclusive || row.endDateExclusive > query.$or[1].endDateExclusive.$gt),
      ),
    }),
  },
}));
vi.mock('../src/modules/students/enrollment.model.js', () => ({
  Enrollment: { findOne: (query) => ({ lean: async () => fixture.enrollment?.schoolId === query.schoolId && fixture.enrollment.studentId === query.studentId ? fixture.enrollment : null }) },
}));
vi.mock('../src/modules/students/student.model.js', () => ({
  Student: { findOne: (query) => ({ lean: async () => fixture.student?.schoolId === query.schoolId && fixture.student._id === query._id ? fixture.student : null }) },
}));
vi.mock('../src/modules/attendance/attendanceRegister.model.js', () => ({
  AttendanceRegister: {
    find: (query) => {
      fixture.attendanceRegisterQueries.push(query);
      return { lean: async () => fixture.registers.filter((row) =>
        row.schoolId === query.schoolId && row.sessionId === query.sessionId &&
        row.classId === query.classId && query.status.$in.includes(row.status) &&
        row.expectedEnrollmentIds.includes(query.expectedEnrollmentIds) &&
        dateMatches(row.dateKey, query.$or),
      ) };
    },
  },
}));
vi.mock('../src/modules/attendance/attendanceRecord.model.js', () => ({
  AttendanceRecord: {
    find: (query) => {
      fixture.attendanceRecordQueries.push(query);
      return {
        sort() { return this; },
        limit() { return this; },
        lean: async () => fixture.records.filter((row) =>
          row.schoolId === query.schoolId && row.sessionId === query.sessionId &&
          row.classId === query.classId && row.studentId === query.studentId &&
          (query.$or ? dateMatches(row.dateKey, query.$or) : query.registerId?.$in?.includes(row.registerId)),
        ),
      };
    },
    aggregate: async (pipeline) => { fixture.attendanceAggregations.push(pipeline); return []; },
  },
}));

vi.mock('../src/modules/academic/class.model.js', () => ({
  AcademicClass: { findOne: (query) => ({ lean: async () => fixture.schoolForClass === query.schoolId ? { _id: query._id, sessionId: query.sessionId, subjectIds: ['666666666666666666666666'] } : null }) },
}));
vi.mock('../src/modules/academic/teacherAssignment.authorization.js', () => ({
  findClassTeacherAssignments: async ({ schoolId, teacherId, sessionId, classId, dateKey }) => fixture.classAssignments.filter((row) =>
    row.schoolId === schoolId && row.teacherId === teacherId && row.sessionId === sessionId &&
    row.classId === classId && row.kind === 'CLASS' && row.status === 'ACTIVE' &&
    row.startDate <= dateKey && (!row.endDateExclusive || row.endDateExclusive > dateKey),
  ),
  hasSubjectTeacherAssignment: async ({ schoolId, teacherId, sessionId, classId, subjectId, dateKey }) => fixture.hasSubjectAssignment && fixture.classAssignments.concat(fixture.assignments).some((row) =>
    row.schoolId === schoolId && row.teacherId === teacherId && row.sessionId === sessionId &&
    row.classId === classId && row.subjectId === subjectId && row.kind === 'SUBJECT' &&
    row.status === 'ACTIVE' && row.startDate <= dateKey && (!row.endDateExclusive || row.endDateExclusive > dateKey),
  ),
  effectiveAssignmentDateRanges: (assignments, { fromDate, toDate } = {}) => assignments.flatMap((assignment) => {
    const startDate = fromDate && fromDate > assignment.startDate ? fromDate : assignment.startDate;
    const endDateExclusive = assignment.endDateExclusive || undefined;
    if ((toDate && startDate > toDate) || (endDateExclusive && startDate >= endDateExclusive)) return [];
    return [{ dateKey: { $gte: startDate, ...(toDate ? { $lte: toDate } : {}), ...(endDateExclusive ? { $lt: endDateExclusive } : {}) } }];
  }),
}));
vi.mock('../src/modules/examinations/examination.model.js', () => ({ Examination: { find: () => ({ sort: () => ({ lean: async () => [] }) }) } }));
vi.mock('../src/modules/examinations/mark.model.js', () => ({ Mark: { find: () => ({ lean: async () => [] }), aggregate: async () => [] } }));
vi.mock('../src/modules/academic/subject.model.js', () => ({ Subject: { find: () => ({ lean: async () => [] }) } }));
vi.mock('../src/modules/insights/academicInsight.model.js', () => ({
  AcademicInsight: {
    find: () => ({ sort() { return this; }, lean: async () => fixture.insights }),
    findOne: () => ({ lean: async () => fixture.insight }),
  },
}));
const { teacherRepository } = await import('../src/modules/teacher/teacher.repository.js');
const { analyticsRepository } = await import('../src/modules/analytics/analytics.repository.js');
const { createInsightsRepository } = await import('../src/modules/insights/insights.repository.js');

const classAssignment = (overrides = {}) => ({ schoolId: fixture.schoolId, teacherId: fixture.teacherId, sessionId: fixture.sessionId, classId: fixture.classId, kind: 'CLASS', status: 'ACTIVE', startDate: '2026-04-01', endDateExclusive: '2026-09-01', ...overrides });
const subjectAssignment = (overrides = {}) => ({ ...classAssignment(), kind: 'SUBJECT', subjectId: '666666666666666666666666', ...overrides });
const attendanceRecord = (dateKey, registerId, status = 'PRESENT') => ({ schoolId: fixture.schoolId, sessionId: fixture.sessionId, classId: fixture.classId, studentId: fixture.studentId, dateKey, registerId, status });

beforeEach(() => {
  fixture.assignments = [];
  fixture.classAssignments = [];
  fixture.registers = [];
  fixture.records = [];
  fixture.student = { _id: fixture.studentId, schoolId: fixture.schoolId, name: 'Synthetic Student', admissionId: 'SYN-1' };
  fixture.enrollment = { _id: fixture.enrollmentId, schoolId: fixture.schoolId, studentId: fixture.studentId, sessionId: fixture.sessionId, classId: fixture.classId };
  fixture.attendanceRegisterQueries = [];
  fixture.attendanceRecordQueries = [];
  fixture.attendanceAggregations = [];
  fixture.schoolForClass = fixture.schoolId;
  fixture.hasSubjectAssignment = true;
  fixture.insights = [];
  fixture.insight = null;
});

describe('Teacher attendance visibility', () => {
  it('keeps authorized student details available to subject-only teachers without attendance data or attendance queries', async () => {
    fixture.assignments = [subjectAssignment()];
    const result = await teacherRepository.studentDetail({ schoolId: fixture.schoolId, teacherId: fixture.teacherId, studentId: fixture.studentId, sessionId: fixture.sessionId, classId: fixture.classId, dateKey: '2026-08-15' });
    expect(result).toMatchObject({ student: fixture.student, enrollment: fixture.enrollment });
    expect(result).not.toHaveProperty('attendance');
    expect(result).not.toHaveProperty('attendanceHistory');
    expect(fixture.attendanceRegisterQueries).toHaveLength(0);
    expect(fixture.attendanceRecordQueries).toHaveLength(0);
  });

  it.each([
    ['class teacher', () => [classAssignment()]],
    ['teacher with both assignment types', () => [classAssignment(), subjectAssignment()]],
  ])('%s receives attendance only inside the effective assignment dates', async (_label, assignments) => {
    fixture.assignments = assignments();
    fixture.registers = [
      { _id: 'reg-early', schoolId: fixture.schoolId, sessionId: fixture.sessionId, classId: fixture.classId, dateKey: '2026-03-31', status: 'SUBMITTED', expectedEnrollmentIds: [fixture.enrollmentId] },
      { _id: 'reg-start', schoolId: fixture.schoolId, sessionId: fixture.sessionId, classId: fixture.classId, dateKey: '2026-04-01', status: 'SUBMITTED', expectedEnrollmentIds: [fixture.enrollmentId] },
      { _id: 'reg-after', schoolId: fixture.schoolId, sessionId: fixture.sessionId, classId: fixture.classId, dateKey: '2026-08-15', status: 'SUBMITTED', expectedEnrollmentIds: [fixture.enrollmentId] },
      { _id: 'reg-end', schoolId: fixture.schoolId, sessionId: fixture.sessionId, classId: fixture.classId, dateKey: '2026-09-01', status: 'SUBMITTED', expectedEnrollmentIds: [fixture.enrollmentId] },
    ];
    fixture.records = [attendanceRecord('2026-03-31', 'reg-early'), attendanceRecord('2026-04-01', 'reg-start'), attendanceRecord('2026-08-15', 'reg-after', 'ABSENT'), attendanceRecord('2026-09-01', 'reg-end')];
    const result = await teacherRepository.studentDetail({ schoolId: fixture.schoolId, teacherId: fixture.teacherId, studentId: fixture.studentId, sessionId: fixture.sessionId, classId: fixture.classId, dateKey: '2026-08-15' });
    expect(result.attendanceHistory.map((row) => row.dateKey)).toEqual(['2026-04-01', '2026-08-15']);
    expect(result.attendance).toMatchObject({ present: 1, absent: 1, marked: 2, registers: 2, attendanceRate: 50 });
    expect(fixture.attendanceRegisterQueries[0].schoolId).toBe(fixture.schoolId);
    expect(fixture.attendanceRegisterQueries[0].$or).toEqual([{ dateKey: { $gte: '2026-04-01', $lte: '2026-08-15', $lt: '2026-09-01' } }]);
  });

  it('does not authorize inactive, expired, or cross-school assignments', async () => {
    fixture.assignments = [subjectAssignment({ status: 'ENDED', endDateExclusive: '2026-06-01' })];
    expect(await teacherRepository.studentDetail({ schoolId: fixture.schoolId, teacherId: fixture.teacherId, studentId: fixture.studentId, sessionId: fixture.sessionId, classId: fixture.classId, dateKey: '2026-08-15' })).toBeNull();
    fixture.assignments = [classAssignment({ schoolId: fixture.otherSchoolId })];
    expect(await teacherRepository.studentDetail({ schoolId: fixture.schoolId, teacherId: fixture.teacherId, studentId: fixture.studentId, sessionId: fixture.sessionId, classId: fixture.classId, dateKey: '2026-08-15' })).toBeNull();
    expect(fixture.attendanceRecordQueries).toHaveLength(0);
  });
});

describe('Teacher analytics attendance visibility', () => {
  const auth = { user: { _id: fixture.teacherId, role: 'TEACHER' } };
  const filters = { sessionId: fixture.sessionId, classId: fixture.classId, subjectId: '666666666666666666666666', toDate: '2026-08-15' };

  it('omits attendance aggregates for subject-only class and student analytics', async () => {
    fixture.classAssignments = [subjectAssignment()];
    const classResult = await analyticsRepository.classSummary({ schoolId: fixture.schoolId, auth, filters });
    const studentResult = await analyticsRepository.student({ schoolId: fixture.schoolId, auth, filters: { ...filters, studentId: fixture.studentId } });
    expect(classResult).not.toHaveProperty('attendance');
    expect(studentResult).not.toHaveProperty('attendance');
    expect(fixture.attendanceAggregations).toHaveLength(0);
  });

  it('includes date-clamped attendance for a class teacher and denies cross-tenant or expired access', async () => {
    fixture.classAssignments = [classAssignment()];
    const result = await analyticsRepository.classSummary({ schoolId: fixture.schoolId, auth, filters: { ...filters, fromDate: '2026-03-01', toDate: '2026-08-15' } });
    expect(result.attendance).toBeDefined();
    expect(fixture.attendanceAggregations[0][0].$match.$or).toEqual([{ dateKey: { $gte: '2026-04-01', $lte: '2026-08-15', $lt: '2026-09-01' } }]);
    fixture.classAssignments = [classAssignment({ status: 'ENDED', endDateExclusive: '2026-06-01' })];
    expect((await analyticsRepository.classSummary({ schoolId: fixture.schoolId, auth, filters })).code).toBe('FORBIDDEN');
    fixture.schoolForClass = fixture.otherSchoolId;
    expect((await analyticsRepository.student({ schoolId: fixture.schoolId, auth, filters: { ...filters, studentId: fixture.studentId } })).code).toBe('FORBIDDEN');
  });

  it('preserves School Admin attendance analytics without teacher assignment limits', async () => {
    const adminResult = await analyticsRepository.classSummary({
      schoolId: fixture.schoolId,
      auth: { user: { _id: '777777777777777777777777', role: 'SCHOOL_ADMIN' } },
      filters,
    });
    expect(adminResult.attendance).toBeDefined();
    expect(fixture.attendanceAggregations[0][0].$match.$or).toBeUndefined();
  });

  it('does not expose attendance-bearing insights to subject-only teachers', async () => {
    fixture.classAssignments = [subjectAssignment({ startDate: '2020-01-01', endDateExclusive: null })];
    const subjectInsight = {
      _id: '888888888888888888888888', schoolId: fixture.schoolId, sessionId: fixture.sessionId,
      classId: fixture.classId, studentId: fixture.studentId, subjectId: subjectAssignment().subjectId,
      kind: 'REMARK', indicators: { attendance: { present: 7, marked: 10, rate: 70, consecutiveAbsences: 1 }, performance: {} },
      generatedBy: fixture.teacherId,
    };
    const performanceInsight = { ...subjectInsight, _id: '999999999999999999999999', kind: 'PERFORMANCE_TREND', indicators: { performance: { change: -5 } } };
    fixture.insight = subjectInsight;
    fixture.insights = [subjectInsight, performanceInsight];
    const insightsRepository = createInsightsRepository({ analyticsRepository, aiProvider: { provider: 'disabled' } });
    const auth = { user: { _id: fixture.teacherId, role: 'TEACHER' } };
    expect((await insightsRepository.detail({ schoolId: fixture.schoolId, auth, id: subjectInsight._id })).code).toBe('FORBIDDEN');
    const listed = await insightsRepository.list({ schoolId: fixture.schoolId, auth, filters: { page: 1, limit: 20 } });
    expect(listed.items.map((item) => item._id)).toEqual([performanceInsight._id]);
    expect(listed.items[0]).not.toHaveProperty('indicators.attendance');
  });
});
