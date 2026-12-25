import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ToastProvider } from './components/Toast.jsx';
import PublicEnquiry from './pages/PublicEnquiry';
const Login = lazy(() => import('./pages/Login.jsx'));
const SuperAdminDashboard = lazy(() => import('./pages/SuperAdminDashboard.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Enquiries = lazy(() => import('./pages/Enquiries.jsx'));
const Students = lazy(() => import('./pages/Students.jsx'));
const Payments = lazy(() => import('./pages/Payments.jsx'));
const StaffManagement = lazy(() => import('./pages/StaffManagement.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));

const Loader = () => (
  <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
    <Loader2 className="animate-spin text-slate-600" size={26} />
  </div>
);

function TenantGuard({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Loader />;
  return user ? children : <Navigate to="/login" replace />;
}

function SuperAdminGuard({ children }) {
  return localStorage.getItem('superadmin_token') ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<Loader />}>
            <Routes>
              <Route path="/enquiry" element={<PublicEnquiry />} />
              <Route path="/login" element={<Login />} />
              <Route
                path="/super-admin"
                element={
                  <SuperAdminGuard>
                    <SuperAdminDashboard />
                  </SuperAdminGuard>
                }
              />
              <Route
                path="/"
                element={
                  <TenantGuard>
                    <Dashboard />
                  </TenantGuard>
                }
              />
              <Route
                path="/enquiries"
                element={
                  <TenantGuard>
                    <Enquiries />
                  </TenantGuard>
                }
              />
              <Route
                path="/vacated"
                element={
                  <TenantGuard>
                    <Students />
                  </TenantGuard>
                }
              />
              <Route path="/students" element={<Navigate to="/vacated" replace />} />
              <Route
                path="/payments"
                element={
                  <TenantGuard>
                    <Payments />
                  </TenantGuard>
                }
              />
              <Route
                path="/staff"
                element={
                  <TenantGuard>
                    <StaffManagement />
                  </TenantGuard>
                }
              />
              <Route
                path="/settings"
                element={
                  <TenantGuard>
                    <Settings />
                  </TenantGuard>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}