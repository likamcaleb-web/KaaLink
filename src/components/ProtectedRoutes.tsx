import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  canAccessManagementPortal,
  canAccessPlatformAdminPortal,
  canAccessStudentPortal,
  canAccessStudentPreview,
  canManageStaffAndSettings,
} from '../lib/kaalinkLogic';

const LoadingGate: React.FC<{ label?: string }> = ({ label = 'Verifying session…' }) => (
  <div className="min-h-screen flex flex-col items-center justify-center bg-[#F4F6F8] dark:bg-[#0B131F] p-6">
    <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#101B2B] dark:border-[#35D6B0] border-t-transparent" />
    <p className="mt-3 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">{label}</p>
  </div>
);

function buildAuthRedirect(pathname: string, search: string): string {
  const full = `${pathname}${search || ''}`;
  return `/auth?next=${encodeURIComponent(full)}`;
}

export const RequireVerifiedAuth: React.FC = () => {
  const { authReady, dataLoading, user } = useAuth();
  const location = useLocation();

  if (!authReady || dataLoading) return <LoadingGate />;
  if (!user) return <Navigate to={buildAuthRedirect(location.pathname, location.search)} replace />;
  if (!user.emailVerified) return <Navigate to="/auth?mode=verify" replace />;
  return <Outlet />;
};

export const RequireApprovedStudent: React.FC = () => {
  const { authReady, dataLoading, user, effectiveRole, activeMembership, accountStatus } = useAuth();
  const location = useLocation();

  if (!authReady || dataLoading) return <LoadingGate label="Loading residence access…" />;
  if (!user) return <Navigate to={buildAuthRedirect(location.pathname, location.search)} replace />;
  if (!user.emailVerified) return <Navigate to="/auth?mode=verify" replace />;

  if (accountStatus === 'suspended' || accountStatus === 'deleted') {
    return <Navigate to="/onboarding" replace />;
  }

  if (!canAccessStudentPortal(effectiveRole, activeMembership?.status, accountStatus)) {
    return <Navigate to="/onboarding" replace />;
  }

  return <Outlet />;
};

export const RequireManagementAccess: React.FC = () => {
  const { authReady, dataLoading, user, effectiveRole, staffAssignments, accountStatus } = useAuth();
  const location = useLocation();

  if (!authReady || dataLoading) return <LoadingGate label="Checking management permissions…" />;
  if (!user) return <Navigate to={buildAuthRedirect(location.pathname, location.search)} replace />;
  if (!user.emailVerified) return <Navigate to="/auth?mode=verify" replace />;

  if (accountStatus === 'suspended' || accountStatus === 'deleted') {
    return <Navigate to="/onboarding" replace />;
  }

  const hasExplicitActiveStaff = staffAssignments.some((s) => s.active);
  if (!canAccessManagementPortal(effectiveRole, hasExplicitActiveStaff)) {
    return (
      <Navigate
        to="/access-denied"
        state={{
          required: 'Assigned Residence Owner, Residence Admin, or Caretaker',
          from: location.pathname,
        }}
        replace
      />
    );
  }

  return <Outlet />;
};

export const RequireManagementAdminAccess: React.FC = () => {
  const { authReady, dataLoading, user, effectiveRole, activeStaff } = useAuth();
  const location = useLocation();

  if (!authReady || dataLoading) return <LoadingGate label="Checking residence admin permissions…" />;
  if (!user) return <Navigate to={buildAuthRedirect(location.pathname, location.search)} replace />;

  if (!canManageStaffAndSettings(effectiveRole, activeStaff?.role ?? null)) {
    return (
      <Navigate
        to="/access-denied"
        state={{ required: 'Residence Owner or Residence Administrator', from: location.pathname }}
        replace
      />
    );
  }

  return <Outlet />;
};

export const RequireStudentPreviewAccess: React.FC = () => {
  const { authReady, dataLoading, user, activeStaff, accountStatus } = useAuth();
  const location = useLocation();

  if (!authReady || dataLoading) return <LoadingGate label="Checking student preview permission…" />;
  if (!user) return <Navigate to={buildAuthRedirect(location.pathname, location.search)} replace />;

  if (
    !canAccessStudentPreview({
      staffRole: activeStaff?.role,
      staffActive: activeStaff?.active,
      canPreviewStudent: activeStaff?.canPreviewStudent,
      accountStatus,
    })
  ) {
    return (
      <Navigate
        to="/access-denied"
        state={{
          required: 'Residence Owner, Residence Admin, or Caretaker authorised for Student Preview',
          from: location.pathname,
        }}
        replace
      />
    );
  }

  return <Outlet />;
};

export const RequirePlatformAdmin: React.FC = () => {
  const { authReady, dataLoading, user, effectiveRole, isPlatformAdmin, accountStatus } = useAuth();
  const location = useLocation();

  if (!authReady || dataLoading) return <LoadingGate label="Verifying platform governance access…" />;
  if (!user) return <Navigate to={buildAuthRedirect(location.pathname, location.search)} replace />;
  if (!user.emailVerified) return <Navigate to="/auth?mode=verify" replace />;

  if (accountStatus === 'suspended' || accountStatus === 'deleted') {
    return <Navigate to="/onboarding" replace />;
  }

  if (!isPlatformAdmin || !canAccessPlatformAdminPortal(effectiveRole)) {
    return (
      <Navigate
        to="/access-denied"
        state={{ required: 'KaaLink Platform Administrator', from: location.pathname }}
        replace
      />
    );
  }

  return <Outlet />;
};
