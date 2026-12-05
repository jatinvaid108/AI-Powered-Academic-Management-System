import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { AuthError } from '../src/modules/auth/authErrors.js';
import { AcademicSession } from '../src/modules/academic/academicSession.model.js';
import { AcademicClass } from '../src/modules/academic/class.model.js';
import { Subject } from '../src/modules/academic/subject.model.js';
import { TeacherAssignment } from '../src/modules/academic/teacherAssignment.model.js';
import { Student } from '../src/modules/students/student.model.js';
import { Enrollment } from '../src/modules/students/enrollment.model.js';
import { indexPlan } from '../src/config/indexPlan.js';
import { activeAssignmentFilter } from '../src/modules/academic/teacherAssignment.authorization.js';

const origin = 'http://localhost:5173';
const schoolA = '0123456789abcdef01234567';
const schoolB = 'abcdef0123456789abcdef01';
const recordId = '111111111111111111111111';
const relatedId = '222222222222222222222222';

function repository() {
  return {
    dashboard: vi.fn().mockResolvedValue({ activeSession: null }),
    listSessions: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 }), createSession: vi.fn().mockResolvedValue({ _id: recordId, status: 'PLANNED' }), updateSession: vi.fn().mockResolvedValue({ _id: recordId }), setSessionStatus: vi.fn().mockResolvedValue({ _id: recordId, status: 'ACTIVE' }),
    listSubjects: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 }), createSubject: vi.fn().mockResolvedValue({ _id: recordId, name: 'Maths' }), updateSubject: vi.fn().mockResolvedValue({ _id: recordId }),
    listClasses: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 }), createClass: vi.fn().mockResolvedValue({ _id: recordId }), updateClass: vi.fn().mockResolvedValue({ _id: recordId }),
    listTeachers: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 }), teacher: vi.fn().mockResolvedValue({ _id: recordId, role: 'TEACHER' }), createTeacher: vi.fn().mockResolvedValue({ _id: recordId, name: 'Demo Teacher', email: 'teacher@example.invalid', role: 'TEACHER' }), updateTeacher: vi.fn().mockResolvedValue({ _id: recordId, role: 'TEACHER' }), reissueTeacherActivation: vi.fn().mockResolvedValue({ _id: recordId, name: 'Demo Teacher', email: 'teacher@example.invalid', role: 'TEACHER' }), setTeacherStatus: vi.fn().mockResolvedValue({ _id: recordId, status: 'DISABLED' }),
    listStudents: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 }), studentDetail: vi.fn().mockResolvedValue({ student: { _id: recordId }, enrollments: [] }), createStudent: vi.fn().mockResolvedValue({ _id: recordId }), updateStudent: vi.fn().mockResolvedValue({ _id: recordId }), createEnrollment: vi.fn().mockResolvedValue({ _id: recordId }), transferEnrollment: vi.fn().mockResolvedValue({ _id: recordId }),
    listAssignments: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 }), createAssignment: vi.fn().mockResolvedValue({ _id: recordId }), endAssignment: vi.fn().mockResolvedValue({ _id: recordId, status: 'ENDED' }),
  };
}
function app({ role = 'SCHOOL_ADMIN', schoolId = schoolA, repo = repository(), activationDelivery } = {}) {
  const authService = { authenticateAccess: async () => { if (!role) throw new AuthError('INVALID_SESSION', 401, 'Authentication required'); return { user: { _id: recordId, role, schoolId }, session: { csrfTokenDigest: 'ignored' } }; }, validateCsrf: (_auth, _cookie, header) => { if (header !== 'csrf') throw new AuthError('CSRF_FAILED', 403, 'Request could not be verified'); } };
  return { instance: createApp({ origin, logger: { info() {}, error() {} }, isDatabaseReady: () => true, authService, adminRepo: repo, activationDelivery }), repo };
}
function mutation(instance, method, path) { return request(instance)[method](path).set('Origin', origin).set('x-csrf-token', 'csrf'); }

