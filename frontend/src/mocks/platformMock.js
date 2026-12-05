import { ApiError } from '../services/apiClient.js';

let sequence = 100;
const nextId = () => (++sequence).toString(16).padStart(24, '0');
const now = () => new Date().toISOString();
let schools, admins, inquiries, activity;
const activated = new Set();
const submissions = new Set();
export function resetPlatformMock() {
  sequence = 100;
  activated.clear();
  activated.add('000000000000000000000022');
  submissions.clear();
  schools = Array.from({ length: 12 }, (_, index) => ({
    _id: (index + 1).toString(16).padStart(24, '0'),
    schoolCode: `SYN-${String(index + 1).padStart(3, '0')}`,
    name: `Synthetic School ${String(index + 1).padStart(2, '0')}`,
    contactName: 'Synthetic contact',
    contactEmail: `school${index + 1}@example.invalid`,
    timezone: 'Asia/Kolkata',
    status: index === 3 ? 'SUSPENDED' : 'ACTIVE',
    createdAt: `2026-12-${String(1 + (index % 5)).padStart(2, '0')}T08:00:00.000Z`,
  }));
  admins = [
    {
      _id: '000000000000000000000021',
      schoolId: schools[0]._id,
      role: 'SCHOOL_ADMIN',
      name: 'Synthetic Administrator',
      email: 'schooladmin@example.invalid',
      status: 'INVITED',
      createdAt: now(),
    },
    {
      _id: '000000000000000000000022',
      schoolId: schools[0]._id,
      role: 'SCHOOL_ADMIN',
      name: 'Synthetic Active Admin',
      email: 'active@example.invalid',
      status: 'ACTIVE',
      createdAt: now(),
    },
  ];
  inquiries = [
    {
      _id: '000000000000000000000031',
      fullName: 'Synthetic Requester',
      workEmail: 'requester@example.invalid',
      institutionName: 'Synthetic Learning School',
      requesterRole: 'School leader',
      schoolSizeRange: 'Up to 250 learners',
      priorities: 'Attendance and report cards',
      status: 'NEW',
      createdAt: now(),
      handledAt: null,
      handledBy: null,
    },
  ];
  activity = [];
}
resetPlatformMock();
export function mockFailure(code, message, status = 409) {
  throw new ApiError({ code, message, status });
}
function missing() {
  mockFailure('NOT_FOUND', 'Record not found.', 404);
}
function audit(action, entityType, entityId, schoolId = null) {
  activity.unshift({
    _id: nextId(),
    action,
    entityType,
    entityId,
    schoolId,
    actorId: 'demo-platform-01',
    occurredAt: now(),
  });
}
export function addMockInquiry(body, headers) {
  const key = headers?.get?.('Idempotency-Key');
  if (!key || !/^[a-f0-9-]{36}$/i.test(key))
    mockFailure('INVALID_REQUEST', 'A submission key is required.', 400);
  if (submissions.has(key)) mockFailure('DUPLICATE_SUBMISSION', 'Submission key already used.');
  if (
    !body.fullName?.trim() ||
    !body.institutionName?.trim() ||
    !body.requesterRole?.trim() ||
    !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body.workEmail || '')
  )
    mockFailure('INVALID_REQUEST', 'Check the required fields.', 400);
  submissions.add(key);
  inquiries.unshift({
    ...body,
    _id: nextId(),
    status: 'NEW',
    createdAt: now(),
    handledAt: null,
    handledBy: null,
  });
  return { message: 'Request received' };
}
function list(items, params, fields) {
  const search = (params.get('search') || '').toLowerCase();
  const status = params.get('status');
  const page = Math.max(1, Number(params.get('page') || 1));
  const limit = Math.min(100, Math.max(1, Number(params.get('limit') || 20)));
  const filtered = items.filter(
    (row) =>
      (!status || row.status === status) &&
      fields.some((field) =>
        String(row[field] || '')
          .toLowerCase()
          .includes(search),
      ),
  );
  filtered.sort(
    params.get('sort') === 'name'
      ? (a, b) => a.name.localeCompare(b.name)
      : (a, b) => b.createdAt.localeCompare(a.createdAt) || b._id.localeCompare(a._id),
  );
  return {
    items: filtered.slice((page - 1) * limit, page * limit),
    page,
    limit,
    total: filtered.length,
  };
}
const counts = (rows, keys) =>
  Object.fromEntries(keys.map((key) => [key, rows.filter((row) => row.status === key).length]));

