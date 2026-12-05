import { describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { AuthError } from '../src/modules/auth/authErrors.js';
import { Examination } from '../src/modules/examinations/examination.model.js';
import { Mark } from '../src/modules/examinations/mark.model.js';
import { calculateResult } from '../src/modules/examinations/resultCalculation.service.js';
import { indexPlan } from '../src/config/indexPlan.js';

const origin = 'http://localhost:5173';
const schoolA = '0123456789abcdef01234567';
const schoolB = 'abcdef0123456789abcdef01';
const teacherId = '111111111111111111111111';
const sessionId = '222222222222222222222222';
const classId = '333333333333333333333333';
const subjectId = '444444444444444444444444';
const studentId = '555555555555555555555555';
const examId = '666666666666666666666666';
const markId = '777777777777777777777777';

function repositories() {
  return { examination: {
    list: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 }),
    create: vi.fn().mockResolvedValue({ _id: examId, status: 'DRAFT', version: 0 }),
    view: vi.fn().mockResolvedValue({ _id: examId, status: 'OPEN' }),
    update: vi.fn().mockResolvedValue({ _id: examId, status: 'DRAFT', version: 1 }),
    transition: vi.fn().mockResolvedValue({ _id: examId, status: 'REVIEW', version: 2 }),
    reopen: vi.fn().mockResolvedValue({ _id: examId, status: 'OPEN', version: 3 }),
    subjectRoster: vi.fn().mockResolvedValue({ roster: [] }),
    saveMarks: vi.fn().mockResolvedValue({ examinationVersion: 2, marks: [{ _id: markId, score: 0, status: 'SUBMITTED' }] }),
    correctMark: vi.fn().mockResolvedValue({ _id: markId, score: 50, status: 'SUBMITTED', version: 1 }),
    results: vi.fn().mockResolvedValue({ examination: { _id: examId }, items: [] }),
  } };
}
function app({ role = 'TEACHER', schoolId = schoolA } = {}) {
  const repos = repositories();
  const authService = { authenticateAccess: async () => { if (!role) throw new AuthError('INVALID_SESSION', 401, 'Authentication required'); return { user: { _id: teacherId, schoolId, role }, session: { csrfTokenDigest: 'ignored' } }; }, validateCsrf: (_auth, _cookie, header) => { if (header !== 'csrf') throw new AuthError('CSRF_FAILED', 403, 'Request could not be verified'); } };
  return { repos, instance: createApp({ origin, logger: { info() {}, error() {} }, isDatabaseReady: () => true, authService, examinationRepo: repos.examination }) };
}
const mutate = (instance, method, path) => request(instance)[method](path).set('Origin', origin).set('x-csrf-token', 'csrf');
const configuration = { name: 'Term 1', sessionId, classConfigs: [{ classId, subjects: [{ subjectId, maxMarks: 100, examDate: '2026-10-01' }] }] };