describe('B5 School Admin APIs', () => {
  it('allows only authenticated School Admins and rejects malformed, CSRF-less mutations', async () => {
    for (const [role, expected] of [[null, 401], ['SUPER_ADMIN', 403], ['TEACHER', 403], ['SCHOOL_ADMIN', 200]]) expect((await request(app({ role }).instance).get('/api/admin/overview')).status).toBe(expected);
    const { instance } = app();
    expect((await request(instance).post('/api/admin/sessions').send({ name: '2026-27', startDate: '2026-04-01', endDateExclusive: '2027-04-01' })).status).toBe(403);
    expect((await mutation(instance, 'post', '/api/admin/sessions').send({ name: '2026-27', startDate: '2026-02-30', endDateExclusive: '2027-04-01' })).status).toBe(400);
    expect((await mutation(instance, 'post', '/api/admin/sessions').send({ name: '2026-27', startDate: '2026-04-01', endDateExclusive: '2027-04-01', schoolId: schoolB })).status).toBe(400);
  });

  it('derives school scope for dashboard and academic-structure APIs', async () => {
    const { instance, repo } = app();
    expect((await request(instance).get('/api/admin/overview')).status).toBe(200);
    expect(repo.dashboard).toHaveBeenCalledWith(schoolA);
    expect((await mutation(instance, 'post', '/api/admin/sessions').send({ name: '2026-27', startDate: '2026-04-01', endDateExclusive: '2027-04-01' })).status).toBe(201);
    expect(repo.createSession).toHaveBeenCalledWith(expect.objectContaining({ schoolId: schoolA, actorId: recordId }));
    expect((await mutation(instance, 'post', '/api/admin/subjects').send({ name: ' Mathematics ', code: ' MATH ' })).status).toBe(201);
    expect((await mutation(instance, 'post', '/api/admin/classes').send({ sessionId: relatedId, grade: '10', section: 'A', subjectIds: [recordId] })).status).toBe(201);
    expect(repo.createClass).toHaveBeenCalledWith(expect.objectContaining({ schoolId: schoolA, data: expect.objectContaining({ sessionId: relatedId, subjectIds: [recordId] }) }));
    expect((await request(instance).get('/api/admin/classes?sessionId=bad')).status).toBe(400);
  });

  it('provisions teachers without exposing activation secrets and limits account transitions', async () => {
    const deliveries = [];
    const { instance, repo } = app({ activationDelivery: { async sendActivation(message) { deliveries.push(message); return { delivered: false, mode: 'test' }; } } });
    const created = await mutation(instance, 'post', '/api/admin/teachers').send({ name: 'Demo Teacher', email: 'teacher@example.invalid' });
    expect(created.status).toBe(201);
    expect(created.body.activation).toEqual({ delivered: false, mode: 'test', acceptedByProvider: false, deliveryStatus: 'not_sent_or_unavailable' });
    expect(JSON.stringify(created.body)).not.toContain(deliveries[0].token);
    expect(repo.createTeacher).toHaveBeenCalledWith(expect.objectContaining({ schoolId: schoolA, activationTokenDigest: expect.stringMatching(/^[a-f0-9]{64}$/) }));
    expect((await mutation(instance, 'patch', `/api/admin/teachers/${recordId}/status`).send({ status: 'ACTIVE' })).status).toBe(200);
    expect(repo.setTeacherStatus).toHaveBeenCalledWith(expect.objectContaining({ schoolId: schoolA, id: recordId, status: 'ACTIVE' }));
    repo.setTeacherStatus.mockResolvedValueOnce(null);
    expect((await mutation(instance, 'patch', `/api/admin/teachers/${recordId}/status`).send({ status: 'ACTIVE' })).status).toBe(409);
  });

  it('keeps student enrollment and transfer requests school-scoped and rejects bad relationships', async () => {
    const { instance, repo } = app();
    expect((await mutation(instance, 'post', '/api/admin/students').send({ admissionId: 'DEMO-STU-001', name: 'Demo Student 01', registeredDate: '2026-04-01' })).status).toBe(201);
    expect((await mutation(instance, 'post', `/api/admin/students/${recordId}/enrollments`).send({ sessionId: relatedId, classId: recordId, startDate: '2026-04-01', rollNumber: '1' })).status).toBe(201);
    expect(repo.createEnrollment).toHaveBeenCalledWith(expect.objectContaining({ schoolId: schoolA, studentId: recordId }));
    expect((await mutation(instance, 'post', `/api/admin/enrollments/${recordId}/transfer`).send({ classId: relatedId, startDate: '2026-05-01' })).status).toBe(201);
    repo.transferEnrollment.mockResolvedValueOnce(null);
    expect((await mutation(instance, 'post', `/api/admin/enrollments/${recordId}/transfer`).send({ classId: relatedId, startDate: '2026-05-01' })).status).toBe(409);
    expect((await request(instance).get('/api/admin/students?schoolId=' + schoolB)).status).toBe(400);
  });

  it('creates and ends only valid assignment responsibility shapes', async () => {
    const { instance, repo } = app();
    const invalidAssignment = { sessionId: relatedId, classId: recordId, teacherId: recordId, kind: 'CLASS', subjectId: relatedId, startDate: '2026-04-01' };
    expect((await mutation(instance, 'post', '/api/admin/assignments').send(invalidAssignment)).status).toBe(400);
    const validAssignment = { ...invalidAssignment, subjectId: null };
    expect((await mutation(instance, 'post', '/api/admin/assignments').send(validAssignment)).status).toBe(201);
    expect(repo.createAssignment).toHaveBeenCalledWith(expect.objectContaining({ schoolId: schoolA, data: validAssignment }));
    expect((await mutation(instance, 'patch', `/api/admin/assignments/${recordId}/end`).send({ endDateExclusive: '2026-06-01' })).status).toBe(200);
  });
});