export function platformMock(path, { method, body }, user) {
  if (user.role !== 'SUPER_ADMIN')
    mockFailure('FORBIDDEN', 'Platform access requires Super Admin.', 403);
  const url = new URL(path, 'http://mock.invalid');
  const parts = url.pathname.split('/').filter(Boolean).slice(1);
  if (parts[0] === 'overview' && method === 'GET')
    return {
      schools: { ...counts(schools, ['ACTIVE', 'SUSPENDED']), total: schools.length },
      schoolAdmins: counts(admins, ['INVITED', 'ACTIVE', 'DISABLED']),
      demoRequests: counts(inquiries, ['NEW', 'CONTACTED', 'CLOSED']),
      recentSchools: list(schools, new URLSearchParams('limit=5'), ['name']).items,
      activity: activity.slice(0, 10),
    };
  if (parts[0] === 'schools') {
    if (parts.length === 1) {
      if (method === 'GET') return list(schools, url.searchParams, ['name', 'schoolCode']);
      if (method === 'POST') {
        if (!body?.schoolCode?.trim() || !body?.name?.trim())
          mockFailure('INVALID_REQUEST', 'School code and name are required.', 400);
        if (schools.some((row) => row.schoolCode === body.schoolCode))
          mockFailure('DUPLICATE_SCHOOL', 'School code already exists.');
        const school = {
          ...body,
          schoolCode: body.schoolCode.trim(),
          name: body.name.trim(),
          _id: nextId(),
          status: 'ACTIVE',
          createdAt: now(),
        };
        schools.unshift(school);
        audit('SCHOOL_CREATED', 'SCHOOL', school._id, school._id);
        return { school };
      }
    }
    const school = schools.find((row) => row._id === parts[1]);
    if (!school) missing();
    if (parts.length === 2) {
      if (method === 'GET') return { school };
      if (method === 'PATCH') {
        Object.assign(school, body, { updatedAt: now() });
        audit('SCHOOL_UPDATED', 'SCHOOL', school._id, school._id);
        return { school };
      }
    }
    if (parts[2] === 'status' && method === 'PATCH') {
      if (!['ACTIVE', 'SUSPENDED'].includes(body.status) || body.status === school.status)
        mockFailure(
          'INVALID_TRANSITION',
          'School already has this status or transition is invalid.',
        );
      Object.assign(school, {
        status: body.status,
        statusChangedAt: now(),
        statusChangedBy: user.id,
      });
      audit('SCHOOL_STATUS_CHANGED', 'SCHOOL', school._id, school._id);
      return { school };
    }
    if (parts[2] === 'admins') {
      if (parts.length === 3 && method === 'GET')
        return list(
          admins.filter((row) => row.schoolId === school._id),
          url.searchParams,
          ['name', 'email'],
        );
      if (parts.length === 3 && method === 'POST') {
        if (school.status !== 'ACTIVE') missing();
        if (!body?.name?.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body.email || ''))
          mockFailure('INVALID_REQUEST', 'Name and valid email are required.', 400);
        if (
          admins.some((row) => row.email.toLowerCase() === body.email.toLowerCase()) ||
          [
            'admin@classwise.invalid',
            'teacher@classwise.invalid',
            'platform@classwise.invalid',
          ].includes(body.email.toLowerCase())
        )
          mockFailure('DUPLICATE_ACCOUNT', 'An account with that email already exists.');
        const admin = {
          ...body,
          _id: nextId(),
          schoolId: school._id,
          role: 'SCHOOL_ADMIN',
          status: 'INVITED',
          createdAt: now(),
        };
        admins.unshift(admin);
        audit('ACCOUNT_CREATED', 'USER', admin._id, school._id);
        audit('ACTIVATION_ISSUED', 'USER', admin._id, school._id);
        return { admin, activation: { delivered: false, mode: 'disabled' } };
      }
      const admin = admins.find((row) => row._id === parts[3] && row.schoolId === school._id);
      if (!admin)
        mockFailure(
          'INVALID_TRANSITION',
          'Administrator does not exist or cannot make this transition.',
        );
      if (parts[4] === 'reissue-activation' && method === 'POST') {
        if (admin.status !== 'INVITED')
          mockFailure(
            'INVALID_TRANSITION',
            'Activation can only be reissued to an invited administrator.',
          );
        audit('ACTIVATION_REISSUED', 'USER', admin._id, school._id);
        return { admin, activation: { delivered: false, mode: 'disabled' } };
      }
      if (parts[4] === 'status' && method === 'PATCH') {
        const eligible =
          (body.status === 'DISABLED' && admin.status !== 'DISABLED') ||
          (admin.status === 'DISABLED' &&
            ((body.status === 'ACTIVE' && activated.has(admin._id)) ||
              (body.status === 'INVITED' && !activated.has(admin._id))));
        if (!eligible)
          mockFailure('INVALID_TRANSITION', 'Account is not eligible for that status.');
        admin.status = body.status;
        audit('ACCOUNT_STATUS_CHANGED', 'USER', admin._id, school._id);
        return { admin };
      }
    }
  }
  if (parts[0] === 'demo-requests') {
    if (parts.length === 1 && method === 'GET')
      return list(inquiries, url.searchParams, ['fullName', 'workEmail', 'institutionName']);
    const demoRequest = inquiries.find((row) => row._id === parts[1]);
    if (!demoRequest) missing();
    if (parts.length === 2 && method === 'GET') return { demoRequest };
    if (parts[2] === 'status' && method === 'PATCH') {
      if (
        !['NEW', 'CONTACTED', 'CLOSED'].includes(body.status) ||
        demoRequest.status === body.status
      )
        mockFailure(
          'INVALID_TRANSITION',
          'Request already has this status or transition is invalid.',
        );
      Object.assign(demoRequest, {
        status: body.status,
        handledAt: body.status === 'NEW' ? null : now(),
        handledBy: body.status === 'NEW' ? null : user.id,
      });
      audit('DEMO_REQUEST_STATUS_CHANGED', 'DEMO_REQUEST', demoRequest._id);
      return { demoRequest };
    }
  }
  missing();
}
