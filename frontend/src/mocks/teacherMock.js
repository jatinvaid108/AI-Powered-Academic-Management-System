import { ApiError } from '../services/apiClient.js';
import { syntheticSchoolIds } from './schoolMock.js';

const ids = { ...syntheticSchoolIds, exam: '000000000000000000000207' };
const students = Array.from({ length: 12 }, (_, i) => ({
  _id: (206 + i).toString(16).padStart(24, '0'),
  name: `Synthetic Student ${String(i + 1).padStart(2, '0')}`,
  admissionId: `SYN-STU-${i + 1}`,
}));
const session = { _id: ids.session, name: 'Synthetic Academic Session', status: 'ACTIVE' };
const academicClass = {
  _id: ids.class,
  grade: '10',
  section: 'A',
  sessionId: ids.session,
  status: 'ACTIVE',
};
const classAssignments = [
  {
    _id: '000000000000000000000301',
    kind: 'CLASS',
    status: 'ACTIVE',
    classId: ids.class,
    sessionId: ids.session,
  },
  {
    _id: '000000000000000000000302',
    kind: 'SUBJECT',
    status: 'ACTIVE',
    classId: ids.class,
    sessionId: ids.session,
    subjectId: ids.subject,
    subject: { name: 'Synthetic Mathematics' },
  },
];
let register = null;
let examVersion = 0;
let marks = Object.fromEntries(
  students.slice(0, 2).map((student, i) => [
    student._id,
    {
      _id: `00000000000000000000040${i}`,
      score: i ? 0 : 82.5,
      absence: false,
      version: 1,
      status: 'DRAFT',
    },
  ]),
);
const deny = (status = 403) => {
  throw new ApiError({
    status,
    code: status === 403 ? 'FORBIDDEN' : 'INVALID_REQUEST',
    message:
      status === 403
        ? 'You do not have access to this workspace.'
        : 'The request could not be completed.',
  });
};
const data = (value) => Promise.resolve(structuredClone(value));
function page(rows, params) {
  const pageNo = Number(params.get('page') || 1),
    limit = Number(params.get('limit') || 20);
  return {
    items: rows.slice((pageNo - 1) * limit, pageNo * limit),
    total: rows.length,
    page: pageNo,
    limit,
  };
}
export function resetTeacherMock() {
  register = null;
  examVersion = 0;
}
export async function teacherMockRequest(path, options, user) {
  if (user.role !== 'TEACHER') deny();
  const method = options.method || 'GET';
  const url = new URL(path, 'http://mock.local');
  const q = url.searchParams;
  const pathname = url.pathname;
  const roster = students.map((student, i) => ({
    student,
    enrollment: {
      _id: `0000000000000000000003${String(i).padStart(2, '0')}`,
      studentId: student._id,
      sessionId: ids.session,
      classId: ids.class,
      rollNumber: String(i + 1).padStart(2, '0'),
      startDate: '2026-01-01',
    },
    ...(register?.records?.find((row) => row.studentId === student._id)
      ? { attendance: register.records.find((row) => row.studentId === student._id) }
      : {}),
  }));
  if (pathname.startsWith('/teacher/')) {
    if (pathname === '/teacher/overview')
      return data({
        activeSession: session,
        assignedClasses: [{ class: academicClass, assignments: classAssignments }],
        attendance: {
          present: register?.records.filter((x) => x.status === 'PRESENT').length || 0,
          absent: register?.records.filter((x) => x.status === 'ABSENT').length || 0,
          marked: register?.records.length || 0,
          missing: Math.max(0, students.length - (register?.records.length || 0)),
          registers: register?.status === 'SUBMITTED' ? 1 : 0,
        },
      });
    if (pathname === '/teacher/classes') {
      if (q.get('classId') && q.get('classId') !== ids.class) deny();
      if (q.get('sessionId') && q.get('sessionId') !== ids.session) return data(page([], q));
      return data({
        ...page([{ class: academicClass, assignments: classAssignments }], q),
        session,
      });
    }
    if (pathname === `/teacher/classes/${ids.class}/students`) {
      if (!classAssignments.length) deny();
      return data({ class: academicClass, enrollments: roster });
    }
    if (pathname === '/teacher/students') {
      let rows = roster;
      if (q.get('classId') && q.get('classId') !== ids.class) deny();
      if (q.get('sessionId') && q.get('sessionId') !== ids.session) return data(page([], q));
      if (q.get('search'))
        rows = rows.filter((row) =>
          `${row.student.name} ${row.student.admissionId}`
            .toLowerCase()
            .includes(q.get('search').toLowerCase()),
        );
      return data({ ...page(rows, q), session });
    }
    const match = pathname.match(/^\/teacher\/students\/([a-f\d]{24})$/);
    if (match) {
      if (q.get('classId') !== ids.class || q.get('sessionId') !== ids.session) deny();
      const row = roster.find((item) => item.student._id === match[1]);
      if (!row) deny();
      return data({
        student: row.student,
        enrollment: row.enrollment,
        attendance: {
          present: register?.records.filter((x) => x.status === 'PRESENT').length || 0,
          absent: 0,
          marked: register?.records.length || 0,
          missing: 0,
          attendanceRate: null,
        },
        attendanceHistory:
          register?.records
            .filter((x) => x.studentId === match[1])
            .map((x) => ({ dateKey: register.date, status: x.status })) || [],
      });
    }
  }
  if (pathname === '/attendance/roster' && method === 'GET') {
    if (q.get('classId') !== ids.class || q.get('sessionId') !== ids.session) deny();
    return data({ roster, register });
  }
  if (pathname === '/attendance/registers' && method === 'GET') {
    if (q.get('classId') !== ids.class || q.get('sessionId') !== ids.session || !q.get('fromDate'))
      deny();
    if (q.get('toDate') && q.get('fromDate') > q.get('toDate')) deny(400);
    return data(page(register ? [register] : [], q));
  }
  if (pathname === '/attendance/summary' && method === 'GET') {
    if (q.get('classId') !== ids.class || q.get('sessionId') !== ids.session || !q.get('fromDate'))
      deny();
    if (q.get('toDate') && q.get('fromDate') > q.get('toDate')) deny(400);
    const records = register?.status === 'SUBMITTED' ? register.records : [];
    const present = records.filter((row) => row.status === 'PRESENT').length;
    const absent = records.filter((row) => row.status === 'ABSENT').length;
    const marked = present + absent;
    return data({
      present,
      absent,
      marked,
      missing: register?.status === 'SUBMITTED' ? Math.max(0, students.length - marked) : 0,
      attendanceRate: marked ? Number(((present / marked) * 100).toFixed(2)) : null,
      registers: register?.status === 'SUBMITTED' ? 1 : 0,
    });
  }
  const registerPath = pathname.match(/^\/attendance\/registers(?:\/([a-f\d]{24}))?$/);
  if (registerPath && ['POST', 'PATCH'].includes(method)) {
    if (q.get('classId') !== ids.class || q.get('sessionId') !== ids.session) deny();
    const body = options.body;
    if (register && register.status !== 'DRAFT')
      throw new ApiError({
        status: 409,
        code: 'VERSION_CONFLICT',
        message: 'The register is no longer editable.',
      });
    if ((register?.version || 0) !== body.expectedVersion)
      throw new ApiError({
        status: 409,
        code: 'VERSION_CONFLICT',
        message: 'The register changed; reload and try again.',
      });
    const unique = new Set(body.records.map((item) => item.studentId));
    if (
      unique.size !== body.records.length ||
      body.records.some(
        (item) =>
          !students.some((s) => s._id === item.studentId) ||
          !['PRESENT', 'ABSENT'].includes(item.status),
      )
    )
      deny(400);
    const merged = new Map(
      [...(register?.records || []), ...body.records].map((row) => [row.studentId, row]),
    );
    if (body.submit && merged.size !== students.length)
      throw new ApiError({
        status: 409,
        code: 'INCOMPLETE_REGISTER',
        message: 'Mark every eligible student before submission.',
      });
    register = {
      _id: register?._id || '000000000000000000000401',
      status: body.submit ? 'SUBMITTED' : 'DRAFT',
      version: (register?.version || 0) + 1,
      date: q.get('date'),
      records: [...merged.values()],
    };
    return data(register);
  }
  if (pathname.startsWith('/examinations')) {
    const exam = {
      _id: ids.exam,
      sessionId: ids.session,
      name: 'Synthetic Term Examination',
      status: 'OPEN',
      version: examVersion,
      classConfigs: [
        {
          classId: ids.class,
          subjects: [{ subjectId: ids.subject, maxMarks: 100, examDate: '2026-12-01' }],
        },
      ],
    };
    if (pathname === '/examinations/' || pathname === '/examinations') return data(page([exam], q));
    const rosterPath = pathname.match(/^\/examinations\/([a-f\d]{24})\/roster$/);
    if (rosterPath) {
      if (
        rosterPath[1] !== ids.exam ||
        q.get('classId') !== ids.class ||
        q.get('subjectId') !== ids.subject
      )
        deny();
      return data({
        examination: exam,
        classConfig: exam.classConfigs[0],
        subjectConfig: exam.classConfigs[0].subjects[0],
        roster: students.map((student, i) => ({
          student,
          enrollment: roster[i].enrollment,
          mark: marks[student._id] || null,
        })),
      });
    }
    const writePath = pathname.match(/^\/examinations\/([a-f\d]{24})\/marks$/);
    if (writePath && method === 'PUT') {
      if (
        writePath[1] !== ids.exam ||
        options.body.classId !== ids.class ||
        options.body.subjectId !== ids.subject
      )
        deny();
      if (exam.status !== 'OPEN')
        throw new ApiError({
          status: 409,
          code: 'INVALID_TRANSITION',
          message: 'Examination is not open.',
        });
      for (const entry of options.body.marks) {
        const prior = marks[entry.studentId];
        if (
          (prior?.version || 0) !== entry.expectedVersion ||
          entry.score < 0 ||
          entry.score > 100 ||
          (entry.absent && entry.score !== 0)
        )
          throw new ApiError({
            status: 409,
            code: prior ? 'VERSION_CONFLICT' : 'INVALID_MARK',
            message: 'A mark is invalid or changed.',
          });
      }
      for (const entry of options.body.marks)
        marks[entry.studentId] = {
          _id: marks[entry.studentId]?._id || '000000000000000000000450',
          score: entry.score,
          absence: entry.absent,
          version: (marks[entry.studentId]?.version || 0) + 1,
          status: entry.submit ? 'SUBMITTED' : 'DRAFT',
        };
      examVersion++;
      return data({ marks: Object.values(marks) });
    }
  }
  deny(404);
}