describe('B7 examination and marks APIs', () => {
  it('derives the school scope and limits academic routes to School Admin and Teacher', async () => {
    for (const [role, status] of [[null, 401], ['SUPER_ADMIN', 403], ['SCHOOL_ADMIN', 200], ['TEACHER', 200]]) expect((await request(app({ role }).instance).get('/api/examinations')).status).toBe(status);
    const { instance, repos } = app();
    expect((await request(instance).get(`/api/examinations?schoolId=${schoolB}`)).status).toBe(400);
    expect((await request(instance).get('/api/examinations')).status).toBe(200);
    expect(repos.examination.list).toHaveBeenCalledWith(expect.objectContaining({ schoolId: schoolA, auth: expect.any(Object) }));
  });

  it('allows only School Admin to configure and transition examinations and enforces CSRF for writes', async () => {
    const teacher = app();
    expect((await mutate(teacher.instance, 'post', '/api/examinations').send(configuration)).status).toBe(403);
    const admin = app({ role: 'SCHOOL_ADMIN' });
    expect((await request(admin.instance).post('/api/examinations').send(configuration)).status).toBe(403);
    expect((await mutate(admin.instance, 'post', '/api/examinations').send({ ...configuration, schoolId: schoolB })).status).toBe(400);
    expect((await mutate(admin.instance, 'post', '/api/examinations').send(configuration)).status).toBe(201);
    expect(admin.repos.examination.create).toHaveBeenCalledWith(expect.objectContaining({ schoolId: schoolA, data: configuration }));
    expect((await mutate(admin.instance, 'patch', `/api/examinations/${examId}/status`).send({ status: 'REVIEW', expectedVersion: 1 })).status).toBe(200);
  });

  it('permits teacher subject entry only through validated scoped marks payloads', async () => {
    const { instance, repos } = app();
    const body = { sessionId, classId, subjectId, marks: [{ studentId, score: 0, expectedVersion: 0, submit: true }] };
    expect((await mutate(instance, 'put', `/api/examinations/${examId}/marks`).send(body)).status).toBe(200);
    expect(repos.examination.saveMarks).toHaveBeenCalledWith(expect.objectContaining({ schoolId: schoolA, actorId: teacherId, examId, data: { ...body, marks: [{ ...body.marks[0], absent: false }] } }));
    expect((await mutate(instance, 'put', `/api/examinations/${examId}/marks`).send({ ...body, marks: [{ studentId, score: -1, expectedVersion: 0 }] })).status).toBe(400);
    expect((await mutate(instance, 'put', `/api/examinations/${examId}/marks`).send({ ...body, marks: [{ studentId, score: Infinity, expectedVersion: 0 }] })).status).toBe(400);
    expect((await mutate(instance, 'post', `/api/examinations/${examId}/marks/${markId}/corrections`).send({ expectedVersion: 0, score: 80, reason: 'Synthetic correction' })).status).toBe(403);
  });

  it('maps repository conflicts without falsely reporting a completed batch or finalization', async () => {
    const admin = app({ role: 'SCHOOL_ADMIN' });
    admin.repos.examination.saveMarks.mockResolvedValueOnce({ code: 'VERSION_CONFLICT' });
    const body = { sessionId, classId, subjectId, marks: [{ studentId, score: 100, expectedVersion: 0 }] };
    expect((await mutate(admin.instance, 'put', `/api/examinations/${examId}/marks`).send(body)).status).toBe(409);
    admin.repos.examination.transition.mockResolvedValueOnce({ code: 'INCOMPLETE_RESULTS', completeness: { complete: false } });
    expect((await mutate(admin.instance, 'patch', `/api/examinations/${examId}/status`).send({ status: 'FINALIZED', expectedVersion: 2 })).status).toBe(409);
  });
});

describe('B7 models and deterministic result calculation', () => {
  it('declares tenant-scoped uniqueness and rejects invalid configuration and marks', async () => {
    const id = new mongoose.Types.ObjectId();
    expect(Examination.schema.indexes()).toEqual(expect.arrayContaining([expect.arrayContaining([{ schoolId: 1, sessionId: 1, nameKey: 1 }, expect.objectContaining({ unique: true })]) ]));
    expect(Mark.schema.indexes()).toEqual(expect.arrayContaining([expect.arrayContaining([{ schoolId: 1, examId: 1, studentId: 1, subjectId: 1 }, expect.objectContaining({ unique: true })]) ]));
    await expect(new Examination({ schoolId: id, sessionId: id, name: 'T', nameKey: 't', classConfigs: [{ classId: id, subjects: [{ subjectId: id, maxMarks: 0 }] }], createdBy: id }).validate()).rejects.toThrow();
    await expect(new Mark({ schoolId: id, sessionId: id, classId: id, examId: id, studentId: id, enrollmentId: id, subjectId: id, score: -1, maxMarksAtEntry: 100, enteredBy: id, updatedBy: id }).validate()).rejects.toThrow();
    expect(indexPlan()).toEqual(expect.arrayContaining([expect.objectContaining({ collection: 'examinations' }), expect.objectContaining({ collection: 'marks' })]));
  });

  it('keeps zero distinct from missing marks and calculates policy-governed totals', () => {
    const config = { subjects: [{ subjectId: 'math', maxMarks: 100 }, { subjectId: 'science', maxMarks: 50 }] };
    const complete = calculateResult({ config, studentId: 'student', marks: [{ studentId: 'student', subjectId: 'math', score: 82, status: 'SUBMITTED' }, { studentId: 'student', subjectId: 'science', score: 40, status: 'SUBMITTED' }] });
    expect(complete).toMatchObject({ complete: true, totals: { obtained: '122', maximum: '150', percentage: 81.33 }, grade: 'A', passStatus: 'PASS' });
    const incomplete = calculateResult({ config, studentId: 'student', marks: [{ studentId: 'student', subjectId: 'math', score: 0, status: 'SUBMITTED' }] });
    expect(incomplete.subjects[0].score).toBe(0);
    expect(incomplete.subjects[1].status).toBe('MISSING');
    expect(incomplete.complete).toBe(false);
    expect(incomplete.totals.percentage).toBeNull();
  });
});
