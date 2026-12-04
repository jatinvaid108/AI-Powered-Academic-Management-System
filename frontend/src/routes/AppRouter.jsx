import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorState, Spinner } from '../components/ui/Feedback.jsx';
import { roleHome } from '../config/navigation.js';
import { useAuth } from '../context/AuthContext.jsx';
import { AppLayout } from '../layouts/AppLayout.jsx';
import { LoginPage } from '../pages/auth/LoginPage.jsx';
import { AccountLinkPage, AccountSettingsPage } from '../pages/auth/AccountPages.jsx';
import { PlatformRoutes } from '../pages/platform/PlatformPages.jsx';
import { SchoolRoutes } from '../pages/school/AcademicPages.jsx';
import { SchoolAdminDashboard } from '../pages/app/DashboardPage.jsx';
import { DemoConfirmationPage } from '../pages/public/DemoConfirmationPage.jsx';
import { DemoRequestPage } from '../pages/public/DemoRequestPage.jsx';
import { LandingPage } from '../pages/public/LandingPage.jsx';
import { TeacherRoutes } from '../pages/teacher/TeacherPages.jsx';
import styles from './routes.module.css';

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
      <AppLayout>{children}</AppLayout>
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
  return user ? <Navigate to={roleHome[user.role] || '/403'} replace /> : <LoginPage />;
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/request-demo" element={<DemoRequestPage />} />
      <Route path="/request-demo/confirmation" element={<DemoConfirmationPage />} />
      <Route path="/login" element={<LoginGate />} />
      <Route path="/activate" element={<AccountLinkPage key="activate" mode="activate" />} />
      <Route path="/forgot-password" element={<AccountLinkPage key="forgot" mode="forgot" />} />
      <Route path="/reset-password" element={<AccountLinkPage key="reset" mode="reset" />} />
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
