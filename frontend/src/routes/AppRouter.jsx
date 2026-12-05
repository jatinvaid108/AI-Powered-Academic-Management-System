import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorState, Spinner } from '../components/ui/Feedback.jsx';
import { roleHome } from '../config/navigation.js';
import { useAuth } from '../context/AuthContext.jsx';
import { AppLayout } from '../layouts/AppLayout.jsx';
import styles from './routes.module.css';

const LoginPage = lazy(() =>
  import('../pages/auth/LoginPage.jsx').then((m) => ({ default: m.LoginPage })),
);
const AccountLinkPage = lazy(() =>
  import('../pages/auth/AccountPages.jsx').then((m) => ({ default: m.AccountLinkPage })),
);
const AccountSettingsPage = lazy(() =>
  import('../pages/auth/AccountPages.jsx').then((m) => ({ default: m.AccountSettingsPage })),
);
const PlatformRoutes = lazy(() =>
  import('../pages/platform/PlatformPages.jsx').then((m) => ({ default: m.PlatformRoutes })),
);
const SchoolRoutes = lazy(() =>
  import('../pages/school/AcademicPages.jsx').then((m) => ({ default: m.SchoolRoutes })),
);
const SchoolAdminDashboard = lazy(() =>
  import('../pages/app/DashboardPage.jsx').then((m) => ({ default: m.SchoolAdminDashboard })),
);
const DemoConfirmationPage = lazy(() =>
  import('../pages/public/DemoConfirmationPage.jsx').then((m) => ({
    default: m.DemoConfirmationPage,
  })),
);
const DemoRequestPage = lazy(() =>
  import('../pages/public/DemoRequestPage.jsx').then((m) => ({ default: m.DemoRequestPage })),
);
const LandingPage = lazy(() =>
  import('../pages/public/LandingPage.jsx').then((m) => ({ default: m.LandingPage })),
);
const TeacherRoutes = lazy(() =>
  import('../pages/teacher/TeacherPages.jsx').then((m) => ({ default: m.TeacherRoutes })),
);

function LazyPage({ children }) {
  return <Suspense fallback={<RouteLoading />}>{children}</Suspense>;
}

function RouteLoading() {
  return (
    <div className={styles.loading}>
      <Spinner label="Loading your session" />
    </div>
  );
}
function ProtectedRoute({ children, roles }) {
  const { user, status, sessionError, reload } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <RouteLoading />;
  if (sessionError)
    return (
      <main className={styles.centered}>
        <ErrorState title={sessionError} onRetry={() => reload().catch(() => {})} />
      </main>
    );
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/403" replace />;
  return children;
}
function Workspace({ roles, children }) {
  return (
    <ProtectedRoute roles={roles}>
      <AppLayout>
        <LazyPage>{children}</LazyPage>
      </AppLayout>
    </ProtectedRoute>
  );
}
function ForbiddenPage() {
  return (
    <main className={styles.centered}>
      <h1>Access not available</h1>
      <p>Your account does not have permission for this workspace.</p>
    </main>
  );
}
function NotFoundPage() {
  return (
    <main className={styles.centered}>
      <h1>Page not found</h1>
      <p>The page you requested is not available.</p>
    </main>
  );
}
function LoginGate() {
  const { user, status } = useAuth();
  if (status === 'loading') return <RouteLoading />;
  return user ? (
    <Navigate to={roleHome[user.role] || '/403'} replace />
  ) : (
    <LazyPage>
      <LoginPage />
    </LazyPage>
  );
}

export function AppRouter() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <LazyPage>
            <LandingPage />
          </LazyPage>
        }
      />
      <Route
        path="/request-demo"
        element={
          <LazyPage>
            <DemoRequestPage />
          </LazyPage>
        }
      />
      <Route
        path="/request-demo/confirmation"
        element={
          <LazyPage>
            <DemoConfirmationPage />
          </LazyPage>
        }
      />
      <Route path="/login" element={<LoginGate />} />
      <Route
        path="/activate"
        element={
          <LazyPage>
            <AccountLinkPage key="activate" mode="activate" />
          </LazyPage>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <LazyPage>
            <AccountLinkPage key="forgot" mode="forgot" />
          </LazyPage>
        }
      />
      <Route
        path="/reset-password"
        element={
          <LazyPage>
            <AccountLinkPage key="reset" mode="reset" />
          </LazyPage>
        }
      />
      <Route
        path="/admin/settings"
        element={
          <Workspace roles={['SCHOOL_ADMIN']}>
            <AccountSettingsPage />
          </Workspace>
        }
      />
      <Route
        path="/teacher/settings"
        element={
          <Workspace roles={['TEACHER']}>
            <AccountSettingsPage />
          </Workspace>
        }
      />
      <Route path="/403" element={<ForbiddenPage />} />
      <Route
        path="/admin/dashboard"
        element={
          <Workspace roles={['SCHOOL_ADMIN']}>
            <SchoolAdminDashboard />
          </Workspace>
        }
      />
      <Route
        path="/admin/*"
        element={
          <Workspace roles={['SCHOOL_ADMIN']}>
            <SchoolRoutes />
          </Workspace>
        }
      />
      <Route
        path="/teacher/*"
        element={
          <Workspace roles={['TEACHER']}>
            <TeacherRoutes />
          </Workspace>
        }
      />
      <Route
        path="/super-admin/*"
        element={
          <Workspace roles={['SUPER_ADMIN']}>
            <PlatformRoutes />
          </Workspace>
        }
      />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
