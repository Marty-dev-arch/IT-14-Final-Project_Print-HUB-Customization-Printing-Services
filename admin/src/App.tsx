import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminShell } from './components/AdminShell';
import { AdminAuthProvider } from './context/AdminAuthContext';
import { AppErrorBoundary } from '../../src/components/AppErrorBoundary';

const ClientsPage = lazy(() => import('./pages/ClientsPage').then((module) => ({ default: module.ClientsPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((module) => ({ default: module.DashboardPage })));
const BlogPhotosPage = lazy(() => import('./pages/BlogPhotosPage').then((module) => ({ default: module.BlogPhotosPage })));
const LoginPage = lazy(() => import('./pages/LoginPage').then((module) => ({ default: module.LoginPage })));
const MessagesPage = lazy(() => import('./pages/MessagesPage').then((module) => ({ default: module.MessagesPage })));
const OrderRequestPage = lazy(() => import('./pages/OrderRequestPage').then((module) => ({ default: module.OrderRequestPage })));
const ServicesSetupPage = lazy(() => import('./pages/ServicesSetupPage').then((module) => ({ default: module.ServicesSetupPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((module) => ({ default: module.SettingsPage })));
const UserManagementPage = lazy(() => import('./pages/UserManagementPage').then((module) => ({ default: module.UserManagementPage })));

function RouteLoading() {
  return <div className="px-6 py-10 text-center text-sm text-[var(--ink-muted)]" role="status">Loading admin page…</div>;
}

function loadRoute(element: ReactNode) {
  return (
    <AppErrorBoundary>
      <Suspense fallback={<RouteLoading />}>{element}</Suspense>
    </AppErrorBoundary>
  );
}

export function App() {
  return (
    <AdminAuthProvider>
      <Routes>
        <Route path="/login" element={loadRoute(<LoginPage />)} />
        <Route element={<AdminShell />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={loadRoute(<DashboardPage />)} />
          <Route path="/messages" element={loadRoute(<MessagesPage />)} />
          <Route path="/order-request" element={loadRoute(<OrderRequestPage />)} />
          <Route path="/clients" element={loadRoute(<ClientsPage />)} />
          <Route path="/users" element={loadRoute(<UserManagementPage />)} />
          <Route path="/sessions" element={<Navigate to="/settings?tab=sessions" replace />} />
          <Route path="/settings" element={loadRoute(<SettingsPage />)} />
          <Route path="/services-setup" element={loadRoute(<ServicesSetupPage />)} />
          <Route path="/blog-photos" element={loadRoute(<BlogPhotosPage />)} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </AdminAuthProvider>
  );
}

export default App;
