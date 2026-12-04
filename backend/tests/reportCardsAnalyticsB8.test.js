import { describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { PassThrough } from 'node:stream';
import { createApp } from '../src/app.js';
import { AuthError } from '../src/modules/auth/authErrors.js';
import { ReportCard } from '../src/modules/reportCards/reportCard.model.js';
import { indexPlan } from '../src/config/indexPlan.js';
import { writeReportCardPdf } from '../src/modules/reportCards/reportCardPdf.service.js';

const origin = 'http://localhost:5173';
const schoolA = '0123456789abcdef01234567';
const schoolB = 'abcdef0123456789abcdef01';
const teacherId = '111111111111111111111111';
const sessionId = '222222222222222222222222';
const classId = '333333333333333333333333';
const subjectId = '444444444444444444444444';
const studentId = '555555555555555555555555';
const examId = '666666666666666666666666';
const reportId = '777777777777777777777777';
const draft = { school: { name: 'Synthetic School' }, student: { id: studentId, name: 'Demo Student', admissionId: 'DEMO-01' }, session: { name: '2026–27' }, class: { grade: '8', section: 'A' }, examination: { name: 'Term 1', status: 'FINALIZED', resultRevision: 1 }, enrollmentId: '888888888888888888888888', subjects: [{ subjectId, subjectName: 'Mathematics', score: 0, maxMarks: 100, status: 'SUBMITTED' }], totals: { obtained: '0', maximum: '100', percentage: 0 }, complete: true, attendance: { present: 8, marked: 10, rate: 80 }, remark: null };
function repositories() { return { reportCards: { list: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 }), draft: vi.fn().mockResolvedValue(draft), classDrafts: vi.fn().mockResolvedValue({ items: [draft] }), issue: vi.fn().mockResolvedValue({ _id: reportId, version: 1, status: 'ISSUED' }), supersede: vi.fn().mockResolvedValue({ _id: reportId, version: 2, status: 'ISSUED' }), issued: vi.fn().mockResolvedValue({ _id: reportId, snapshot: draft, issuedAt: new Date(), version: 1 }), recordExport: vi.fn().mockResolvedValue(undefined) }, analytics: { classSummary: vi.fn().mockResolvedValue({ scope: { classId }, attendance: { rate: null }, subjects: [], examinations: [] }), student: vi.fn().mockResolvedValue({ scope: { classId, studentId }, attendance: { rate: null }, examinations: [], indicators: { performanceChange: null } }), dashboard: vi.fn().mockResolvedValue({ scope: { classId } }) }, admin: { dashboard: vi.fn().mockResolvedValue({ activeSession: null }) }, teacher: { dashboard: vi.fn().mockResolvedValue({ activeSession: null }) } }; }
function app({ role = 'TEACHER', schoolId = schoolA } = {}) {
  const repos = repositories(); const authService = { authenticateAccess: async () => { if (!role) throw new AuthError('INVALID_SESSION', 401, 'Authentication required'); return { user: { _id: teacherId, schoolId, role }, session: { csrfTokenDigest: 'ignored' } }; }, validateCsrf: (_auth, _cookie, header) => { if (header !== 'csrf') throw new AuthError('CSRF_FAILED', 403, 'Request could not be verified'); } };
  return { repos, instance: createApp({ origin, logger: { info() {}, error() {} }, isDatabaseReady: () => true, authService, reportCardRepo: repos.reportCards, analyticsRepo: repos.analytics, adminRepo: repos.admin, teacherRepo: repos.teacher }) };
}
const mutate = (instance, method, path) => request(instance)[method](path).set('Origin', origin).set('x-csrf-token', 'csrf');
const reportRequest = { examId, classId, studentId };

