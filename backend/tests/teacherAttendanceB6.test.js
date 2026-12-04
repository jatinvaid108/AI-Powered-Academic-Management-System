import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { AuthError } from '../src/modules/auth/authErrors.js';
import { AttendanceRegister } from '../src/modules/attendance/attendanceRegister.model.js';
import { AttendanceRecord } from '../src/modules/attendance/attendanceRecord.model.js';
import { indexPlan } from '../src/config/indexPlan.js';

const origin = 'http://localhost:5173';
const schoolA = '0123456789abcdef01234567';
const schoolB = 'abcdef0123456789abcdef01';
const teacherId = '111111111111111111111111';
const classId = '222222222222222222222222';
const sessionId = '333333333333333333333333';
const studentId = '444444444444444444444444';
const registerId = '555555555555555555555555';

function repositories() {
  return {
    teacher: {
      dashboard: vi.fn().mockResolvedValue({ activeSession: null, assignedClasses: [] }), classes: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 }), roster: vi.fn().mockResolvedValue({ class: { _id: classId }, enrollments: [] }), students: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 }), studentDetail: vi.fn().mockResolvedValue({ student: { _id: studentId }, enrollment: {} }),
    },
    attendance: {
      roster: vi.fn().mockResolvedValue({ register: null, roster: [], summary: { marked: 0, missing: 0 } }), save: vi.fn().mockResolvedValue({ register: { _id: registerId, status: 'DRAFT', version: 1 }, roster: [] }), correct: vi.fn().mockResolvedValue({ register: { _id: registerId, status: 'SUBMITTED', version: 2 }, roster: [] }), listRegisters: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 }), summary: vi.fn().mockResolvedValue({ present: 0, absent: 0, marked: 0, missing: 0, attendanceRate: null, registers: 0 }),
    },
  };
}
function app({ role = 'TEACHER', schoolId = schoolA, authorizer } = {}) {
  const repos = repositories();
  const authService = { authenticateAccess: async () => { if (!role) throw new AuthError('INVALID_SESSION', 401, 'Authentication required'); return { user: { _id: teacherId, schoolId, role }, session: { csrfTokenDigest: 'ignored' } }; }, validateCsrf: (_auth, _cookie, header) => { if (header !== 'csrf') throw new AuthError('CSRF_FAILED', 403, 'Request could not be verified'); } };
  const instance = createApp({ origin, logger: { info() {}, error() {} }, isDatabaseReady: () => true, authService, teacherRepo: repos.teacher, attendanceRepo: repos.attendance, attendanceAuthorizer: authorizer ?? vi.fn().mockResolvedValue(undefined) });
  return { instance, repos };
}
const mutate = (instance, method, path) => request(instance)[method](path).set('Origin', origin).set('x-csrf-token', 'csrf');
const attendanceQuery = `?sessionId=${sessionId}&classId=${classId}&date=2026-10-01`;
const attendancePayload = { expectedVersion: 0, records: [{ studentId, status: 'PRESENT' }], submit: false };

