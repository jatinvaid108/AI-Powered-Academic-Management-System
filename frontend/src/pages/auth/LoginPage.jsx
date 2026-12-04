import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Alert } from '../../components/ui/Feedback.jsx';
import { BrandMark } from '../../components/ui/BrandMark.jsx';
import { Button, IconButton } from '../../components/ui/Button.jsx';
import { FormField, TextInput } from '../../components/ui/FormField.jsx';
import { roleHome } from '../../config/navigation.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { AuthLayout } from '../../layouts/PublicLayout.jsx';
import styles from './login.module.css';

const schema = z.object({
  email: z.email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});

export function LoginPage() {
  const { login, sessionMessage, sessionError } = useAuth();
  const navigate = useNavigate();
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });
  const submit = async (values) => {
    setError('');
    try {
      const user = await login(values);
      navigate(roleHome[user.role] || '/403', { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    }
  };
  return (
    <AuthLayout>
      <div className={styles.authGrid}>
        <section className={styles.loginPanel}>
          <BrandMark />
          <form onSubmit={handleSubmit(submit)} noValidate>
            <div className={styles.loginHeading}>
              <h1>Welcome back</h1>
              <p>Sign in to your Classwise workspace.</p>
            </div>
            {error && <Alert tone="danger">{error}</Alert>}
            {sessionMessage && <Alert>{sessionMessage}</Alert>}
            {sessionError && <Alert tone="danger">{sessionError}</Alert>}
            <FormField id="email" label="Email address" error={errors.email?.message}>
              <TextInput
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@school.edu"
                error={errors.email?.message}
                {...register('email')}
              />
            </FormField>
            <FormField id="password" label="Password" error={errors.password?.message}>
              <div className={styles.passwordInput}>
                <TextInput
                  id="password"
                  type={visible ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  error={errors.password?.message}
                  {...register('password')}
                />
                <IconButton
                  label={visible ? 'Hide password' : 'Show password'}
                  className={styles.passwordToggle}
                  onClick={() => setVisible((state) => !state)}
                  aria-pressed={visible}
                >
                  {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </IconButton>
              </div>
            </FormField>
            <Link className={styles.forgotLink} to="/forgot-password">
              Forgot password?
            </Link>
            <Button type="submit" size="form" variant="appPrimary" disabled={isSubmitting}>
              {isSubmitting ? 'Signing in…' : 'Sign in'}
            </Button>
            <p className={styles.staffNote}>
              Staff accounts are created by authorized administrators. There is no public signup.
            </p>
          </form>
        </section>
        <aside className={styles.storyPanel}>
          <BrandMark />
          <div>
            <span>ONE CONNECTED SCHOOL DAY</span>
            <h2>Everyday academic work, in one calmer place.</h2>
            <p>
              Attendance, academic records and meaningful review signals stay connected without
              turning the school day into a maze of tools.
            </p>
          </div>
          <div className={styles.storyMetrics}>
            <div>
              <strong>1</strong>
              <span>shared workspace</span>
            </div>
            <div>
              <strong>3</strong>
              <span>staff roles</span>
            </div>
            <div>
              <strong>∞</strong>
              <span>more time for learners</span>
            </div>
          </div>
          <div className={styles.miniChart} aria-label="Illustrative dashboard trend">
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
        </aside>
      </div>
    </AuthLayout>
  );
}
