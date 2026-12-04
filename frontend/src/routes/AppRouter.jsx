import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Spinner } from '../components/ui/Feedback.jsx';
import { roleHome } from '../config/navigation.js';
import { useAuth } from '../context/AuthContext.jsx';
import { AppLayout } from '../layouts/AppLayout.jsx';
import { LoginPage } from '../pages/auth/LoginPage.jsx';
import { SchoolAdminDashboard, WorkspacePlaceholder } from '../pages/app/DashboardPage.jsx';
import { DemoConfirmationPage } from '../pages/public/DemoConfirmationPage.jsx';
import { DemoRequestPage } from '../pages/public/DemoRequestPage.jsx';
import { LandingPage } from '../pages/public/LandingPage.jsx';
import styles from './routes.module.css';

function RouteLoading() {
  return (
    <div className={styles.loading}>
      <Spinner label="Loading your session" />
    </div>
  );
}
function ProtectedRoute({ children, roles }) {
  const { user, status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <RouteLoading />;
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
  return user ? <Navigate to={roleHome[user.role]} replace /> : <LoginPage />;
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/request-demo" element={<DemoRequestPage />} />
      <Route path="/request-demo/confirmation" element={<DemoConfirmationPage />} />
      <Route path="/login" element={<LoginGate />} />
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
            <WorkspacePlaceholder />
          </Workspace>
        }
      />
      <Route
        path="/teacher/*"
        element={
          <Workspace roles={['TEACHER']}>
            <WorkspacePlaceholder />
          </Workspace>
        }
      />
      <Route
        path="/super-admin/*"
        element={
          <Workspace roles={['SUPER_ADMIN']}>
            <WorkspacePlaceholder />
          </Workspace>
        }
      />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
