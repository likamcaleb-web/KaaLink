import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate, useSearchParams } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ManagementShell } from './components/ManagementShell';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PlatformAdminShell } from './components/PlatformAdminShell';
import {
  RequireApprovedStudent,
  RequireManagementAccess,
  RequireManagementAdminAccess,
  RequirePlatformAdmin,
  RequireStudentPreviewAccess,
  RequireVerifiedAuth,
} from './components/ProtectedRoutes';
import { StudentShell } from './components/StudentShell';
import { AuthProvider } from './context/AuthContext';
import { PortalDataProvider } from './context/PortalDataContext';
import { ThemeProvider } from './context/ThemeContext';
import { AccessDeniedPage } from './pages/AccessDeniedPage';
import { AuthPage } from './pages/AuthPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { PortalsPage } from './pages/PortalsPage';
import { RegisterResidencePage } from './pages/RegisterResidencePage';
import { WelcomePage } from './pages/WelcomePage';
import { ManagementAnnouncements } from './pages/management/ManagementAnnouncements';
import { ManagementCommunity } from './pages/management/ManagementCommunity';
import { ManagementDeliveries } from './pages/management/ManagementDeliveries';
import { ManagementMaintenance } from './pages/management/ManagementMaintenance';
import { ManagementOverview } from './pages/management/ManagementOverview';
import { ManagementReports } from './pages/management/ManagementReports';
import { ManagementResidents } from './pages/management/ManagementResidents';
import { ManagementSettings } from './pages/management/ManagementSettings';
import { ManagementStaff } from './pages/management/ManagementStaff';
import { ManagementStudentPreview } from './pages/management/ManagementStudentPreview';
import { PlatformAdminAccess } from './pages/platform-admin/PlatformAdminAccess';
import { PlatformAdminOverview } from './pages/platform-admin/PlatformAdminOverview';
import { PlatformAdminResidences } from './pages/platform-admin/PlatformAdminResidences';
import { StudentCommunity } from './pages/student/StudentCommunity';
import { StudentFixIt } from './pages/student/StudentFixIt';
import { StudentHome } from './pages/student/StudentHome';
import { StudentProfile } from './pages/student/StudentProfile';
import { StudentServices } from './pages/student/StudentServices';

const AutostartRedirect: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    if (params.get('autostart') === '1') {
      navigate('/demo/student', { replace: true });
    }
  }, [params, navigate]);

  return <WelcomePage />;
};

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public Entry, Residence Registration & Auth */}
              <Route path="/" element={<AutostartRedirect />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/register-residence" element={<RegisterResidencePage />} />
              <Route path="/access-denied" element={<AccessDeniedPage />} />

              {/* Verified Auth Utility Routes */}
              <Route element={<RequireVerifiedAuth />}>
                <Route path="/onboarding" element={<OnboardingPage />} />
                <Route path="/portals" element={<PortalsPage />} />
              </Route>

              {/* Separate Platform Administration Governance Portal */}
              <Route element={<RequirePlatformAdmin />}>
                <Route path="/platform-admin" element={<PlatformAdminShell />}>
                  <Route index element={<PlatformAdminOverview />} />
                  <Route path="residences" element={<PlatformAdminResidences />} />
                  <Route path="access" element={<PlatformAdminAccess />} />
                </Route>
              </Route>

              {/* Live Firebase Student Portal */}
              <Route element={<RequireApprovedStudent />}>
                <Route
                  path="/student"
                  element={
                    <PortalDataProvider mode="live">
                      <StudentShell />
                    </PortalDataProvider>
                  }
                >
                  <Route index element={<StudentHome />} />
                  <Route path="fixit" element={<StudentFixIt />} />
                  <Route path="community" element={<StudentCommunity />} />
                  <Route path="services" element={<StudentServices />} />
                  <Route path="profile" element={<StudentProfile />} />
                </Route>
              </Route>

              {/* Live Firebase Residence Management Portal */}
              <Route element={<RequireManagementAccess />}>
                <Route
                  path="/management"
                  element={
                    <PortalDataProvider mode="live">
                      <ManagementShell />
                    </PortalDataProvider>
                  }
                >
                  <Route index element={<ManagementOverview />} />
                  <Route path="residents" element={<ManagementResidents />} />
                  <Route path="announcements" element={<ManagementAnnouncements />} />
                  <Route path="maintenance" element={<ManagementMaintenance />} />
                  <Route path="deliveries" element={<ManagementDeliveries />} />
                  {/* Student preview available to Owner, Residence Admin, and authorized Caretakers */}
                  <Route element={<RequireStudentPreviewAccess />}>
                    <Route path="student-preview" element={<ManagementStudentPreview />} />
                  </Route>
                  {/* Caretakers are blocked from community moderation, staff, reports, and residence settings */}
                  <Route element={<RequireManagementAdminAccess />}>
                    <Route path="community" element={<ManagementCommunity />} />
                    <Route path="staff" element={<ManagementStaff />} />
                    <Route path="reports" element={<ManagementReports />} />
                    <Route path="settings" element={<ManagementSettings />} />
                  </Route>
                </Route>
              </Route>

              {/* Interactive Demonstration Sandbox (Explicitly Labeled as Demo) */}
              <Route
                path="/demo/student"
                element={
                  <PortalDataProvider mode="demo">
                    <StudentShell />
                  </PortalDataProvider>
                }
              >
                <Route index element={<StudentHome />} />
                <Route path="fixit" element={<StudentFixIt />} />
                <Route path="community" element={<StudentCommunity />} />
                <Route path="services" element={<StudentServices />} />
                <Route path="profile" element={<StudentProfile />} />
              </Route>

              <Route
                path="/demo/management"
                element={
                  <PortalDataProvider mode="demo">
                    <ManagementShell />
                  </PortalDataProvider>
                }
              >
                <Route index element={<ManagementOverview />} />
                <Route path="residents" element={<ManagementResidents />} />
                <Route path="announcements" element={<ManagementAnnouncements />} />
                <Route path="community" element={<ManagementCommunity />} />
                <Route path="maintenance" element={<ManagementMaintenance />} />
                <Route path="deliveries" element={<ManagementDeliveries />} />
                <Route path="student-preview" element={<ManagementStudentPreview />} />
                <Route path="staff" element={<ManagementStaff />} />
                <Route path="reports" element={<ManagementReports />} />
                <Route path="settings" element={<ManagementSettings />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            <OfflineIndicator />
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
