import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { UnifiedAuthPortal } from './pages/auth/UnifiedAuthPortal';
import { StudentRegistrationPage } from './pages/auth/StudentRegistrationPage';
import { FacultyRegistrationPage } from './pages/auth/FacultyRegistrationPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { AccountPendingPage } from './pages/auth/AccountPendingPage';
import { AccountVerifiedPage } from './pages/auth/AccountVerifiedPage';
import { AccountStatusPage } from './pages/auth/AccountStatusPage';
import { AdminDashboard } from './pages/portals/AdminDashboard';
import { FacultyDashboard } from './pages/portals/FacultyDashboard';
import { StudentDashboard } from './pages/portals/StudentDashboard';
import { RegistrarDashboard } from './pages/portals/RegistrarDashboard';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Unified Four-Role Portal Gateway Landing Page */}
          <Route path="/" element={<UnifiedAuthPortal />} />

          {/* Unified Role-Specific Login Experiences */}
          <Route path="/login" element={<UnifiedAuthPortal initialPortal="student" />} />
          <Route path="/student/login" element={<UnifiedAuthPortal initialPortal="student" />} />
          <Route path="/faculty/login" element={<UnifiedAuthPortal initialPortal="faculty" />} />
          <Route path="/registrar/login" element={<UnifiedAuthPortal initialPortal="registrar" />} />
          <Route path="/admin/login" element={<UnifiedAuthPortal initialPortal="admin" />} />

          {/* Controlled Role-Specific Registration & Account Recovery */}
          <Route path="/register" element={<Navigate to="/register/student" replace />} />
          <Route path="/register/student" element={<StudentRegistrationPage />} />
          <Route path="/register/faculty" element={<FacultyRegistrationPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/account/pending" element={<AccountPendingPage />} />
          <Route path="/account/verified" element={<AccountVerifiedPage />} />
          <Route path="/account/status" element={<AccountStatusPage />} />

          {/* Protected Role-Based Dashboards */}
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={['administrator']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/faculty/dashboard"
            element={
              <ProtectedRoute allowedRoles={['faculty']}>
                <FacultyDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/dashboard"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <StudentDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/registrar/dashboard"
            element={
              <ProtectedRoute allowedRoles={['registrar']}>
                <RegistrarDashboard />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
