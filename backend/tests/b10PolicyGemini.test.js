import { describe, expect, it, vi } from 'vitest';
import { defaultAcademicPolicy, gradeFor } from '../src/modules/academic/academicPolicy.js';
import { calculateResult } from '../src/modules/examinations/resultCalculation.service.js';
import { attendanceIndicators, observationsFor } from '../src/modules/insights/academicIndicators.service.js';
import { AiProviderError, createAiProvider, geminiRequestBody } from '../src/modules/insights/aiProvider.adapter.js';
import { loadInsightPolicy } from '../src/modules/insights/insightPolicy.js';
import { marksWrite } from '../src/modules/examinations/examination.validation.js';
import { Mark } from '../src/modules/examinations/mark.model.js';

describe('B10.1 academic policy', () => {
  it('accepts valid hundredths without floating-point artifacts and rejects extra precision', async () => {
    const id = '507f1f77bcf86cd799439011';
    const input = (score) => ({ sessionId: id, classId: id, subjectId: id, marks: [{ studentId: id, score, expectedVersion: 0 }] });
    expect(marksWrite.safeParse(input(0.29)).success).toBe(true);
    expect(marksWrite.safeParse(input(0.291)).success).toBe(false);
    const mark = (score) => new Mark({ schoolId: id, sessionId: id, classId: id, examId: id, studentId: id, enrollmentId: id, subjectId: id, score, maxMarksAtEntry: 100, enteredBy: id, updatedBy: id });
    await expect(mark(0.29).validate()).resolves.toBeUndefined();
    await expect(mark(0.291).validate()).rejects.toMatchObject({ errors: { score: expect.anything() } });
  });
  it('uses approved grade boundaries, subject failure, unrounded decisions and two-decimal display values', () => {
    expect(gradeFor(90)).toBe('A+'); expect(gradeFor(89.999)).toBe('A'); expect(gradeFor(33)).toBe('D'); expect(gradeFor(32.999)).toBe('F');
    const result = calculateResult({
      config: { subjects: [{ subjectId: 'one', maxMarks: 100 }, { subjectId: 'two', maxMarks: 100 }] }, studentId: 'student',
      marks: [{ studentId: 'student', subjectId: 'one', score: 90, status: 'SUBMITTED' }, { studentId: 'student', subjectId: 'two', score: 32.99, status: 'SUBMITTED' }],
    });
    expect(result.totals.percentage).toBe(61.5);
    expect(result.grade).toBe('B');
    expect(result.passStatus).toBe('FAIL');
    expect(result.subjects[1]).toMatchObject({ percentage: 32.99, grade: 'F', passStatus: 'FAIL' });
    expect(result.policyVersion).toBe(defaultAcademicPolicy.version);
  });

  it('keeps missing marks incomplete and an explicit examination absence distinct from a non-absent zero', () => {
    const config = { subjects: [{ subjectId: 'one', maxMarks: 50 }, { subjectId: 'two', maxMarks: 50 }] };
    const incomplete = calculateResult({ config, studentId: 'student', marks: [{ studentId: 'student', subjectId: 'one', score: 0, status: 'SUBMITTED', absence: false }] });
    expect(incomplete).toMatchObject({ complete: false, passStatus: 'INCOMPLETE', totals: { percentage: null } });
    const absent = calculateResult({ config, studentId: 'student', marks: [{ studentId: 'student', subjectId: 'one', score: 0, status: 'SUBMITTED', absence: true }, { studentId: 'student', subjectId: 'two', score: 50, status: 'SUBMITTED', absence: false }] });
    expect(absent).toMatchObject({ complete: true, passStatus: 'FAIL' });
    expect(absent.subjects[0]).toMatchObject({ score: 0, absence: true, passStatus: 'FAIL' });
  });
});

describe('B10.1 observation policy', () => {
  it('uses the approved default thresholds and treats an unmarked eligible day as unknown', () => {
    const policy = loadInsightPolicy();
    expect(policy).toMatchObject({ version: 'mvp-demo-2026-v1', rules: { attendanceRateBelow: 75, performanceChangeAtMost: -10, consecutiveAbsencesAtLeast: 3 } });
    const attendance = attendanceIndicators([{ dateKey: '2026-01-01', status: 'ABSENT' }, { dateKey: '2026-01-02', status: null }, { dateKey: '2026-01-03', status: 'ABSENT' }, { dateKey: '2026-01-04', status: 'ABSENT' }, { dateKey: '2026-01-05', status: 'ABSENT' }]);
    expect(attendance).toMatchObject({ marked: 4, consecutiveAbsences: 3 });
    expect(observationsFor({ attendance, performance: { comparableExaminations: 2, change: -10 }, policy, subjectId: 'subject' }).map((item) => item.kind)).toEqual(expect.arrayContaining(['ATTENDANCE_CONCERN', 'PERFORMANCE_TREND']));
  });
});

describe('B10.1 Gemini adapter', () => {
  const input = { kind: 'PERFORMANCE_TREND', evidence: { performance: { comparableExaminations: 2, latestPercentage: 70, previousPercentage: 81, change: -11 } } };
  it('uses structured, de-identified output with no SDK and validates it locally', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ output_text: JSON.stringify({ text: 'Recorded performance declined by 11 percentage points. Please review the assessments.' }) }) });
    const provider = createAiProvider({ provider: 'gemini', model: 'gemini-3.8-flash', apiKey: 'test-key', fetchImpl });
    await expect(provider.generate(input)).resolves.toMatchObject({ text: expect.stringContaining('performance') });
    const [url, options] = fetchImpl.mock.calls[0];
    const request = JSON.parse(options.body);
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/interactions');
    expect(options.headers).toMatchObject({ 'content-type': 'application/json', 'x-goog-api-key': 'test-key', 'api-revision': '2026-05-20' });
    expect(request).toMatchObject({ model: 'gemini-3.8-flash', response_format: { mime_type: 'application/json' }, generation_config: { max_output_tokens: 160 } });
    expect(JSON.stringify(request)).not.toContain('studentId');
    expect(JSON.stringify(geminiRequestBody({ kind: 'REMARK' }, 80))).not.toContain('apiKey');
  });

  it('does not retry quota failures and safely distinguishes malformed output', async () => {
    const quotaFetch = vi.fn().mockResolvedValue({ ok: false, status: 429 });
    await expect(createAiProvider({ provider: 'gemini', model: 'gemini-3.8-flash', apiKey: 'test-key', fetchImpl: quotaFetch }).generate(input)).rejects.toMatchObject({ code: 'AI_QUOTA_EXHAUSTED' });
    expect(quotaFetch).toHaveBeenCalledTimes(1);
    const malformedFetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ output_text: 'not-json' }) });
    await expect(createAiProvider({ provider: 'gemini', model: 'gemini-3.8-flash', apiKey: 'test-key', fetchImpl: malformedFetch }).generate(input)).rejects.toBeInstanceOf(AiProviderError);
  });
});
