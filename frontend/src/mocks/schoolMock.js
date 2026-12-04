import { ApiError } from '../services/apiClient.js';
import {
  editSchema,
  enrollmentSchema,
  resourceConfig,
  today,
  transferSchema,
} from '../pages/school/schoolSchemas.js';

const schoolId = 'demo-school-a';
const makeId = (number) => number.toString(16).padStart(24, '0');
export const syntheticSchoolIds = {
  session: makeId(201),
  class: makeId(202),
  otherClass: makeId(203),
  subject: makeId(204),
  teacher: makeId(205),
  student: makeId(206),
};
let db, sequence;
const activated = new Set();
function fail(code, message, status = 409) {
  throw new ApiError({ code, message, status });
}
const invalid = (message = 'Invalid request fields.') => fail('INVALID_REQUEST', message, 400);
const conflict = (message = 'The requested change is not allowed.') =>
  fail('INVALID_TRANSITION', message);
function validate(schema, body) {
  const result = schema.safeParse(body);
  if (!result.success) invalid(result.error.issues[0]?.message);
  return result.data;
}
const newRow = (body) => ({
  ...body,
  _id: makeId(++sequence),
  schoolId,
  createdAt: new Date().toISOString(),
});
export function resetSchoolMock() {
  sequence = 500;
  activated.clear();
  activated.add(syntheticSchoolIds.teacher);
  const year = Number(today().slice(0, 4));
  const session = {
    _id: syntheticSchoolIds.session,
    schoolId,
    name: `Synthetic ${year} session`,
    startDate: `${year}-01-01`,
    endDateExclusive: `${year + 1}-01-01`,
    status: 'ACTIVE',
  };
  db = {
    sessions: [session],
    subjects: [
      {
        _id: syntheticSchoolIds.subject,
        schoolId,
        name: 'Synthetic Mathematics',
        code: 'SYN-MATH',
        status: 'ACTIVE',
      },
    ],
    classes: [syntheticSchoolIds.class, syntheticSchoolIds.otherClass].map((_id, index) => ({
      _id,
      schoolId,
      sessionId: session._id,
      grade: '10',
      section: index ? 'B' : 'A',
      subjectIds: [syntheticSchoolIds.subject],
      status: 'ACTIVE',
    })),
    teachers: [
      {
        _id: syntheticSchoolIds.teacher,
        schoolId,
        name: 'Synthetic Teacher',
        email: 'synthetic.teacher@example.invalid',
        role: 'TEACHER',
        status: 'ACTIVE',
      },
    ],
    students: Array.from({ length: 12 }, (_, index) => ({
      _id: makeId(206 + index),
      schoolId,
      name: `Synthetic Student ${String(index + 1).padStart(2, '0')}`,
      admissionId: `SYN-STU-${index + 1}`,
      registeredDate: session.startDate,
      status: 'ACTIVE',
    })),
    enrollments: [],
    assignments: [],
    registers: [],
    attendanceRecords: [],
    activity: [],
  };
  db.enrollments = db.students.map((student, index) => ({
    _id: makeId(300 + index),
    schoolId,
    studentId: student._id,
    sessionId: session._id,
    classId: syntheticSchoolIds.class,
    startDate: session.startDate,
    endDateExclusive: null,
    rollNumber: String(index + 1).padStart(2, '0'),
    status: 'ACTIVE',
  }));
}
resetSchoolMock();
function find(resource, id, user) {
  const row = db[resource]?.find((item) => item._id === id && item.schoolId === user.schoolId);
  if (!row) fail('NOT_FOUND', 'Record not found.', 404);
  return row;
}
function audit(action, entityType) {
  db.activity.unshift({ action, entityType, occurredAt: new Date().toISOString() });
}
function paginate(rows, params) {
  const page = Number(params.get('page') || 1);
  const limit = Number(params.get('limit') || 20);
  return { items: rows.slice((page - 1) * limit, page * limit), total: rows.length, page, limit };
}
function counts(records, expected = records.length) {
  const present = records.filter((row) => row.status === 'PRESENT').length;
  const absent = records.filter((row) => row.status === 'ABSENT').length;
  const marked = present + absent;
  return {
    present,
    absent,
    marked,
    missing: Math.max(0, expected - marked),
    attendanceRate: marked ? Number(((present / marked) * 100).toFixed(2)) : null,
  };
}
function academicScope(body, user, active = true) {
  const session = find('sessions', body.sessionId, user);
  const academicClass = find('classes', body.classId, user);
  if (
    academicClass.sessionId !== session._id ||
    academicClass.status !== 'ACTIVE' ||
    (active && session.status !== 'ACTIVE')
  )
    conflict('Choose an active class and session.');
  if (
    body.startDate &&
    (body.startDate < session.startDate || body.startDate >= session.endDateExclusive)
  )
    conflict('Effective date must fall within the session.');
  return { session, academicClass };
}
function list(resource, params, user) {
  let rows = db[resource].filter((row) => row.schoolId === user.schoolId);
  for (const key of ['status', 'sessionId', 'classId', 'teacherId'])
    if (params.get(key) && !(resource === 'students' && ['sessionId', 'classId'].includes(key)))
      rows = rows.filter((row) => row[key] === params.get(key));
  if (resource === 'students' && (params.get('sessionId') || params.get('classId')))
    rows = rows.filter((row) =>
      db.enrollments.some(
        (enrollment) =>
          enrollment.studentId === row._id &&
          enrollment.status === 'ACTIVE' &&
          (!params.get('sessionId') || enrollment.sessionId === params.get('sessionId')) &&
          (!params.get('classId') || enrollment.classId === params.get('classId')),
      ),
    );
  const search = params.get('search')?.toLowerCase();
  if (search && resource !== 'assignments')
    rows = rows.filter((row) =>
      [row.name, row.grade, row.section, row.admissionId, row.email].some((value) =>
        value?.toLowerCase().includes(search),
      ),
    );
  return paginate(rows, params);
}
function attendanceView(scope, user) {
  const { session } = academicScope(scope, user);
  if (
    !scope.date ||
    scope.date < session.startDate ||
    scope.date >= session.endDateExclusive ||
    scope.date > today()
  )
    fail('NOT_FOUND', 'Attendance date is outside the active scope.', 404);
  const register =
    db.registers.find(
      (row) =>
        row.schoolId === user.schoolId &&
        row.sessionId === scope.sessionId &&
        row.classId === scope.classId &&
        row.dateKey === scope.date,
    ) || null;
  const roster = db.enrollments
    .filter(
      (row) =>
        row.schoolId === user.schoolId &&
        row.sessionId === scope.sessionId &&
        row.classId === scope.classId &&
        row.startDate <= scope.date &&
        (!row.endDateExclusive || row.endDateExclusive > scope.date),
    )
    .map((enrollment) => ({
      enrollment,
      student: find('students', enrollment.studentId, user),
      attendance:
        db.attendanceRecords.find(
          (row) => row.registerId === register?._id && row.studentId === enrollment.studentId,
        ) || null,
    }));
  return {
    register,
    roster,
    summary: counts(roster.map((row) => row.attendance).filter(Boolean), roster.length),
  };
}
function attendanceMock(parts, params, options, user) {
  const { method = 'GET', body = {} } = options;
  const query = Object.fromEntries(params);
  if (parts[0] === 'roster' && method === 'GET') return attendanceView(query, user);
  if (method === 'GET') {
    let registers = db.registers.filter(
      (row) =>
        row.schoolId === user.schoolId &&
        (!query.sessionId || row.sessionId === query.sessionId) &&
        (!query.classId || row.classId === query.classId) &&
        (!query.fromDate || row.dateKey >= query.fromDate) &&
        (!query.toDate || row.dateKey <= query.toDate),
    );
    if (parts[0] === 'summary') {
      registers = registers.filter((row) => ['SUBMITTED', 'LOCKED'].includes(row.status));
      const records = db.attendanceRecords.filter(
        (row) =>
          registers.some((register) => register._id === row.registerId) &&
          (!query.studentId || row.studentId === query.studentId),
      );
      return {
        ...counts(
          records,
          query.studentId
            ? records.length
            : registers.reduce((sum, row) => sum + row.expectedEnrollmentIds.length, 0),
        ),
        registers: registers.length,
      };
    }
    registers = registers.filter(
      (row) =>
        (!query.status || row.status === query.status) &&
        (!query.studentId ||
          db.attendanceRecords.some(
            (record) => record.registerId === row._id && record.studentId === query.studentId,
          )),
    );
    return paginate(
      registers.sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
      params,
    );
  }
  const correction = parts[2] === 'corrections';
  if (
    !Number.isInteger(body.expectedVersion) ||
    !Array.isArray(body.records) ||
    !body.records.length ||
    body.records.length > 500 ||
    new Set(body.records.map((row) => row.studentId)).size !== body.records.length ||
    body.records.some((row) => !['PRESENT', 'ABSENT'].includes(row.status))
  )
    invalid();
  const existing = parts[1] ? find('registers', parts[1], user) : null;
  const scope = correction
    ? { sessionId: existing.sessionId, classId: existing.classId, date: existing.dateKey }
    : query;
  const view = attendanceView(scope, user);
  let register = view.register;
  if (
    (register?.version || 0) !== body.expectedVersion ||
    (parts[1] && register?._id !== parts[1]) ||
    (correction && !['SUBMITTED', 'LOCKED'].includes(register?.status)) ||
    (!correction && register && register.status !== 'DRAFT')
  )
    fail('VERSION_CONFLICT', 'The register has changed or is no longer editable.');
  if (correction && (!body.reason?.trim() || body.reason.length > 500))
    invalid('A correction reason is required.');
  if (
    body.records.some(
      (row) =>
        !view.roster.some((item) => item.student._id === row.studentId) ||
        (correction &&
          !view.roster.some((item) => item.student._id === row.studentId && item.attendance)),
    )
  )
    fail('INELIGIBLE_STUDENT', 'Student is not eligible for this register.');
  const savedIds = view.roster.filter((row) => row.attendance).map((row) => row.student._id);
  if (
    body.submit &&
    new Set([...savedIds, ...body.records.map((row) => row.studentId)]).size !== view.roster.length
  )
    fail('INCOMPLETE_REGISTER', 'All eligible students must be marked before submission.');
  if (!register) {
    register = newRow({
      sessionId: scope.sessionId,
      classId: scope.classId,
      dateKey: scope.date,
      version: 0,
      status: 'DRAFT',
    });
    db.registers.unshift(register);
  }
  for (const entry of body.records) {
    const stored = db.attendanceRecords.find(
      (row) => row.registerId === register._id && row.studentId === entry.studentId,
    );
    if (stored) stored.status = entry.status;
    else
      db.attendanceRecords.push(
        newRow({
          ...entry,
          registerId: register._id,
          dateKey: scope.date,
          sessionId: scope.sessionId,
          classId: scope.classId,
        }),
      );
  }
  register.version += 1;
  if (body.submit)
    Object.assign(register, {
      status: 'SUBMITTED',
      expectedEnrollmentIds: view.roster.map((row) => row.enrollment._id),
      submittedAt: new Date().toISOString(),
    });
  audit(
    correction
      ? 'ATTENDANCE_CORRECTED'
      : body.submit
        ? 'ATTENDANCE_SUBMITTED'
        : 'ATTENDANCE_DRAFT_SAVED',
    'ATTENDANCE_REGISTER',
  );
  return attendanceView(scope, user);
}
export function schoolMock(path, options, user) {
  if (user.role !== 'SCHOOL_ADMIN') fail('FORBIDDEN', 'School Admin access is required.', 403);
  const url = new URL(path, 'http://synthetic.invalid');
  const [prefix, resource, id, operation] = url.pathname.split('/').filter(Boolean);
  if (prefix === 'attendance')
    return structuredClone(
      attendanceMock([resource, id, operation], url.searchParams, options, user),
    );
  const { method = 'GET', body = {} } = options;
  if (resource === 'overview') {
    const total = (key, status) =>
      db[key].filter((row) => row.schoolId === user.schoolId && (!status || row.status === status))
        .length;
    const statusCounts = (key, statuses) =>
      Object.fromEntries([
        ...statuses.map((status) => [status, total(key, status)]),
        ['total', total(key)],
      ]);
    const records = db.attendanceRecords.filter(
      (row) => row.dateKey === today() && row.schoolId === user.schoolId,
    );
    return structuredClone({
      activeSession:
        db.sessions.find((row) => row.schoolId === user.schoolId && row.status === 'ACTIVE') ||
        null,
      students: statusCounts('students', ['ACTIVE', 'INACTIVE']),
      teachers: statusCounts('teachers', ['INVITED', 'ACTIVE', 'DISABLED']),
      classes: { ACTIVE: total('classes', 'ACTIVE') },
      attendance: {
        ...counts(records),
        registers: db.registers.filter((row) => row.dateKey === today()).length,
      },
      recentActivity: db.activity.slice(0, 10),
    });
  }
  if (resource === 'enrollments' || (resource === 'students' && operation === 'enrollments')) {
    const transfer = resource === 'enrollments';
    const data = validate(transfer ? transferSchema : enrollmentSchema, body);
    const previous = transfer ? find('enrollments', id, user) : null;
    const student = find('students', transfer ? previous.studentId : id, user);
    const sessionId = transfer ? previous.sessionId : data.sessionId;
    academicScope({ ...data, sessionId }, user);
    if (
      (!transfer && student.status !== 'ACTIVE') ||
      (transfer && (previous.status !== 'ACTIVE' || data.startDate <= previous.startDate))
    )
      conflict();
    if (
      !transfer &&
      db.enrollments.some(
        (row) =>
          row.studentId === student._id &&
          row.sessionId === sessionId &&
          (!row.endDateExclusive || row.endDateExclusive > data.startDate),
      )
    )
      conflict('Overlapping enrollment is not allowed.');
    if (
      data.rollNumber &&
      db.enrollments.some(
        (row) =>
          row.status === 'ACTIVE' &&
          row.classId === data.classId &&
          row.rollNumber === data.rollNumber &&
          row._id !== previous?._id,
      )
    )
      conflict('Roll number is already in use.');
    if (previous)
      Object.assign(previous, {
        status: 'ENDED',
        endDateExclusive: data.startDate,
        endReason: data.endReason,
      });
    const enrollment = newRow({
      ...data,
      sessionId,
      studentId: student._id,
      status: 'ACTIVE',
      endDateExclusive: null,
    });
    db.enrollments.unshift(enrollment);
    audit(transfer ? 'ENROLLMENT_TRANSFERRED' : 'ENROLLMENT_CREATED', 'ENROLLMENT');
    return structuredClone({ enrollment });
  }
  if (!resourceConfig[resource]) fail('NOT_FOUND', 'Mock endpoint not implemented.', 404);
  if (method === 'GET') {
    if (!id) return structuredClone(list(resource, url.searchParams, user));
    const row = find(resource, id, user);
    return structuredClone(
      resource === 'students'
        ? {
            student: row,
            enrollments: db.enrollments.filter(
              (item) => item.studentId === id && item.schoolId === user.schoolId,
            ),
          }
        : { teacher: row },
    );
  }
  const row = id ? find(resource, id, user) : null;
  if (operation === 'reissue-activation') {
    if (row.status !== 'INVITED') conflict();
    audit('ACTIVATION_REISSUED', 'USER');
    return { teacher: structuredClone(row), activation: { delivered: false, mode: 'disabled' } };
  }
  if (operation === 'end') {
    const session = find('sessions', row.sessionId, user);
    if (
      row.status !== 'ACTIVE' ||
      body.endDateExclusive <= row.startDate ||
      body.endDateExclusive > session.endDateExclusive
    )
      conflict();
    Object.assign(row, { status: 'ENDED', endDateExclusive: body.endDateExclusive });
    audit('ASSIGNMENT_ENDED', 'TEACHER_ASSIGNMENT');
    return { assignment: structuredClone(row) };
  }
  if (operation === 'status' || (row && Object.hasOwn(body, 'status'))) {
    const status = body.status;
    if (!resourceConfig[resource].statuses.includes(status) || row.status === status) conflict();
    if (
      resource === 'sessions' &&
      !(
        (row.status === 'PLANNED' && status === 'ACTIVE') ||
        (row.status === 'ACTIVE' && status === 'CLOSED')
      )
    )
      conflict();
    if (
      resource === 'sessions' &&
      status === 'ACTIVE' &&
      db.sessions.some((item) => item.schoolId === user.schoolId && item.status === 'ACTIVE')
    )
      conflict('Only one session can be active.');
    if (
      resource === 'teachers' &&
      !(
        (status === 'DISABLED' && row.status !== 'DISABLED') ||
        (row.status === 'DISABLED' &&
          ((status === 'ACTIVE' && activated.has(id)) ||
            (status === 'INVITED' && !activated.has(id))))
      )
    )
      conflict();
    row.status = status;
  } else {
    const data = validate(row ? editSchema(resource) : resourceConfig[resource].schema, body);
    if (resource === 'sessions' && row && row.status !== 'PLANNED')
      conflict('Only planned sessions can be edited.');
    if (
      ['subjects', 'sessions'].includes(resource) &&
      db[resource].some(
        (item) =>
          item._id !== id &&
          item.schoolId === user.schoolId &&
          item.name.toLowerCase() === data.name.toLowerCase(),
      )
    )
      conflict('Name already exists.');
    if (
      resource === 'teachers' &&
      db.teachers.some(
        (item) => item._id !== id && item.email.toLowerCase() === data.email.toLowerCase(),
      )
    )
      fail('DUPLICATE_ACCOUNT', 'Email already exists.');
    if (
      resource === 'students' &&
      !row &&
      db.students.some(
        (item) =>
          item.schoolId === user.schoolId &&
          item.admissionId.toLowerCase() === data.admissionId.toLowerCase(),
      )
    )
      fail('DUPLICATE_ADMISSION_ID', 'Admission identifier already exists.');
    if (resource === 'classes') {
      const session = find('sessions', row?.sessionId || data.sessionId, user);
      if (!row && session.status === 'CLOSED') conflict();
      data.subjectIds.forEach((subjectId) => {
        if (find('subjects', subjectId, user).status !== 'ACTIVE') conflict();
      });
      if (
        db.classes.some(
          (item) =>
            item._id !== id &&
            item.sessionId === session._id &&
            item.grade.toLowerCase() === data.grade.toLowerCase() &&
            (item.section || '').toLowerCase() === (data.section || '').toLowerCase(),
        )
      )
        conflict('Class and section already exist.');
    }
    if (resource === 'assignments') {
      const { academicClass } = academicScope(data, user);
      if (
        find('teachers', data.teacherId, user).status !== 'ACTIVE' ||
        (data.kind === 'SUBJECT' && !academicClass.subjectIds.includes(data.subjectId))
      )
        conflict();
      data.subjectId = data.kind === 'CLASS' ? null : data.subjectId;
      if (
        db.assignments.some(
          (item) =>
            item.status === 'ACTIVE' &&
            item.classId === data.classId &&
            item.kind === data.kind &&
            item.subjectId === data.subjectId &&
            item.teacherId === data.teacherId,
        )
      )
        conflict('Assignment already exists.');
    }
    if (row) Object.assign(row, data);
    else {
      const created = newRow({
        ...data,
        ...(resource === 'teachers' ? { role: 'TEACHER' } : {}),
        ...(resource === 'students' ? { registeredDate: data.registeredDate || today() } : {}),
        status:
          resource === 'sessions' ? 'PLANNED' : resource === 'teachers' ? 'INVITED' : 'ACTIVE',
      });
      db[resource].unshift(created);
      audit(`${resource.toUpperCase()}_CREATED`, resource.toUpperCase());
      const key = {
        classes: 'class',
        teachers: 'teacher',
        students: 'student',
        subjects: 'subject',
        sessions: 'session',
        assignments: 'assignment',
      }[resource];
      return structuredClone({
        [key]: created,
        ...(resource === 'teachers' ? { activation: { delivered: false, mode: 'disabled' } } : {}),
      });
    }
  }
  audit(`${resource.toUpperCase()}_UPDATED`, resource.toUpperCase());
  return structuredClone({
    [{
      sessions: 'session',
      subjects: 'subject',
      classes: 'class',
      teachers: 'teacher',
      students: 'student',
      assignments: 'assignment',
    }[resource]]: row,
  });
}
