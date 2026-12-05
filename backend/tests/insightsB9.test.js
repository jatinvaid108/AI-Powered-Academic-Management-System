import { describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { AuthError } from '../src/modules/auth/authErrors.js';
import { AcademicInsight } from '../src/modules/insights/academicInsight.model.js';
import { attendanceIndicators, observationsFor, performanceIndicators } from '../src/modules/insights/academicIndicators.service.js';
import { AiProviderError, createAiProvider, providerPayload, validateGeneratedText } from '../src/modules/insights/aiProvider.adapter.js';
import { indexPlan } from '../src/config/indexPlan.js';

const origin = 'http://localhost:5173';
const schoolA = '0123456789abcdef01234567'; const schoolB = 'abcdef0123456789abcdef01'; const teacherId = '111111111111111111111111'; const sessionId = '222222222222222222222222'; const classId = '333333333333333333333333'; const subjectId = '444444444444444444444444'; const studentId = '555555555555555555555555'; const insightId = '666666666666666666666666';
const generated = { status: 'GENERATED', items: [{ _id: insightId, schoolId: schoolA, sessionId, classId, studentId, kind: 'PERFORMANCE_TREND', status: 'DRAFT', source: 'AI', indicators: { performance: { change: -12 } } }] };
function app({ role = 'TEACHER', schoolId = schoolA } = {}) {
  const insights = { generate: vi.fn().mockResolvedValue(generated), list: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 }), detail: vi.fn().mockResolvedValue(generated.items[0]), createManualRemark: vi.fn().mockResolvedValue(generated.items[0]), review: vi.fn().mockResolvedValue({ ...generated.items[0], status: 'APPROVED' }) };
  const authService = { authenticateAccess: async () => { if (!role) throw new AuthError('INVALID_SESSION', 401, 'Authentication required'); return { user: { _id: teacherId, schoolId, role }, session: {} }; }, validateCsrf: (_auth, _cookie, header) => { if (header !== 'csrf') throw new AuthError('CSRF_FAILED', 403, 'Request could not be verified'); } };
  const instance = createApp({ origin, logger: { info() {}, error() {} }, isDatabaseReady: () => true, authService, insightsRepo: insights }); return { instance, insights };
}
const mutate = (instance, method, path) => request(instance)[method](path).set('Origin', origin).set('x-csrf-token', 'csrf');
const input = { sessionId, classId, studentId, subjectId };

describe('B9 indicators and provider boundary', () => {
  it('preserves missing data and counts only recorded consecutive absences', () => {
    expect(attendanceIndicators([{ dateKey: '2026-01-01', status: 'PRESENT' }, { dateKey: '2026-01-03', status: 'ABSENT' }, { dateKey: '2026-01-04', status: 'ABSENT' }])).toEqual({ present: 1, marked: 3, rate: 33.33, consecutiveAbsences: 2 });
    expect(attendanceIndicators([]).rate).toBeNull();
    expect(performanceIndicators([{ complete: false, percentage: null }]).change).toBeNull();
  });
  it('does not activate observations without a configured policy and needs adequate evidence', () => {
    const attendance = { marked: 2, rate: 50, consecutiveAbsences: 2 }; const performance = { comparableExaminations: 1, change: -30 };
    expect(observationsFor({ attendance, performance, subjectId, policy: null })).toEqual([]);
    expect(observationsFor({ attendance, performance, subjectId, policy: { version: 'synthetic-v1', rules: { attendanceRateBelow: 75, minimumMarkedDays: 3, performanceChangeAtMost: -10, minimumComparableExaminations: 2 } } })).toEqual([]);
  });
  it('minimizes provider payloads and labels mock output', async () => {
    const payload = providerPayload({ kind: 'PERFORMANCE_TREND', evidence: { performance: { comparableExaminations: 2, latestPercentage: 70, previousPercentage: 82, change: -12, points: [{ examId: 'never-send', percentage: 70 }] } } });
    expect(JSON.stringify(payload)).not.toContain('never-send'); expect(JSON.stringify(payload)).not.toContain(studentId);
    await expect(createAiProvider({ provider: 'disabled' }).generate({})).rejects.toMatchObject({ code: 'AI_DISABLED' });
    await expect(createAiProvider({ provider: 'mock' }).generate({ kind: 'PERFORMANCE_TREND', evidence: { performance: payload.performance } })).resolves.toMatchObject({ text: expect.any(String) });
    await expect(createAiProvider({ provider: 'mock' }).generate({ kind: 'REMARK', evidence: { performance: payload.performance } })).resolves.toMatchObject({ text: expect.stringContaining('academic indicators') });
    expect(() => validateGeneratedText('This predicts intelligence.', 500)).toThrow('AI provider returned an invalid response');
  });
});

describe('B9 insight API boundaries', () => {
  it('derives school scope and protects generation/review with authentication, origin and CSRF', async () => {
    expect((await request(app({ role: null }).instance).get('/api/insights')).status).toBe(401);
    expect((await request(app({ role: 'SUPER_ADMIN' }).instance).get('/api/insights')).status).toBe(403);
    const { instance, insights } = app();
    expect((await request(instance).post('/api/insights/generate').send(input)).status).toBe(403);
    expect((await mutate(instance, 'post', '/api/insights/generate').send({ ...input, schoolId: schoolB })).status).toBe(400);
    expect((await mutate(instance, 'post', '/api/insights/generate').send(input)).status).toBe(201);
    expect(insights.generate).toHaveBeenCalledWith(expect.objectContaining({ schoolId: schoolA, filters: input }));
    expect((await mutate(instance, 'patch', `/api/insights/${insightId}/review`).send({ action: 'APPROVE', text: 'Reviewed wording.' })).status).toBe(200);
  });
  it('declares academic insight indexes in the controlled plan', async () => {
    expect(AcademicInsight.schema.indexes()).toEqual(expect.arrayContaining([expect.arrayContaining([{ schoolId: 1, sessionId: 1, scopeType: 1, status: 1, createdAt: -1 }, expect.any(Object)]), expect.arrayContaining([{ schoolId: 1, inputFingerprint: 1 }, expect.objectContaining({ unique: true })]) ]));
    expect(indexPlan()).toEqual(expect.arrayContaining([expect.objectContaining({ collection: 'academicInsights' })]));
    const objectId = new mongoose.Types.ObjectId();
    await expect(new AcademicInsight({ schoolId: objectId, sessionId: objectId, scopeType: 'STUDENT', studentId: objectId, classId: objectId, kind: 'REMARK', indicators: {}, ruleVersion: 'test', inputFingerprint: 'a'.repeat(64), sourceRevisions: [{ source: 'POLICY', revision: 'test' }], source: 'MANUAL', generatedBy: objectId, status: 'APPROVED' }).validate()).rejects.toThrow();
  });
  it('returns a safe service response if the provider adapter fails', async () => {
    const { instance, insights } = app(); insights.generate.mockRejectedValueOnce(new AiProviderError('AI_TIMEOUT', 'provider internals must not leak'));
    const response = await mutate(instance, 'post', '/api/insights/generate').send(input);
    expect(response.status).toBe(503); expect(response.body.error).toEqual({ code: 'AI_TIMEOUT', message: 'AI generation is currently unavailable' });
  });
});
