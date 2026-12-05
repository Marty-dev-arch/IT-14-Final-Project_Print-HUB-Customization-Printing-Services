import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminShell } from './components/AdminShell';
import { AdminAuthProvider } from './context/AdminAuthContext';
import { ClientsPage } from './pages/ClientsPage';
import { DashboardPage } from './pages/DashboardPage';
import { BlogPhotosPage } from './pages/BlogPhotosPage';
import { LoginPage } from './pages/LoginPage';
import { MessagesPage } from './pages/MessagesPage';
import { OrderRequestPage } from './pages/OrderRequestPage';
import { ServicesSetupPage } from './pages/ServicesSetupPage';
import { SettingsPage } from './pages/SettingsPage';
import { UserManagementPage } from './pages/UserManagementPage';

export function App() {
  return (
    <AdminAuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<AdminShell />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/messages" element={<MessagesPage />} />
          <Route path="/order-request" element={<OrderRequestPage />} />
          <Route path="/clients" element={<ClientsPage />} />
          <Route path="/users" element={<UserManagementPage />} />
          <Route path="/sessions" element={<Navigate to="/settings?tab=sessions" replace />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/services-setup" element={<ServicesSetupPage />} />
          <Route path="/blog-photos" element={<BlogPhotosPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </AdminAuthProvider>
  );
}

export default App;
