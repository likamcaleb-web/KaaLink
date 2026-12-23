import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { resolvePostLoginRoute } from '../lib/kaalinkLogic';

export const AccessDeniedPage: React.FC = () => {
  const { user, profile, effectiveRole, activeMembership, staffAssignments, isPlatformAdmin, accountStatus } =
    useAuth();
  const location = useLocation();
  const state = (location.state as { required?: string; from?: string } | null) || null;

  const returnPath = user
    ? resolvePostLoginRoute({
        effectiveRole,
        membershipStatus: activeMembership?.status,
        accountStatus,
        accountType: profile?.accountType,
        hasActiveStaff: staffAssignments.some((s) => s.active),
        isPlatformAdmin,
      })
    : '/';

  return (
    <div className="min-h-screen bg-[#F4F6F8] dark:bg-[#0B131F] text-[#101B2B] dark:text-[#F4F6F8] flex flex-col">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#101B2B]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 sm:px-6 h-16">
          <Link to="/" className="whitespace-nowrap shrink-0">
            <BrandMark />
          </Link>
          <ThemeToggle variant="compact" />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-7 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold">Access Restricted</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#5B6B7D] dark:text-[#8B9AAA]">
            {state?.required
              ? `This section requires ${state.required} permissions.`
              : 'Your current account role does not have permission to view this page.'}
          </p>
          {user && (
            <div className="mt-4 rounded-xl bg-[#F4F6F8] dark:bg-[#0B131F] p-3 text-xs text-[#5B6B7D] dark:text-[#8B9AAA] space-y-1">
              <p>
                Signed in as <strong className="text-[#101B2B] dark:text-[#F4F6F8]">{user.email}</strong>
              </p>
              <p className="capitalize">
                Current Role: <strong className="text-[#101B2B] dark:text-[#F4F6F8]">{effectiveRole.replace('_', ' ')}</strong>
              </p>
            </div>
          )}

          <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
            <Link
              to={returnPath}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-4 py-2.5 text-sm font-semibold text-white dark:text-[#101B2B]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Return to My Portal</span>
            </Link>
            <Link
              to="/"
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Home
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
};
