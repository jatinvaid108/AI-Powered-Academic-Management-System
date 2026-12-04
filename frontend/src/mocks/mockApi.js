import { ApiError } from '../services/apiClient.js';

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
  if (path === '/auth/me' && method === 'GET') return delay({ user: currentUser });
  if (path === '/auth/login' && method === 'POST') {
    const email = options.body?.email?.toLowerCase();
    const user = mockUsers[email];
    if (!user || options.body?.password !== 'DemoPassword!1') {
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
  if (path === '/auth/logout' && method === 'POST') {
    currentUser = null;
    document.cookie = 'cw_csrf=; path=/; max-age=0';
    return delay(null);
  }
  if (path === '/demo-requests' && method === 'POST') return delay({ message: 'Request received' });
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
}
