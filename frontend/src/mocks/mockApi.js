import { ApiError } from '../services/apiClient.js';
import { academicMockRequest, resetAcademicMock } from './academicMock.js';
import { resetSchoolMock, schoolMock } from './schoolMock.js';
import { resetTeacherMock, teacherMockRequest } from './teacherMock.js';
import { addMockInquiry, mockFailure, platformMock, resetPlatformMock } from './platformMock.js';

const mockUsers = {
  'admin@classwise.invalid': {
    id: 'demo-admin-01',
    name: 'Demo School Admin',
    email: 'admin@classwise.invalid',
    role: 'SCHOOL_ADMIN',
    schoolId: 'demo-school-a',
  },
  'teacher@classwise.invalid': {
    id: 'demo-teacher-01',
    name: 'Demo Teacher 01',
    email: 'teacher@classwise.invalid',
    role: 'TEACHER',
    schoolId: 'demo-school-a',
  },
  'platform@classwise.invalid': {
    id: 'demo-platform-01',
    name: 'Demo Platform Admin',
    email: 'platform@classwise.invalid',
    role: 'SUPER_ADMIN',
    schoolId: null,
  },
};

let currentUser = null;
const passwords = new Map();
const consumedTokens = new Set();

export const mockAdminOverview = {
  activeSession: { id: 'demo-session-2026', name: '2026–27' },
  students: { ACTIVE: 248, INACTIVE: 0, total: 248 },
  teachers: { ACTIVE: 18, INVITED: 0, DISABLED: 0, total: 18 },
  classes: { ACTIVE: 12 },
  attendance: {
    present: 233,
    absent: 15,
    marked: 248,
    missing: 0,
    attendanceRate: 93.95,
    registers: 12,
  },
  recentActivity: [
    {
      action: 'ATTENDANCE_SUBMITTED',
      entityType: 'ATTENDANCE',
      occurredAt: '2026-12-02T05:20:00.000Z',
    },
    { action: 'MARK_UPDATED', entityType: 'MARK', occurredAt: '2026-12-02T04:45:00.000Z' },
    { action: 'STUDENT_CREATED', entityType: 'STUDENT', occurredAt: '2026-12-02T03:30:00.000Z' },
  ],
};

function delay(value) {
  return new Promise((resolve) => setTimeout(() => resolve(value), 60));
}

function requireUser() {
  if (!currentUser)
    throw new ApiError({
      status: 401,
      code: 'UNAUTHENTICATED',
      message: 'Authentication is required.',
    });
  return currentUser;
}

export async function mockRequest(path, options = {}) {
  const method = options.method || 'GET';
  if (path.match(/^\/examinations\/[^/?]+\/results/))
    return delay(await academicMockRequest(path, options, requireUser()));
  if (path.startsWith('/examinations/') && currentUser?.role === 'TEACHER')
    return delay(await teacherMockRequest(path, options, requireUser()));
  if (path.startsWith('/teacher/'))
    return delay(await teacherMockRequest(path, options, requireUser()));
  if (path.startsWith('/examinations/') || path === '/examinations/' || path === '/examinations')
    return delay(await academicMockRequest(path, options, requireUser()));
  if (
    path.startsWith('/report-cards/') ||
    path === '/report-cards/' ||
    path.startsWith('/analytics/') ||
    path.startsWith('/insights/')
  )
    return delay(await academicMockRequest(path, options, requireUser()));
  if (path.startsWith('/attendance/') && currentUser?.role === 'TEACHER')
    return delay(await teacherMockRequest(path, options, requireUser()));
  if (path.startsWith('/admin/') || path.startsWith('/attendance/'))
    return delay(schoolMock(path, options, requireUser()));
  if (path === '/auth/me' && method === 'GET') return delay({ user: requireUser() });
  if (path === '/auth/login' && method === 'POST') {
    const email = options.body?.email?.toLowerCase();
    const user = mockUsers[email];
    if (!user || options.body?.password !== (passwords.get(email) || 'DemoPassword!1')) {
      throw new ApiError({
        status: 401,
        code: 'INVALID_CREDENTIALS',
        message: 'Email or password is incorrect.',
      });
    }
    currentUser = user;
    document.cookie = 'cw_csrf=development-mock-csrf; path=/; SameSite=Strict';
    return delay({ user });
  }
  if (path === '/auth/refresh' && method === 'POST') return delay({ user: requireUser() });
  if (['/auth/activate', '/auth/reset-password'].includes(path) && method === 'POST') {
    const expected = (path === '/auth/activate' ? 'a' : 'r').repeat(43);
    if (options.body?.token !== expected || consumedTokens.has(expected))
      mockFailure('INVALID_OR_EXPIRED_TOKEN', 'Invalid or expired link', 400);
    const password = options.body?.password || '';
    if (
      [...password].length < 12 ||
      [...password].length > 64 ||
      new TextEncoder().encode(password).length > 72
    )
      mockFailure('INVALID_REQUEST', 'Invalid password length.', 400);
    consumedTokens.add(expected);
    passwords.set('admin@classwise.invalid', password);
    currentUser = null;
    return delay({ user: mockUsers['admin@classwise.invalid'] });
  }
  if (path === '/auth/forgot-password' && method === 'POST')
    return delay({
      message: 'If eligible, recovery instructions will be sent by the configured channel',
    });
  if (path === '/auth/change-password' && method === 'POST') {
    const user = requireUser();
    if (options.body?.currentPassword !== (passwords.get(user.email) || 'DemoPassword!1'))
      mockFailure('INVALID_CREDENTIALS', 'Current password is incorrect.', 401);
    const password = options.body.newPassword || '';
    if (
      [...password].length < 12 ||
      [...password].length > 64 ||
      new TextEncoder().encode(password).length > 72
    )
      mockFailure('INVALID_REQUEST', 'Invalid password length.', 400);
    passwords.set(user.email, password);
    currentUser = null;
    return delay({ user });
  }
  if (path === '/auth/logout' && method === 'POST') {
    currentUser = null;
    document.cookie = 'cw_csrf=; path=/; max-age=0';
    return delay(null);
  }
  if (path === '/demo-requests' && method === 'POST')
    return delay(addMockInquiry(options.body, options.headers));
  if (path.startsWith('/platform/')) {
    const result = structuredClone(platformMock(path, options, requireUser()));
    return delay(result);
  }
  if (path === '/admin/overview' && method === 'GET') {
    const user = requireUser();
    if (user.role !== 'SCHOOL_ADMIN')
      throw new ApiError({
        status: 403,
        code: 'FORBIDDEN',
        message: 'You do not have access to this workspace.',
      });
    return delay(mockAdminOverview);
  }
  throw new ApiError({
    status: 404,
    code: 'NOT_FOUND',
    message: 'This mock endpoint is not implemented.',
  });
}

export function resetMockSession() {
  currentUser = null;
  passwords.clear();
  consumedTokens.clear();
  resetPlatformMock();
  resetSchoolMock();
  resetTeacherMock();
  resetAcademicMock();
}