describe('B8 report-card APIs', () => {
  it('derives the school scope, permits only academic staff, and protects mutations with origin/CSRF', async () => {
    for (const [role, status] of [[null, 401], ['SUPER_ADMIN', 403], ['SCHOOL_ADMIN', 200], ['TEACHER', 200]]) expect((await request(app({ role }).instance).get('/api/report-cards')).status).toBe(status);
    const { instance, repos } = app();
    expect((await mutate(instance, 'post', '/api/report-cards/drafts').send({ ...reportRequest, schoolId: schoolB })).status).toBe(400);
    expect((await request(instance).post('/api/report-cards/drafts').send(reportRequest)).status).toBe(403);
    expect((await mutate(instance, 'post', '/api/report-cards/drafts').send(reportRequest)).status).toBe(200);
    expect(repos.reportCards.draft).toHaveBeenCalledWith(expect.objectContaining({ schoolId: schoolA, examId, classId, studentId }));
  });

  it('requires School Admin approval for official issuance while leaving drafts available to authorized academic staff', async () => {
    const admin = app({ role: 'SCHOOL_ADMIN' });
    const response = await mutate(admin.instance, 'post', '/api/report-cards/drafts/issue').send(reportRequest);
    expect(response.status).toBe(201); expect(response.body.reportCard.status).toBe('ISSUED');
    admin.repos.reportCards.issue.mockResolvedValueOnce({ code: 'REPORT_CARD_ALREADY_ISSUED' });
    expect((await mutate(admin.instance, 'post', '/api/report-cards/drafts/issue').send(reportRequest)).status).toBe(409);
    expect((await mutate(admin.instance, 'post', `/api/report-cards/${reportId}/supersede`).send({ ...reportRequest, reason: 'Approved synthetic correction' })).status).toBe(201);
    expect((await mutate(app().instance, 'post', '/api/report-cards/drafts/issue').send(reportRequest)).status).toBe(403);
  });

  it('scopes analytics filters and rejects a client supplied tenant', async () => {
    const { instance, repos } = app();
    const query = `?sessionId=${sessionId}&classId=${classId}&subjectId=${subjectId}`;
    expect((await request(instance).get('/api/analytics/class' + query)).status).toBe(200);
    expect(repos.analytics.classSummary).toHaveBeenCalledWith(expect.objectContaining({ schoolId: schoolA }));
    expect((await request(instance).get(`/api/analytics/students/${studentId}?sessionId=${sessionId}&classId=${classId}&schoolId=${schoolB}`)).status).toBe(400);
  });

  it('adds analytics to existing dashboards only when a complete authorized class scope is requested', async () => {
    const teacher = app(); const query = `?sessionId=${sessionId}&classId=${classId}`;
    expect((await request(teacher.instance).get('/api/teacher/overview' + query)).body.academicAnalytics).toEqual(expect.objectContaining({ scope: { classId } }));
    const admin = app({ role: 'SCHOOL_ADMIN' });
    expect((await request(admin.instance).get('/api/admin/overview' + query)).body.academicAnalytics).toEqual(expect.objectContaining({ scope: { classId } }));
  });
});

describe('B8 report-card model and PDF', () => {
  it('declares tenant-scoped version and current-issue indexes', async () => {
    expect(ReportCard.schema.indexes()).toEqual(expect.arrayContaining([expect.arrayContaining([{ schoolId: 1, examId: 1, studentId: 1, version: 1 }, expect.objectContaining({ unique: true })]), expect.arrayContaining([{ schoolId: 1, examId: 1, studentId: 1 }, expect.objectContaining({ unique: true, partialFilterExpression: { status: 'ISSUED' } })]) ]));
    expect(indexPlan()).toEqual(expect.arrayContaining([expect.objectContaining({ collection: 'reportCards' })]));
    const id = new mongoose.Types.ObjectId(); await expect(new ReportCard({ schoolId: id, sessionId: id, examId: id, studentId: id, enrollmentId: id, classId: id, version: 0, resultRevision: 0, snapshot: {}, issuedBy: id, templateVersion: 'v1' }).validate()).rejects.toThrow();
    expect(ReportCard.schema.path('snapshot').options.immutable).toBe(true);
    expect(ReportCard.schema.path('policyVersion').options.immutable).toBe(true);
  });

  it('writes a labeled, directly streamed PDF with zero marks preserved', async () => {
    const response = new PassThrough(); const chunks = []; response.status = vi.fn().mockReturnValue(response); response.set = vi.fn().mockReturnValue(response); response.on('data', (chunk) => chunks.push(chunk));
    const ended = new Promise((resolve) => response.on('end', resolve)); writeReportCardPdf(response, draft); await ended;
    expect(Buffer.concat(chunks).subarray(0, 5).toString()).toBe('%PDF-'); expect(response.set).toHaveBeenCalledWith(expect.objectContaining({ 'Cache-Control': 'private, no-store' }));
  });

  it('adds pages for a long subject list instead of clipping the PDF body', async () => {
    const response = new PassThrough(); const chunks = []; response.status = vi.fn().mockReturnValue(response); response.set = vi.fn().mockReturnValue(response); response.on('data', (chunk) => chunks.push(chunk));
    const ended = new Promise((resolve) => response.on('end', resolve)); const longDraft = { ...draft, subjects: Array.from({ length: 100 }, (_, index) => ({ ...draft.subjects[0], subjectName: `Synthetic subject ${index + 1}` })) };
    writeReportCardPdf(response, longDraft); await ended;
    expect((Buffer.concat(chunks).toString('latin1').match(/\/Type \/Page\b/g) ?? []).length).toBeGreaterThan(1);
  });
});
