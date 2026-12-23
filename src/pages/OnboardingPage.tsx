import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  KeyRound,
  LogOut,
  ShieldAlert,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { BrandMark } from '../components/BrandMark';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  canAccessManagementPortal,
  canAccessPlatformAdminPortal,
  formatStudentInstitution,
  isInviteCodeUsable,
  isResidenceOperational,
  isValidInviteFormat,
  normalizeInviteCode,
  sanitizeText,
} from '../lib/kaalinkLogic';
import type { InvitationCodeRecord, Residence } from '../types/kaalink';

export const OnboardingPage: React.FC = () => {
  const {
    user,
    profile,
    privateProfile,
    activeMembership,
    staffAssignments,
    myRegistrations,
    accountStatus,
    effectiveRole,
    residenceRegistrationEligibility,
    logout,
    updateUserProfiles,
    reloadUserData,
  } = useAuth();
  const navigate = useNavigate();

  const [residences, setResidences] = useState<Residence[]>([]);
  const [loadingRes, setLoadingRes] = useState(true);

  const [inviteCode, setInviteCode] = useState('');
  const [verifiedInvite, setVerifiedInvite] = useState<InvitationCodeRecord | null>(null);
  const [selectedResidenceId, setSelectedResidenceId] = useState('');
  const [studentName, setStudentName] = useState(profile?.displayName || user?.displayName || '');
  const [phone, setPhone] = useState(privateProfile?.phone || '');
  const [universityId, setUniversityId] = useState(privateProfile?.universityId || '');
  const [institution, setInstitution] = useState('');
  const [course, setCourse] = useState(profile?.course || '');
  const [note, setNote] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (profile?.displayName && !studentName) setStudentName(profile.displayName);
    if (privateProfile?.phone && !phone) setPhone(privateProfile.phone);
    if (privateProfile?.universityId && !universityId) setUniversityId(privateProfile.universityId);
    if (profile?.course && !course) setCourse(profile.course);
  }, [profile, privateProfile, studentName, phone, universityId, course]);

  const fetchResidences = async () => {
    setLoadingRes(true);
    try {
      const snap = await getDocs(query(collection(db, 'residences'), where('active', '==', true), limit(40)));
      const list = snap.docs.map((d) => ({ ...(d.data() as Residence), id: d.id }));
      setResidences(list);
      if (list.length > 0 && !selectedResidenceId) setSelectedResidenceId(list[0].id);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'residences');
    } finally {
      setLoadingRes(false);
    }
  };

  useEffect(() => {
    void fetchResidences();
  }, []);

  useEffect(() => {
    if (accountStatus === 'active' && activeMembership?.status === 'approved') {
      navigate('/student', { replace: true });
    }
  }, [accountStatus, activeMembership, navigate]);

  const isSuspended = accountStatus === 'suspended' || activeMembership?.status === 'suspended';

  const handleVerifyInvite = async () => {
    setError(null);
    setSuccessMsg(null);
    if (isSuspended) {
      setError('This account or membership is currently suspended.');
      return;
    }
    const normalized = normalizeInviteCode(inviteCode);
    setInviteCode(normalized);

    if (!isValidInviteFormat(normalized)) {
      setError('Enter a valid invitation code (e.g. KAA-CHIR-2026).');
      return;
    }
    if (!user) {
      setError('Please sign in with a verified account first.');
      return;
    }

    setBusy(true);
    try {
      // Layer 1: Firestore direct document lookup (list is forbidden for students)
      const codeSnap = await getDoc(doc(db, 'invitationCodes', normalized));
      if (!codeSnap.exists()) {
        setError('Invitation code was not found. Check with your residence caretaker.');
        setVerifiedInvite(null);
        return;
      }
      const rawData = codeSnap.data();
      const codeRecord: InvitationCodeRecord = {
        ...(rawData as InvitationCodeRecord),
        expiresAt:
          rawData.expiresAt && typeof rawData.expiresAt === 'object' && 'toDate' in rawData.expiresAt
            ? rawData.expiresAt.toDate().toISOString()
            : rawData.expiresAt,
      };
      const usability = isInviteCodeUsable(codeRecord);
      if (!usability.usable) {
        setError(usability.reason || 'This invitation code is inactive or expired.');
        setVerifiedInvite(null);
        return;
      }

      // Layer 2: Authenticated backend verification + rate-limit + expiry + operational residence + HMAC check
      const idToken = await user.getIdToken();
      const res = await fetch('/api/invitations/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ code: normalized, residenceId: codeRecord.residenceId }),
      });
      const backendData = await res.json();
      if (!res.ok || !backendData.ok) {
        setError(backendData.error || 'Invitation code failed backend verification.');
        setVerifiedInvite(null);
        return;
      }

      setVerifiedInvite(codeRecord);
      setSelectedResidenceId(codeRecord.residenceId);
      setSuccessMsg(`Code verified for ${codeRecord.residenceName}. Complete your details below to request approval.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to validate invitation code.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitJoinRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || isSuspended) return;
    setError(null);
    setSuccessMsg(null);

    const targetResId = verifiedInvite?.residenceId || selectedResidenceId;
    const targetRes = residences.find((r) => r.id === targetResId);
    if (!targetResId) {
      setError('Please select a residence or verify an invitation code first.');
      return;
    }
    if (targetRes && !isResidenceOperational(targetRes)) {
      setError('This residence is not currently accepting onboarding requests.');
      return;
    }
    if (studentName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }

    setBusy(true);
    try {
      await updateUserProfiles({
        displayName: studentName,
        phone,
        universityId,
        course,
      });

      const membershipId = `${targetResId}_${user.uid}`;
      const batch = writeBatch(db);
      const memPayload: Record<string, unknown> = {
        uid: user.uid,
        residenceId: targetResId,
        residenceName: sanitizeText(verifiedInvite?.residenceName || targetRes?.name || targetResId, 120),
        studentName: sanitizeText(studentName, 80),
        studentUniversity: formatStudentInstitution(institution, course),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (verifiedInvite?.code) memPayload.inviteCode = verifiedInvite.code;
      if (note.trim()) memPayload.note = sanitizeText(note, 300);

      batch.set(doc(db, 'memberships', membershipId), memPayload);
      batch.update(doc(db, 'users', user.uid), {
        activeResidenceId: targetResId,
        activeResidenceName: sanitizeText(verifiedInvite?.residenceName || targetRes?.name || '', 120),
        membershipStatus: 'pending',
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      await reloadUserData();
      setSuccessMsg('Join request submitted! Management will review your room assignment shortly.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `memberships/${targetResId}_${user.uid}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F8] dark:bg-[#0B131F] text-[#101B2B] dark:text-[#F4F6F8]">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#101B2B]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 sm:px-6 h-16">
          <Link to="/" className="whitespace-nowrap shrink-0">
            <BrandMark />
          </Link>
          <div className="flex items-center gap-3">
            {canAccessPlatformAdminPortal(effectiveRole) && (
              <Link
                to="/platform-admin"
                className="rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-3.5 py-2 text-xs font-semibold text-white dark:text-[#101B2B] whitespace-nowrap shrink-0"
              >
                Platform Admin
              </Link>
            )}
            {canAccessManagementPortal(effectiveRole, staffAssignments.some((s) => s.active)) && (
              <Link
                to="/management"
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Open Management
              </Link>
            )}
            {residenceRegistrationEligibility.allowed && (
              <Link
                to="/register-residence"
                className="hidden sm:inline-flex rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                Register a Residence
              </Link>
            )}
            <ThemeToggle variant="compact" />
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-10">
        <div className="mb-8">
          <p className="text-xs font-medium text-[#0D8A6D] dark:text-[#35D6B0]">
            Residence Onboarding · {user?.email}
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight">
            Connect to your student residence
          </h1>
          <p className="mt-2 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
            Private residence notices, FixIt requests, and community threads unlock once management approves your room membership.
          </p>
        </div>

        {/* Residence registration applications belong to dedicated property owner accounts */}

        {/* Suspended Account / Membership Lockout */}
        {isSuspended && (
          <div className="mb-6 rounded-2xl border border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-6 flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-lg font-bold text-rose-800 dark:text-rose-200">
                {accountStatus === 'suspended' ? 'Account Suspended' : 'Residence Membership Suspended'}
              </h2>
              <p className="mt-1 text-sm text-rose-700 dark:text-rose-300">
                {accountStatus === 'suspended'
                  ? 'Your KaaLink account has been temporarily suspended by Platform Administration. Portal actions are disabled.'
                  : 'Your residence membership is currently suspended by residence administration. Contact your residence office for assistance.'}
              </p>
            </div>
          </div>
        )}

        {/* Residence Owner Application Tracking Banner */}
        {myRegistrations.length > 0 && (
          <div className="mb-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#0D8A6D] dark:text-[#35D6B0]">
                Your Residence Registration Application
              </p>
              <p className="mt-1 text-sm font-bold">
                {myRegistrations[0].residenceName} · Status:{' '}
                <span className="capitalize">{myRegistrations[0].status.replace('_', ' ')}</span>
              </p>
              {myRegistrations[0].reviewNotes && (
                <p className="mt-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                  Admin Note: {myRegistrations[0].reviewNotes}
                </p>
              )}
            </div>
            <Link
              to="/register-residence"
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap self-start sm:self-auto"
            >
              Inspect Application
            </Link>
          </div>
        )}

        {/* Current Membership Status Banner */}
        {activeMembership && (
          <div className="mb-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                {activeMembership.status === 'pending' ? (
                  <Clock className="h-5 w-5 text-amber-500 mt-0.5 shrink-0" />
                ) : (
                  <ShieldAlert className="h-5 w-5 text-rose-500 mt-0.5 shrink-0" />
                )}
                <div>
                  <h2 className="font-display text-lg font-bold">
                    {activeMembership.status === 'pending'
                      ? 'Membership Request Pending Review'
                      : `Membership ${activeMembership.status}`}
                  </h2>
                  <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
                    Residence: <strong className="text-[#101B2B] dark:text-[#F4F6F8]">{activeMembership.residenceName || activeMembership.residenceId}</strong>
                    {activeMembership.inviteCode ? ` · Invite Code ${activeMembership.inviteCode}` : ''}
                  </p>
                  {activeMembership.note && (
                    <p className="mt-1 text-xs text-[#8B9AAA]">Note: {activeMembership.note}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void reloadUserData()}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                Refresh Status
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-sm text-rose-700 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {successMsg && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#35D6B0]/40 bg-[#35D6B0]/10 p-3.5 text-sm text-[#0D8A6D] dark:text-[#35D6B0]">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Invite Code Verification */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6">
            <div className="flex items-center gap-2.5">
              <KeyRound className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0]" />
              <h2 className="font-display text-lg font-bold">Have an Invitation Code?</h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#5B6B7D] dark:text-[#8B9AAA]">
              Your residence caretaker issues an uppercase invitation code (e.g. <span className="font-mono">KAA-CHIR-2026</span>). Codes are verified by the KaaLink backend before linking.
            </p>
            <div className="mt-4 space-y-3">
              <label htmlFor="invite-code" className="sr-only">
                Invitation Code
              </label>
              <input
                id="invite-code"
                type="text"
                disabled={isSuspended}
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="KAA-CHIR-2026"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 font-mono text-sm uppercase tracking-wider outline-none focus:border-[#35D6B0] disabled:opacity-50"
              />
              <button
                type="button"
                disabled={busy || isSuspended || !inviteCode.trim()}
                onClick={() => void handleVerifyInvite()}
                className="w-full rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] py-2.5 text-sm font-semibold text-white dark:text-[#101B2B] hover:opacity-90 disabled:opacity-50 min-h-[44px]"
              >
                {busy ? 'Verifying…' : 'Verify Invitation Code'}
              </button>
            </div>
          </div>

          {/* Profile & Join Request Form */}
          <form
            onSubmit={handleSubmitJoinRequest}
            className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <Building2 className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0]" />
              <h2 className="font-display text-lg font-bold">Student Profile &amp; Join Request</h2>
            </div>

            <div>
              <label htmlFor="res-select" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                Target Residence
              </label>
              {loadingRes ? (
                <div className="mt-1.5 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
              ) : (
                <select
                  id="res-select"
                  value={verifiedInvite?.residenceId || selectedResidenceId}
                  disabled={!!verifiedInvite}
                  onChange={(e) => setSelectedResidenceId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                >
                  {residences.length === 0 && <option value="">No active residences listed yet</option>}
                  {residences.map((res) => (
                    <option key={res.id} value={res.id}>
                      {res.name} · {res.area}, {res.city}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="ob-name" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                  Full Name
                </label>
                <input
                  id="ob-name"
                  type="text"
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                />
              </div>
              <div>
                <label htmlFor="ob-phone" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                  Phone Number
                </label>
                <input
                  id="ob-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+254 712 348 910"
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="ob-inst" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                  University / College
                </label>
                <input
                  id="ob-inst"
                  type="text"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder="University, College, or Independent"
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                />
              </div>
              <div>
                <label htmlFor="ob-reg" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                  Student ID / Reg. No.
                </label>
                <input
                  id="ob-reg"
                  type="text"
                  value={universityId}
                  onChange={(e) => setUniversityId(e.target.value)}
                  placeholder="Student ID number"
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                />
              </div>
              <div>
                <label htmlFor="ob-course" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                  Course / Programme
                </label>
                <input
                  id="ob-course"
                  type="text"
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                  placeholder="e.g. BSc. Computer Science"
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="ob-note" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                Room Preference or Move-In Note (optional)
              </label>
              <textarea
                id="ob-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Prefer quiet Block A single room, moving in 5th Jan."
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
              />
            </div>

            <button
              type="submit"
              disabled={busy || isSuspended || (!verifiedInvite && !selectedResidenceId) || activeMembership?.status === 'pending'}
              className="w-full rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] py-3 text-sm font-semibold text-white dark:text-[#101B2B] hover:opacity-90 disabled:opacity-50 min-h-[44px]"
            >
              {isSuspended
                ? 'Onboarding Disabled (Suspended)'
                : activeMembership?.status === 'pending'
                ? 'Request Already Pending Review'
                : busy
                ? 'Submitting Request…'
                : 'Submit Residence Joining Request'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};