describe('B5 models and offline indexes', () => {
  const id = new mongoose.Types.ObjectId();
  it('defines tenant-scoped unique indexes and lifecycle validation', async () => {
    expect(AcademicSession.schema.indexes()).toEqual(expect.arrayContaining([expect.arrayContaining([{ schoolId: 1, nameKey: 1 }, expect.objectContaining({ unique: true })]) ]));
    expect(AcademicClass.schema.indexes()).toEqual(expect.arrayContaining([expect.arrayContaining([{ schoolId: 1, sessionId: 1, gradeKey: 1, sectionKey: 1 }, expect.objectContaining({ unique: true })]) ]));
    expect(Subject.schema.indexes()).toEqual(expect.arrayContaining([expect.arrayContaining([{ schoolId: 1, nameKey: 1 }, expect.objectContaining({ unique: true })]) ]));
    expect(Student.schema.indexes()).toEqual(expect.arrayContaining([expect.arrayContaining([{ schoolId: 1, admissionKey: 1 }, expect.objectContaining({ unique: true })]) ]));
    expect(Enrollment.schema.indexes()).toEqual(expect.arrayContaining([expect.arrayContaining([{ schoolId: 1, studentId: 1, sessionId: 1 }, expect.objectContaining({ unique: true, partialFilterExpression: { status: 'ACTIVE' } })]) ]));
    await expect(new AcademicSession({ schoolId: id, name: 'Invalid', nameKey: 'invalid', startDate: '2027-04-01', endDateExclusive: '2026-04-01', status: 'PLANNED' }).validate()).rejects.toThrow();
    await expect(new TeacherAssignment({ schoolId: id, sessionId: id, classId: id, teacherId: id, kind: 'SUBJECT', subjectId: null, startDate: '2026-04-01', status: 'ACTIVE', createdBy: id }).validate()).rejects.toThrow();
    await expect(new Enrollment({ schoolId: id, studentId: id, sessionId: id, classId: id, startDate: '2026-04-01', status: 'ENDED', createdBy: id }).validate()).rejects.toThrow();
    expect(indexPlan()).toEqual(expect.arrayContaining([expect.objectContaining({ collection: 'teacherAssignments' }), expect.objectContaining({ collection: 'students' }), expect.objectContaining({ collection: 'enrollments' })]));
    expect(activeAssignmentFilter({ schoolId: 'school', teacherId: 'teacher', sessionId: 'session', classId: 'class', dateKey: '2026-04-01' })).toEqual(expect.objectContaining({ schoolId: 'school', teacherId: 'teacher', sessionId: 'session', classId: 'class', status: 'ACTIVE', startDate: { $lte: '2026-04-01' } }));
  });
});
