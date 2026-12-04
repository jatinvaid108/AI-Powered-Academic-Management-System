import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { AuthProvider } from '../../context/AuthContext.jsx';
import { resetMockSession } from '../../mocks/mockApi.js';
import { AppRouter } from '../../routes/AppRouter.jsx';
import { authApi } from '../../services/authApi.js';
import { platformApi } from '../../services/platformApi.js';
import { submitDemoRequest } from '../../services/demoRequestApi.js';
import { passwordSchema } from '../auth/AccountPages.jsx';

vi.mock('../../config/env.js', () => ({ appConfig: { isMockMode: true, apiBaseUrl: '/api' } }));

beforeEach(() => resetMockSession());
function renderRoute(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </MemoryRouter>,
  );
}
const login = (email = 'platform@classwise.invalid') =>
  authApi.login({ email, password: 'DemoPassword!1' });

describe('F2 authentication and route boundaries', () => {
  it('redirects unauthenticated visitors and rejects School Admin platform access', async () => {
    const view = renderRoute('/super-admin/schools');
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    view.unmount();
    await login('admin@classwise.invalid');
    renderRoute('/super-admin/dashboard');
    expect(
      await screen.findByRole('heading', { name: 'Access not available' }),
    ).toBeInTheDocument();
  });

  it.each([
    ['platform@classwise.invalid', 'Platform overview'],
    ['admin@classwise.invalid', 'School overview'],
    ['teacher@classwise.invalid', 'This workspace is ready for its next feature slice'],
  ])('restores %s and redirects to its role workspace', async (email, title) => {
    await login(email);
    renderRoute('/login');
    expect(
      await screen.findByRole('heading', { name: new RegExp(title, 'i') }),
    ).toBeInTheDocument();
  });

  it('shows recovery acknowledgement without claiming email delivery', async () => {
    const user = userEvent.setup();
    renderRoute('/forgot-password');
    await user.type(screen.getByLabelText('Email address'), 'unknown@example.invalid');
    await user.click(screen.getByRole('button', { name: 'Request recovery instructions' }));
    expect(await screen.findByText(/Email delivery is not confirmed/)).toBeInTheDocument();
  });

  it('rejects invalid links, consumes valid mock activation once, and does not authenticate it', async () => {
    renderRoute('/activate');
    expect(screen.getByRole('alert')).toHaveTextContent('link is missing or invalid');
    const body = { token: 'a'.repeat(43), password: 'SyntheticPassword!2' };
    await authApi.activate(body);
    await expect(authApi.activate(body)).rejects.toMatchObject({
      code: 'INVALID_OR_EXPIRED_TOKEN',
    });
    await expect(authApi.currentUser()).rejects.toMatchObject({ status: 401 });
  });

  it('validates password byte boundaries and confirms password changes revoke the session', async () => {
    expect(passwordSchema.safeParse('🙂'.repeat(19)).success).toBe(false);
    expect(passwordSchema.safeParse('a'.repeat(11)).success).toBe(false);
    expect(passwordSchema.safeParse('a'.repeat(64)).success).toBe(true);
    await login();
    await expect(
      authApi.changePassword({ currentPassword: 'wrong', newPassword: 'SyntheticPassword!2' }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    await authApi.changePassword({
      currentPassword: 'DemoPassword!1',
      newPassword: 'SyntheticPassword!2',
    });
    await expect(platformApi.overview()).rejects.toMatchObject({ status: 401 });
    await expect(login()).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    await expect(
      authApi.login({ email: 'platform@classwise.invalid', password: 'SyntheticPassword!2' }),
    ).resolves.toHaveProperty('user.role', 'SUPER_ADMIN');
  });

  it('redirects to login when a protected request detects session expiry', async () => {
    await login();
    renderRoute('/super-admin/dashboard');
    await screen.findByRole('heading', { name: 'Platform overview' });
    await screen.findByText('Registered schools');
    await authApi.logout();
    await act(async () => {
      await platformApi.overview().catch(() => {});
    });
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.getByText(/Your session has expired/)).toBeInTheDocument();
  });
});

describe('F2 platform and public contracts in explicit synthetic mode', () => {
  it('lists, searches and paginates; rejects duplicate codes and invalid transitions', async () => {
    await login();
    const first = await platformApi.list('schools', { page: 1, limit: 10 });
    const second = await platformApi.list('schools', { page: 2, limit: 10 });
    expect(first.total).toBe(12);
    expect(second.items).toHaveLength(2);
    expect(new Set([...first.items, ...second.items].map((row) => row._id)).size).toBe(12);
    const { school } = await platformApi.create('schools', {
      schoolCode: 'TEST-SYN',
      name: 'Synthetic New School',
    });
    await expect(
      platformApi.create('schools', { schoolCode: 'TEST-SYN', name: 'Another' }),
    ).rejects.toMatchObject({ code: 'DUPLICATE_SCHOOL' });
    await platformApi.update(`schools/${school._id}`, { name: 'Synthetic Updated' });
    expect((await platformApi.list('schools', { search: 'Updated' })).total).toBe(1);
    await platformApi.update(`schools/${school._id}/status`, { status: 'SUSPENDED' });
    await expect(
      platformApi.update(`schools/${school._id}/status`, { status: 'SUSPENDED' }),
    ).rejects.toMatchObject({ code: 'INVALID_TRANSITION' });
    await platformApi.update(`schools/${school._id}/status`, { status: 'ACTIVE' });
  });

  it('provisions without fake delivery, enforces account transitions and school ownership', async () => {
    await login();
    const schoolId = '000000000000000000000001';
    const { admin, activation } = await platformApi.create(`schools/${schoolId}/admins`, {
      name: 'Synthetic New Admin',
      email: 'new@example.invalid',
    });
    expect(activation).toEqual({ delivered: false, mode: 'disabled' });
    expect(admin).not.toHaveProperty('passwordHash');
    expect(admin).not.toHaveProperty('token');
    await platformApi.update(`schools/${schoolId}/admins/${admin._id}/status`, {
      status: 'DISABLED',
    });
    await expect(
      platformApi.update(`schools/${schoolId}/admins/${admin._id}/status`, { status: 'ACTIVE' }),
    ).rejects.toMatchObject({ code: 'INVALID_TRANSITION' });
    await platformApi.update(`schools/${schoolId}/admins/${admin._id}/status`, {
      status: 'INVITED',
    });
    await expect(
      platformApi.create(`schools/${schoolId}/admins/${admin._id}/reissue-activation`),
    ).resolves.toHaveProperty('activation.delivered', false);
    await expect(
      platformApi.create(`schools/000000000000000000000002/admins/${admin._id}/reissue-activation`),
    ).rejects.toMatchObject({ code: 'INVALID_TRANSITION' });
    await authApi.logout();
    await login('teacher@classwise.invalid');
    await expect(platformApi.overview()).rejects.toMatchObject({ status: 403 });
  });

  it('connects public requests to the inbox and status changes without account creation', async () => {
    const body = {
      fullName: 'Synthetic Visitor',
      workEmail: 'visitor@example.invalid',
      institutionName: 'Synthetic Visitor School',
      requesterRole: 'Teacher',
    };
    const key = crypto.randomUUID();
    await submitDemoRequest(body, undefined, key);
    await expect(submitDemoRequest(body, undefined, key)).rejects.toMatchObject({
      code: 'DUPLICATE_SUBMISSION',
    });
    await login();
    const rows = await platformApi.list('demo-requests', { search: 'Visitor' });
    expect(rows.total).toBe(1);
    const path = `demo-requests/${rows.items[0]._id}/status`;
    expect(
      (await platformApi.update(path, { status: 'CONTACTED' })).demoRequest.handledAt,
    ).toBeTruthy();
    expect((await platformApi.update(path, { status: 'NEW' })).demoRequest.handledAt).toBeNull();
    expect((await platformApi.overview()).schools.total).toBe(12);
  });

  it('provides directory empty, filtered and retryable failure states', async () => {
    await login();
    renderRoute('/super-admin/schools?search=NoSuchSyntheticSchool');
    expect(await screen.findByRole('heading', { name: 'No records found' })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Search records' }), {
      target: { value: 'Synthetic School 01' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
    expect(await screen.findByRole('link', { name: 'Synthetic School 01' })).toBeInTheDocument();
    const failure = vi
      .spyOn(platformApi, 'list')
      .mockRejectedValueOnce(new Error('Synthetic service unavailable'));
    fireEvent.change(screen.getByRole('textbox', { name: 'Search records' }), {
      target: { value: 'Synthetic' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
    expect(
      await screen.findByRole('heading', { name: 'Synthetic service unavailable' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByText('12 records')).toBeInTheDocument());
    failure.mockRestore();
  });
});
