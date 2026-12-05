import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';

const { api } = vi.hoisted(() => ({
  api: {
    exams: vi.fn(),
    createExam: vi.fn(),
    updateExam: vi.fn(),
    transitionExam: vi.fn(),
    reopenExam: vi.fn(),
    exam: vi.fn(),
    roster: vi.fn(),
    results: vi.fn(),
    saveMarks: vi.fn(),
    correctMark: vi.fn(),
    reports: vi.fn(),
    analytics: vi.fn(),
    insights: vi.fn(),
    insight: vi.fn(),
    generateInsights: vi.fn(),
  },
}));
vi.mock('../../services/academicApi.js', () => ({ academicApi: api }));
vi.mock('../../services/schoolApi.js', () => ({
  allSchoolRecords: vi.fn(
    async (resource) =>
      ({
        sessions: [{ _id: 'session-id', name: 'Synthetic session', status: 'ACTIVE' }],
        classes: [
          { _id: 'class-id', sessionId: 'session-id', grade: '10', section: 'A', status: 'ACTIVE' },
        ],
        subjects: [{ _id: 'subject-id', name: 'Synthetic Mathematics', status: 'ACTIVE' }],
        teachers: [],
        students: [],
      })[resource] || [],
  ),
}));
vi.mock('../../context/AuthContext.jsx', () => ({
  useAuth: () => ({ user: { role: 'SCHOOL_ADMIN' } }),
}));

import { ExaminationsPage } from './F5Pages.jsx';
import { SchoolReferences } from './SchoolUi.jsx';
import { academicMockRequest, resetAcademicMock } from '../../mocks/academicMock.js';

function mount() {
  return render(
    <MemoryRouter>
      <SchoolReferences>
        <ExaminationsPage />
      </SchoolReferences>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  resetAcademicMock();
  api.exams.mockResolvedValue({ items: [], total: 0, page: 1, limit: 50 });
});

it('keeps synthetic AI disabled and enforces School Admin examination provisioning', async () => {
  await expect(
    academicMockRequest(
      '/examinations/',
      { method: 'POST', body: {} },
      { role: 'TEACHER', schoolId: 'demo-school-a' },
    ),
  ).rejects.toMatchObject({ status: 403 });
  await expect(
    academicMockRequest(
      '/insights/generate',
      { method: 'POST', body: {} },
      { role: 'SCHOOL_ADMIN', schoolId: 'demo-school-a' },
    ),
  ).resolves.toMatchObject({ status: 'RULES_ONLY_AI_DISABLED', items: [] });
});

it('creates an examination with configured class, subject, maximum marks and date', async () => {
  api.createExam.mockResolvedValue({ _id: 'exam-id', name: 'Term 1', status: 'DRAFT', version: 0 });
  mount();
  fireEvent.change(await screen.findByLabelText('Examination name'), {
    target: { value: 'Term 1' },
  });
  fireEvent.change(screen.getByLabelText('Academic session'), { target: { value: 'session-id' } });
  fireEvent.change(screen.getAllByLabelText('Class')[0], { target: { value: 'class-id' } });
  fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'subject-id' } });
  fireEvent.change(screen.getByLabelText('Maximum marks'), { target: { value: '100' } });
  fireEvent.change(screen.getByLabelText('Examination date'), { target: { value: '2026-12-10' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create draft' }));
  await waitFor(() =>
    expect(api.createExam).toHaveBeenCalledWith({
      name: 'Term 1',
      sessionId: 'session-id',
      classConfigs: [
        {
          classId: 'class-id',
          subjects: [{ subjectId: 'subject-id', maxMarks: 100, examDate: '2026-12-10' }],
        },
      ],
    }),
  );
  expect(await screen.findByText('Examination created.')).toBeInTheDocument();
});

it('exposes lifecycle controls and forwards the server version for opening an exam', async () => {
  api.exams.mockResolvedValue({
    items: [
      {
        _id: 'exam-id',
        name: 'Term 1',
        sessionId: 'session-id',
        status: 'DRAFT',
        version: 3,
        classConfigs: [],
      },
    ],
    total: 1,
    page: 1,
    limit: 50,
  });
  api.transitionExam.mockResolvedValue({ status: 'OPEN', version: 4 });
  mount();
  fireEvent.click(await screen.findByRole('button', { name: 'Open' }));
  await waitFor(() =>
    expect(api.transitionExam).toHaveBeenCalledWith('exam-id', {
      status: 'OPEN',
      expectedVersion: 3,
    }),
  );
});
