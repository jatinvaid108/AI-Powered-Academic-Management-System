import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { BrandMark } from '../../components/ui/BrandMark.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Alert } from '../../components/ui/Feedback.jsx';
import { FormField, TextInput } from '../../components/ui/FormField.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { AuthLayout } from '../../layouts/PublicLayout.jsx';
import { authApi } from '../../services/authApi.js';
import styles from './login.module.css';
import appStyles from '../platform/platform.module.css';

export const passwordSchema = z.string().refine((value) => {
  const length = [...value].length;
  return length >= 12 && length <= 64 && new TextEncoder().encode(value).length <= 72;
}, 'Use 12–64 characters, at most 72 UTF-8 bytes.');

function PasswordForm({ mode, token, onComplete }) {
  const change = mode === 'change';
  const [error, setError] = useState('');
  const schema = z
    .object({
      password: passwordSchema,
      confirm: z.string(),
      ...(change ? { currentPassword: z.string().min(1, 'Enter your current password.') } : {}),
    })
    .refine((value) => value.password === value.confirm, {
      path: ['confirm'],
      message: 'Passwords must match.',
    });
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });
  const submit = async (values) => {
    setError('');
    try {
      if (change)
        await authApi.changePassword({
          currentPassword: values.currentPassword,
          newPassword: values.password,
        });
      else
        await authApi[mode === 'activate' ? 'activate' : 'resetPassword']({
          token,
          password: values.password,
        });
      onComplete();
    } catch (failure) {
      setError(failure.message);
    }
  };
  return (
    <form className={appStyles.form} onSubmit={handleSubmit(submit)} noValidate>
      {error && <Alert tone="danger">{error}</Alert>}
      {change && (
        <FormField
          id="currentPassword"
          label="Current password"
          error={errors.currentPassword?.message}
        >
          <TextInput
            id="currentPassword"
            type="password"
            autoComplete="current-password"
            error={errors.currentPassword?.message}
            {...register('currentPassword')}
          />
        </FormField>
      )}
      <FormField
        id="password"
        label="New password"
        error={errors.password?.message}
        hint="12–64 characters, at most 72 UTF-8 bytes."
      >
        <TextInput
          id="password"
          type="password"
          autoComplete="new-password"
          error={errors.password?.message}
          {...register('password')}
        />
      </FormField>
      <FormField id="confirm" label="Confirm new password" error={errors.confirm?.message}>
        <TextInput
          id="confirm"
          type="password"
          autoComplete="new-password"
          error={errors.confirm?.message}
          {...register('confirm')}
        />
      </FormField>
      <Button size="form" type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Saving…' : change ? 'Change password' : 'Set password'}
      </Button>
    </form>
  );
}

export function AccountLinkPage({ mode }) {
  const location = useLocation();
  // Remove one-time credentials from the address bar; prefer fragment-based delivery links.
  const [token] = useState(() => {
    const params = new URLSearchParams(location.hash.slice(1) || location.search);
    return params.get('token') || '';
  });
  useEffect(() => {
    if (window.location.pathname === location.pathname && token)
      window.history.replaceState(window.history.state, '', location.pathname);
  }, [location.pathname, token]);
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(z.object({ email: z.email('Enter a valid email address.').max(254) })),
  });
  const forgot = mode === 'forgot';
  const title = forgot
    ? 'Forgot your password?'
    : mode === 'activate'
      ? 'Activate your account'
      : 'Reset your password';
  const submit = async (values) => {
    setError('');
    try {
      const result = await authApi.forgotPassword(values);
      setMessage(
        `${result.message}. Email delivery is not confirmed. If no link arrives, contact your administrator.`,
      );
    } catch (failure) {
      setError(failure.message);
    }
  };
  return (
    <AuthLayout>
      <div className={styles.recovery}>
        <BrandMark />
        <h1>{title}</h1>
        {done ? (
          <Alert tone="success">Your password is set. Sign in to continue.</Alert>
        ) : forgot ? (
          <>
            <p>Enter your staff email. Recovery depends on the configured delivery channel.</p>
            {message && <Alert>{message}</Alert>}
            {error && <Alert tone="danger">{error}</Alert>}
            <form onSubmit={handleSubmit(submit)} noValidate>
              <FormField id="email" label="Email address" error={errors.email?.message}>
                <TextInput
                  id="email"
                  type="email"
                  autoComplete="email"
                  error={errors.email?.message}
                  {...register('email')}
                />
              </FormField>
              <Button type="submit" size="form" disabled={isSubmitting}>
                {isSubmitting ? 'Requesting…' : 'Request recovery instructions'}
              </Button>
            </form>
          </>
        ) : /^[A-Za-z0-9_-]{43}$/.test(token) ? (
          <PasswordForm mode={mode} token={token} onComplete={() => setDone(true)} />
        ) : (
          <Alert tone="danger">
            This link is missing or invalid. Request a new link from your administrator
            {mode === 'reset' ? ' or use password recovery' : ''}.
          </Alert>
        )}
        <Link to="/login">Back to sign in</Link>
        {!forgot && <Link to="/forgot-password">Request password recovery</Link>}
      </div>
    </AuthLayout>
  );
}

export function AccountSettingsPage() {
  const { user, passwordChanged } = useAuth();
  const navigate = useNavigate();
  return (
    <main className={appStyles.page}>
      <header>
        <h1>Account settings</h1>
        <p>Your profile and sign-in security.</p>
      </header>
      <section className={appStyles.card}>
        <h2>Profile</h2>
        <dl className={appStyles.details}>
          <dt>Name</dt>
          <dd>{user.name}</dd>
          <dt>Email</dt>
          <dd>{user.email}</dd>
          <dt>Role</dt>
          <dd>{user.role.replaceAll('_', ' ')}</dd>
        </dl>
        <p>Profile changes are not supported by the current API.</p>
      </section>
      <section className={appStyles.card}>
        <h2>Change password</h2>
        <p>This signs you out of all sessions. Sign in again with your new password.</p>
        <PasswordForm
          mode="change"
          onComplete={() => {
            passwordChanged();
            navigate('/login', { replace: true });
          }}
        />
      </section>
    </main>
  );
}