describe('B6 Teacher Workspace and Attendance APIs', () => {
  it('limits teacher workspace to teachers and derives tenant/teacher scope server-side', async () => {
    for (const [role, status] of [[null, 401], ['SUPER_ADMIN', 403], ['SCHOOL_ADMIN', 403], ['TEACHER', 200]]) expect((await request(app({ role }).instance).get('/api/teacher/classes')).status).toBe(status);
    const { instance, repos } = app();
    expect((await request(instance).get(`/api/teacher/classes?sessionId=${sessionId}&schoolId=${schoolB}`)).status).toBe(400);
    expect((await request(instance).get(`/api/teacher/classes/${classId}/students?date=2026-10-01`)).status).toBe(200);
    expect(repos.teacher.roster).toHaveBeenCalledWith(expect.objectContaining({ schoolId: schoolA, teacherId, classId }));
    expect((await request(instance).get(`/api/teacher/students/${studentId}?sessionId=${sessionId}&classId=${classId}&date=2026-10-01`)).status).toBe(200);
    expect(repos.teacher.studentDetail).toHaveBeenCalledWith(expect.objectContaining({ schoolId: schoolA, teacherId, studentId, sessionId, classId }));
  });

  it('rejects unassigned direct class and student access without disclosing records', async () => {
    const { instance, repos } = app(); repos.teacher.roster.mockResolvedValueOnce({ forbidden: true }); repos.teacher.studentDetail.mockResolvedValueOnce(null);
    expect((await request(instance).get(`/api/teacher/classes/${classId}/students?date=2026-10-01`)).status).toBe(403);
    expect((await request(instance).get(`/api/teacher/students/${studentId}?sessionId=${sessionId}&classId=${classId}`)).status).toBe(403);
    expect((await request(instance).get(`/api/teacher/students/${studentId}?sessionId=${sessionId}`)).status).toBe(400);
  });

  it('requires attendance class responsibility, origin and CSRF for writes', async () => {
    const denySubjectOnly = vi.fn().mockRejectedValue(new AuthError('FORBIDDEN', 403, 'Access denied'));
    const { instance } = app({ authorizer: denySubjectOnly });
    expect((await request(instance).get('/api/attendance/roster' + attendanceQuery)).status).toBe(403);
    expect((await request(instance).post('/api/attendance/registers' + attendanceQuery).send(attendancePayload)).status).toBe(403);
    const allowed = app();
    expect((await mutate(allowed.instance, 'post', '/api/attendance/registers' + attendanceQuery).send({ ...attendancePayload, schoolId: schoolB })).status).toBe(400);
    expect((await mutate(allowed.instance, 'post', '/api/attendance/registers' + attendanceQuery).send(attendancePayload)).status).toBe(201);
    expect(allowed.repos.attendance.save).toHaveBeenCalledWith(expect.objectContaining({ schoolId: schoolA, actorId: teacherId, sessionId, classId, dateKey: '2026-10-01' }));
  });

  it('allows only School Admin to correct submitted registers and handles conflicts', async () => {
    const teacher = app();
    const correction = { expectedVersion: 1, reason: 'Corrected fictional entry', records: [{ studentId, status: 'ABSENT' }] };
    expect((await mutate(teacher.instance, 'post', `/api/attendance/registers/${registerId}/corrections`).send(correction)).status).toBe(403);
    const admin = app({ role: 'SCHOOL_ADMIN' });
    expect((await mutate(admin.instance, 'post', `/api/attendance/registers/${registerId}/corrections`).send(correction)).status).toBe(200);
    admin.repos.attendance.correct.mockResolvedValueOnce({ code: 'VERSION_CONFLICT' });
    expect((await mutate(admin.instance, 'post', `/api/attendance/registers/${registerId}/corrections`).send(correction)).status).toBe(409);
  });

  it('keeps history and summaries school-scoped and requires a scoped teacher query', async () => {
    const teacher = app();
    expect((await request(teacher.instance).get(`/api/attendance/summary?sessionId=${sessionId}&classId=${classId}&fromDate=2026-10-01`)).status).toBe(200);
    expect((await request(teacher.instance).get(`/api/attendance/summary?sessionId=${sessionId}&fromDate=2026-10-01`)).status).toBe(400);
    const admin = app({ role: 'SCHOOL_ADMIN' });
    expect((await request(admin.instance).get(`/api/attendance/registers?schoolId=${schoolB}`)).status).toBe(400);
  });
});

describe('B6 attendance models and offline indexes', () => {
  it('declares tenant-scoped register/record uniqueness and rejects invalid statuses', async () => {
    const id = new mongoose.Types.ObjectId();
    expect(AttendanceRegister.schema.indexes()).toEqual(expect.arrayContaining([expect.arrayContaining([{ schoolId: 1, sessionId: 1, classId: 1, dateKey: 1 }, expect.objectContaining({ unique: true })]) ]));
    expect(AttendanceRecord.schema.indexes()).toEqual(expect.arrayContaining([expect.arrayContaining([{ schoolId: 1, registerId: 1, studentId: 1 }, expect.objectContaining({ unique: true })]), expect.arrayContaining([{ schoolId: 1, sessionId: 1, studentId: 1, dateKey: 1 }, expect.objectContaining({ unique: true })]) ]));
    await expect(new AttendanceRecord({ schoolId: id, sessionId: id, classId: id, registerId: id, studentId: id, enrollmentId: id, dateKey: '2026-10-01', status: 'UNMARKED', markedBy: id }).validate()).rejects.toThrow();
    await expect(new AttendanceRegister({ schoolId: id, sessionId: id, classId: id, dateKey: '2026-10-01', status: 'SUBMITTED', createdBy: id }).validate()).rejects.toThrow();
    expect(indexPlan()).toEqual(expect.arrayContaining([expect.objectContaining({ collection: 'attendanceRegisters' }), expect.objectContaining({ collection: 'attendanceRecords' })]));
  });
});
