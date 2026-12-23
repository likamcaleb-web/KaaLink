import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  GraduationCap,
  LogOut,
  Plus,
  Shield,
  ShieldAlert,
} from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { BrandMark } from '../components/BrandMark';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';
import { isResidenceOperational } from '../lib/kaalinkLogic';
import type { Residence } from '../types/kaalink';

export const PortalsPage: React.FC = () => {
  const {
    user,
    profile,
    accountStatus,
    activeMembership,
    staffAssignments,
    isPlatformAdmin,
    myRegistrations,
    residenceRegistrationEligibility,
    logout,
  } = useAuth();
  const navigate = useNavigate();

  const [residenceMap, setResidenceMap] = useState<Record<string, Residence>>({});

  const activeStaffAssignments = staffAssignments.filter((s) => s.active);

  useEffect(() => {
    const ids = Array.from(new Set(activeStaffAssignments.map((s) => s.residenceId).filter(Boolean)));
    if (ids.length === 0) return;

    let cancelled = false;
    (async () => {
      const next: Record<string, Residence> = {};
      await Promise.all(
        ids.map(async (id) => {
          try {
            const snap = await getDoc(doc(db, 'residences', id));
            if (snap.exists()) {
              next[id] = { ...(snap.data() as Residence), id: snap.id };
            }
          } catch {
            // ignore inaccessible doc
          }
        })
      );
      if (!cancelled) setResidenceMap(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [activeStaffAssignments.map((s) => s.residenceId).join(',')]);

  const handleSignOut = async () => {
    await logout();
    navigate('/');
  };

  if (accountStatus === 'suspended') {
    return (
      <div className="min-h-screen bg-[#F4F6F8] dark:bg-[#0B131F] text-[#101B2B] dark:text-[#F4F6F8] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-[#101B2B] p-7 text-center">
          <ShieldAlert className="h-10 w-10 text-rose-500 mx-auto" />
          <h1 className="mt-4 font-display text-2xl font-bold">Account Suspended</h1>
          <p className="mt-2 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
            Your KaaLink account ({user?.email}) has been temporarily suspended by Platform Administration. Contact support for assistance.
          </p>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="mt-6 w-full rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] py-2.5 text-sm font-semibold text-white dark:text-[#101B2B]"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F6F8] dark:bg-[#0B131F] text-[#101B2B] dark:text-[#F4F6F8]">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#101B2B]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 sm:px-6 h-16">
          <Link to="/" className="whitespace-nowrap shrink-0">
            <BrandMark />
          </Link>
          <div className="flex items-center gap-3">
            <ThemeToggle variant="compact" />
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 sm:px-6 py-10 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#0D8A6D] dark:text-[#35D6B0]">
              Signed in as {profile?.displayName || user?.displayName || user?.email}
            </p>
            <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight">
              Choose Your KaaLink Portal
            </h1>
            <p className="mt-1.5 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
              Your account is authorized for multiple workspaces. Select a portal below.
            </p>
          </div>
          {residenceRegistrationEligibility.allowed && (
            <Link
              to="/register-residence"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101B2B] px-4 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap self-start sm:self-auto"
            >
              <Plus className="h-3.5 w-3.5 text-[#0D8A6D] dark:text-[#35D6B0]" />
              <span>Register Another Residence</span>
            </Link>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Platform Governance Portal (STRICTLY Platform Admins only) */}
          {isPlatformAdmin && (
            <Link
              to="/platform-admin"
              className="group rounded-2xl border border-[#35D6B0]/50 bg-[#101B2B] text-[#F4F6F8] p-6 flex flex-col justify-between transition hover:border-[#35D6B0]"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#35D6B0]/15 text-[#35D6B0]">
                    <Shield className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-semibold text-[#35D6B0]">Network Governance</span>
                </div>
                <h2 className="mt-4 font-display text-xl font-bold">Platform Administration</h2>
                <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">
                  Review hostel onboarding applications, approve or suspend properties, manage platform administrators, and inspect audit logs.
                </p>
              </div>
              <div className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#35D6B0]">
                <span>Open Platform Admin</span>
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </div>
            </Link>
          )}

          {/* Residence Management Portals per assigned residence */}
          {activeStaffAssignments.map((assignment) => {
            const res = residenceMap[assignment.residenceId];
            const operational = res ? isResidenceOperational(res) : true;
            return (
              <Link
                key={assignment.id}
                to={`/management?residence=${encodeURIComponent(assignment.residenceId)}`}
                className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 flex flex-col justify-between transition hover:border-[#35D6B0]/70"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-[#0D8A6D] dark:text-[#35D6B0]">
                      <Building2 className="h-6 w-6" />
                    </div>
                    <span className="text-xs font-semibold capitalize text-[#0D8A6D] dark:text-[#35D6B0]">
                      {assignment.role.replace('_', ' ')}
                    </span>
                  </div>
                  <h2 className="mt-4 font-display text-xl font-bold">
                    {res?.name || assignment.residenceId}
                  </h2>
                  <p className="mt-1.5 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
                    {res ? `${res.area}, ${res.city}` : 'Residence Management Dashboard'}
                    {!operational ? ' · Currently Suspended' : ''}
                  </p>
                </div>
                <div className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#0D8A6D] dark:text-[#35D6B0]">
                  <span>Open Residence Management</span>
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                </div>
              </Link>
            );
          })}

          {/* Residence Management Portals require explicit active staff assignment */}

          {/* Student Portal */}
          {activeMembership?.status === 'approved' && (
            <Link
              to="/student"
              className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 flex flex-col justify-between transition hover:border-[#35D6B0]/70"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-[#0D8A6D] dark:text-[#35D6B0]">
                    <GraduationCap className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-semibold text-[#5B6B7D] dark:text-[#8B9AAA]">
                    Resident · Room {activeMembership.roomNumber || 'Assigned'}
                  </span>
                </div>
                <h2 className="mt-4 font-display text-xl font-bold">
                  Student Residence Portal
                </h2>
                <p className="mt-1.5 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
                  {activeMembership.residenceName || activeMembership.residenceId} · Notices, FixIt maintenance, parcels, and community.
                </p>
              </div>
              <div className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#0D8A6D] dark:text-[#35D6B0]">
                <span>Open Student Portal</span>
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </div>
            </Link>
          )}
        </div>

        {myRegistrations.length > 0 && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold">
                Residence Applications ({myRegistrations.length})
              </p>
              <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA] mt-0.5">
                Latest: {myRegistrations[0].residenceName} · Status:{' '}
                <span className="capitalize font-semibold">{myRegistrations[0].status.replace('_', ' ')}</span>
              </p>
            </div>
            <Link
              to="/register-residence"
              className="text-xs font-semibold text-[#0D8A6D] dark:text-[#35D6B0] hover:underline whitespace-nowrap"
            >
              View or update applications →
            </Link>
          </div>
        )}
      </main>
    </div>
  );
};
