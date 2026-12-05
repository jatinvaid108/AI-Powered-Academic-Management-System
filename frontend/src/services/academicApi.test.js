import { beforeEach, describe, expect, it, vi } from 'vitest';

const request = vi.fn();
vi.mock('./apiClient.js', () => ({ apiRequest: (...args) => request(...args) }));

import { academicApi } from './academicApi.js';

describe('F5 academic API contract wrappers', () => {
  beforeEach(() => request.mockReset());

  it('keeps examination transitions versioned and uses the supported reopen contract', async () => {
    await academicApi.transitionExam('exam-id', { status: 'REVIEW', expectedVersion: 4 });
    await academicApi.reopenExam('exam-id', { expectedVersion: 5, reason: 'Correct entry' });
    expect(request).toHaveBeenNthCalledWith(1, '/examinations/exam-id/status', {
      method: 'PATCH',
      body: { status: 'REVIEW', expectedVersion: 4 },
    });
    expect(request).toHaveBeenNthCalledWith(2, '/examinations/exam-id/reopen', {
      method: 'POST',
      body: { expectedVersion: 5, reason: 'Correct entry' },
    });
  });

  it('sends mark corrections through the reasoned correction endpoint', async () => {
    const correction = {
      expectedVersion: 2,
      score: 0,
      absent: false,
      submit: true,
      reason: 'Verified paper',
    };
    await academicApi.correctMark('exam-id', 'mark-id', correction);
    expect(request).toHaveBeenCalledWith('/examinations/exam-id/marks/mark-id/corrections', {
      method: 'POST',
      body: correction,
    });
  });

  it('uses authenticated report-card PDF contracts for draft and issued records', async () => {
    const scope = { examId: 'exam-id', classId: 'class-id', studentId: 'student-id' };
    await academicApi.downloadDraft(scope);
    await academicApi.downloadReport('report-id');
    expect(request).toHaveBeenNthCalledWith(1, '/report-cards/drafts/pdf', {
      method: 'POST',
      body: scope,
      responseType: 'blob',
    });
    expect(request).toHaveBeenNthCalledWith(2, '/report-cards/report-id/pdf', {
      responseType: 'blob',
    });
  });

  it('does not include a tenant identifier in analytics or insight requests', async () => {
    await academicApi.analytics({ sessionId: 'session-id', classId: 'class-id' });
    await academicApi.generateInsights({
      sessionId: 'session-id',
      classId: 'class-id',
      studentId: 'student-id',
    });
    expect(request).toHaveBeenNthCalledWith(
      1,
      '/analytics/dashboard?sessionId=session-id&classId=class-id',
      { signal: undefined },
    );
    expect(request).toHaveBeenNthCalledWith(2, '/insights/generate', {
      method: 'POST',
      body: { sessionId: 'session-id', classId: 'class-id', studentId: 'student-id' },
    });
  });
});
