import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BellRing,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  History,
  Lock,
  MessageSquarePlus,
  PauseCircle,
  PlayCircle,
  Search,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePlatformAdminData } from '../../components/PlatformAdminShell';
import { evaluateInactivityMilestones } from '../../lib/kaalinkLogic';
import {
  approveResidenceReactivation,
  issueFinalClosureNotice,
  permanentlyCloseResidence,
  reviewResidenceRegistration,
  runInactivitySweep,
  toggleResidenceOperationalStatus,
} from '../../lib/platformAdminService';
import type { Residence, ResidenceRegistrationRecord } from '../../types/kaalink';

type QueueTab = 'pending' | 'all_apps' | 'live_residences';

export const PlatformAdminResidences: React.FC = () => {
  const { user, profile } = useAuth();
  const { snapshot, refreshGovernance } = usePlatformAdminData();

  const [tab, setTab] = useState<QueueTab>('pending');
  const [search, setSearch] = useState('');
  const [selectedAppId, setSelectedAppId] = useState<string>('');
  const [selectedResId, setSelectedResId] = useState<string>('');
  const [reviewNotes, setReviewNotes] = useState('');
  const [suspensionReason, setSuspensionReason] = useState('');
  const [closureReason, setClosureReason] = useState('');
  const [ownerRequestedClosure, setOwnerRequestedClosure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshot.registrations
      .filter((r) => (tab === 'pending' ? r.status === 'pending' || r.status === 'info_requested' : true))
      .filter(
        (r) =>
          !q ||
          r.residenceName.toLowerCase().includes(q) ||
          r.ownerName.toLowerCase().includes(q) ||
          r.area.toLowerCase().includes(q) ||
          r.city.toLowerCase().includes(q)
      );
  }, [snapshot.registrations, tab, search]);

  const filteredResidences = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshot.residences.filter(
      (r) =>
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.area.toLowerCase().includes(q) ||
        r.city.toLowerCase().includes(q) ||
        (r.ownerName || '').toLowerCase().includes(q)
    );
  }, [snapshot.residences, search]);

  const selectedApp: ResidenceRegistrationRecord | null = useMemo(() => {
    if (tab === 'live_residences') return null;
    return filteredApps.find((a) => a.id === selectedAppId) || filteredApps[0] || null;
  }, [tab, filteredApps, selectedAppId]);

  const selectedResidence: Residence | null = useMemo(() => {
    if (tab !== 'live_residences') return null;
    return filteredResidences.find((r) => r.id === selectedResId) || filteredResidences[0] || null;
  }, [tab, filteredResidences, selectedResId]);

  const handleDecision = async (decision: 'approved' | 'rejected' | 'info_requested') => {
    if (!user || !selectedApp) return;
    setError(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const result = await reviewResidenceRegistration({
        adminUser: user,
        adminName: profile?.displayName || user.displayName || 'Platform Admin',
        registration: selectedApp,
        decision,
        notes: reviewNotes,
      });
      setReviewNotes('');
      await refreshGovernance();
      setSuccessMsg(
        decision === 'approved'
          ? `Approved "${selectedApp.residenceName}" (${result.approvedResidenceId}). Owner permissions provisioned.`
          : decision === 'info_requested'
          ? `Requested additional details from ${selectedApp.ownerName}.`
          : `Application for "${selectedApp.residenceName}" marked rejected.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update application status.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleResidence = async (suspend: boolean) => {
    if (!user || !selectedResidence) return;
    setError(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      await toggleResidenceOperationalStatus({
        adminUser: user,
        adminName: profile?.displayName || user.displayName || 'Platform Admin',
        residence: selectedResidence,
        suspend,
        reason: suspensionReason,
      });
      setSuspensionReason('');
      await refreshGovernance();
      setSuccessMsg(
        suspend
          ? `Suspended "${selectedResidence.name}". Onboarding and normal operations locked.`
          : `Reactivated "${selectedResidence.name}". Property operations restored.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change residence status.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunInactivitySweep = async () => {
    if (!user) return;
    setError(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const result = await runInactivitySweep(user);
      await refreshGovernance();
      setSuccessMsg(
        result.processed.length > 0
          ? `Checked ${result.checkedCount} residences and issued ${result.processed.length} inactivity notice(s).`
          : `Checked ${result.checkedCount} residences. No new 30/90/150/180-day milestones were due.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run inactivity sweep.');
    } finally {
      setBusy(false);
    }
  };

  const handleApproveReactivation = async () => {
    if (!user || !selectedResidence) return;
    setError(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      await approveResidenceReactivation({
        adminUser: user,
        adminName: profile?.displayName || user.displayName || 'Platform Admin',
        residence: selectedResidence,
        notes: suspensionReason,
      });
      setSuspensionReason('');
      await refreshGovernance();
      setSuccessMsg(`Approved reactivation for "${selectedResidence.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to approve reactivation.');
    } finally {
      setBusy(false);
    }
  };

  const handleIssueFinalNotice = async () => {
    if (!user || !selectedResidence) return;
    setError(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      await issueFinalClosureNotice({
        adminUser: user,
        adminName: profile?.displayName || user.displayName || 'Platform Admin',
        residence: selectedResidence,
      });
      await refreshGovernance();
      setSuccessMsg(`Issued 14-day final closure notice for "${selectedResidence.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to issue final closure notice.');
    } finally {
      setBusy(false);
    }
  };

  const handlePermanentClosure = async () => {
    if (!user || !selectedResidence) return;
    setError(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      await permanentlyCloseResidence({
        adminUser: user,
        adminName: profile?.displayName || user.displayName || 'Platform Admin',
        residence: selectedResidence,
        reason: closureReason,
        ownerRequested: ownerRequestedClosure,
      });
      setClosureReason('');
      setOwnerRequestedClosure(false);
      await refreshGovernance();
      setSuccessMsg(`Permanently closed "${selectedResidence.name}". Audit records retained read-only.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to permanently close residence.');
    } finally {
      setBusy(false);
    }
  };

  const selectedMilestones = useMemo(
    () => (selectedResidence ? evaluateInactivityMilestones(selectedResidence) : null),
    [selectedResidence]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Residence Verification &amp; Lifecycle
          </h1>
          <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
            Inspect onboarding applications, review verification evidence, approve or reject properties, and govern inactivity, reactivation, and permanent closure.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleRunInactivitySweep()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101B2B] px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
          >
            <BellRing className="h-3.5 w-3.5 text-amber-500" />
            <span>Run 6-Month Inactivity Sweep</span>
          </button>
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101B2B] px-3 py-2 w-full sm:w-56">
            <Search className="h-4 w-4 text-[#8B9AAA]" />
            <input
              type="search"
              aria-label="Filter residences or applications"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, city, owner…"
              className="w-full bg-transparent text-xs outline-none"
            />
          </div>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'pending', label: 'Pending Review Queue' },
          { id: 'all_apps', label: 'All Applications' },
          { id: 'live_residences', label: 'Approved & Suspended Residences' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setTab(item.id as QueueTab);
              setError(null);
              setSuccessMsg(null);
            }}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              tab === item.id
                ? 'bg-[#101B2B] dark:bg-[#35D6B0] text-white dark:text-[#101B2B]'
                : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101B2B] text-[#5B6B7D] dark:text-[#8B9AAA]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#35D6B0]/40 bg-[#35D6B0]/10 p-3.5 text-xs text-[#0D8A6D] dark:text-[#35D6B0]">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Master-Detail Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left List */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-[#5B6B7D] dark:text-[#8B9AAA]">
            {tab === 'live_residences'
              ? `Properties (${filteredResidences.length})`
              : `Applications (${filteredApps.length})`}
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[600px] overflow-y-auto">
            {tab !== 'live_residences' ? (
              filteredApps.length === 0 ? (
                <p className="p-8 text-center text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
                  No applications in this queue.
                </p>
              ) : (
                filteredApps.map((app) => {
                  const active = selectedApp?.id === app.id;
                  return (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => setSelectedAppId(app.id)}
                      className={`w-full text-left p-4 transition ${
                        active
                          ? 'bg-[#35D6B0]/10 dark:bg-[#35D6B0]/10'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold truncate">{app.residenceName}</span>
                        <span
                          className={`text-[11px] font-semibold capitalize shrink-0 ${
                            app.status === 'approved'
                              ? 'text-[#0D8A6D] dark:text-[#35D6B0]'
                              : app.status === 'rejected'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-600 dark:text-amber-300'
                          }`}
                        >
                          {app.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA] truncate">
                        {app.ownerName} · {app.area}, {app.city}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#8B9AAA] tabular-nums">
                        {app.approximateRooms} rooms · {app.totalBedCapacity} beds
                      </p>
                    </button>
                  );
                })
              )
            ) : filteredResidences.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
                No registered residences found.
              </p>
            ) : (
              filteredResidences.map((res) => {
                const active = selectedResidence?.id === res.id;
                const opStatus = res.operatingStatus || 'active';
                const isSuspended = res.verificationStatus === 'suspended';
                const statusLabel =
                  opStatus === 'permanently_closed'
                    ? 'Closed'
                    : opStatus === 'pending_reactivation'
                    ? 'Pending Reactivation'
                    : opStatus === 'temporarily_inactive'
                    ? 'Temp. Inactive'
                    : isSuspended || !res.active
                    ? 'Suspended'
                    : 'Operational';
                const statusTone =
                  opStatus === 'permanently_closed' || isSuspended
                    ? 'text-rose-600 dark:text-rose-400'
                    : opStatus === 'temporarily_inactive' || opStatus === 'pending_reactivation'
                    ? 'text-amber-600 dark:text-amber-300'
                    : 'text-[#0D8A6D] dark:text-[#35D6B0]';
                return (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() => setSelectedResId(res.id)}
                    className={`w-full text-left p-4 transition ${
                      active ? 'bg-[#35D6B0]/10' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold truncate">{res.name}</span>
                      <span className={`text-[11px] font-semibold shrink-0 ${statusTone}`}>
                        {statusLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA] truncate">
                      {res.area}, {res.city} · Owner: {res.ownerName || res.ownerUid}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right Detail Inspector */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6">
          {tab !== 'live_residences' && selectedApp ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <p className="text-xs font-medium text-[#0D8A6D] dark:text-[#35D6B0]">
                    {selectedApp.propertyType} · Submitted {new Date(selectedApp.createdAt).toLocaleDateString()}
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold">{selectedApp.residenceName}</h2>
                  <p className="mt-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                    {selectedApp.address} · {selectedApp.area}, {selectedApp.city}
                  </p>
                </div>
                <span className="text-xs font-bold uppercase tracking-wide px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                  {selectedApp.status.replace('_', ' ')}
                </span>
              </div>

              {/* Structured Property Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl bg-[#F4F6F8] dark:bg-[#0B131F] p-3.5 space-y-1">
                  <p className="font-semibold text-[#5B6B7D] dark:text-[#8B9AAA]">Owner / Applicant</p>
                  <p className="font-semibold text-sm">{selectedApp.ownerName}</p>
                  <p>{selectedApp.ownerRoleTitle}</p>
                  <p>{selectedApp.ownerPhone} · {selectedApp.applicantEmail}</p>
                </div>
                <div className="rounded-xl bg-[#F4F6F8] dark:bg-[#0B131F] p-3.5 space-y-1">
                  <p className="font-semibold text-[#5B6B7D] dark:text-[#8B9AAA]">Residence Contacts &amp; Scale</p>
                  <p>{selectedApp.contactPhone} · {selectedApp.contactEmail}</p>
                  <p className="tabular-nums">
                    {selectedApp.buildingCount} buildings ({selectedApp.buildings.join(', ')})
                  </p>
                  <p className="tabular-nums">
                    {selectedApp.approximateRooms} rooms · {selectedApp.totalBedCapacity} bed capacity
                  </p>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <p className="font-semibold text-[#5B6B7D] dark:text-[#8B9AAA]">Description</p>
                  <p className="mt-1 leading-relaxed">{selectedApp.description}</p>
                </div>
                <div>
                  <p className="font-semibold text-[#5B6B7D] dark:text-[#8B9AAA]">Facilities</p>
                  <p className="mt-1">{selectedApp.facilities.join(' · ') || 'None specified'}</p>
                </div>
                <div>
                  <p className="font-semibold text-[#5B6B7D] dark:text-[#8B9AAA]">Supporting Verification Info</p>
                  <p className="mt-1 leading-relaxed">{selectedApp.supportingInfo}</p>
                  {selectedApp.supportingDocUrls && selectedApp.supportingDocUrls.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {selectedApp.supportingDocUrls.map((url, idx) => (
                        <a
                          key={url}
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium hover:underline"
                        >
                          <span>Document {idx + 1}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Decision Controls */}
              {selectedApp.status !== 'approved' && (
                <div className="border-t border-slate-100 dark:border-slate-800 pt-5 space-y-3">
                  <label htmlFor="pa-review-notes" className="block text-xs font-semibold">
                    Administrator Review Note / Decision Reason
                  </label>
                  <textarea
                    id="pa-review-notes"
                    rows={2}
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    placeholder="Required when rejecting or requesting additional information; optional when approving."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                  />
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDecision('approved')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#35D6B0] px-4 py-2.5 text-xs font-semibold text-[#101B2B] hover:opacity-90 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Approve Residence
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDecision('info_requested')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-700 px-4 py-2.5 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 disabled:opacity-50"
                    >
                      <MessageSquarePlus className="h-4 w-4" />
                      Request Info
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDecision('rejected')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 dark:border-rose-800 px-4 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-50"
                    >
                      <XCircle className="h-4 w-4" />
                      Reject
                    </button>
                  </div>
                </div>
              )}

              {/* Verification History */}
              <div className="border-t border-slate-100 dark:border-slate-800 pt-5">
                <h3 className="font-display text-sm font-bold flex items-center gap-2 mb-3">
                  <History className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0]" />
                  Verification History
                </h3>
                <div className="space-y-2">
                  {(selectedApp.history || []).map((entry, idx) => (
                    <div
                      key={`${entry.createdAt}_${idx}`}
                      className="rounded-xl bg-[#F4F6F8] dark:bg-[#0B131F] p-3 text-xs flex flex-col gap-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">
                          {entry.action} · {entry.actorName}
                        </span>
                        <span className="text-[11px] text-[#8B9AAA] tabular-nums">
                          {new Date(entry.createdAt).toLocaleString()}
                        </span>
                      </div>
                      {entry.note && <p className="text-[#5B6B7D] dark:text-[#8B9AAA]">{entry.note}</p>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : tab === 'live_residences' && selectedResidence ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <p className="text-xs font-medium text-[#0D8A6D] dark:text-[#35D6B0]">
                    Residence ID: <span className="font-mono">{selectedResidence.id}</span>
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold">{selectedResidence.name}</h2>
                  <p className="mt-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                    {selectedResidence.address} · {selectedResidence.area}, {selectedResidence.city}
                  </p>
                </div>
                <span
                  className={`text-xs font-bold uppercase ${
                    selectedResidence.operatingStatus === 'permanently_closed' ||
                    selectedResidence.verificationStatus === 'suspended'
                      ? 'text-rose-600 dark:text-rose-400'
                      : selectedResidence.operatingStatus === 'temporarily_inactive' ||
                        selectedResidence.operatingStatus === 'pending_reactivation'
                      ? 'text-amber-600 dark:text-amber-300'
                      : 'text-[#0D8A6D] dark:text-[#35D6B0]'
                  }`}
                >
                  {selectedResidence.operatingStatus === 'permanently_closed'
                    ? 'Permanently Closed'
                    : selectedResidence.operatingStatus === 'pending_reactivation'
                    ? 'Pending Reactivation'
                    : selectedResidence.operatingStatus === 'temporarily_inactive'
                    ? 'Temporarily Inactive'
                    : selectedResidence.verificationStatus === 'suspended' || !selectedResidence.active
                    ? 'Suspended'
                    : 'Operational'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl bg-[#F4F6F8] dark:bg-[#0B131F] p-3.5 space-y-1">
                  <p className="font-semibold text-[#5B6B7D] dark:text-[#8B9AAA]">Owner &amp; Contact</p>
                  <p className="font-semibold">{selectedResidence.ownerName || 'Verified Owner'}</p>
                  <p>{selectedResidence.contactEmail || 'No contact email'}</p>
                  <p>{selectedResidence.contactPhone || 'No contact phone'}</p>
                </div>
                <div className="rounded-xl bg-[#F4F6F8] dark:bg-[#0B131F] p-3.5 space-y-1">
                  <p className="font-semibold text-[#5B6B7D] dark:text-[#8B9AAA]">Inventory &amp; Scale</p>
                  <p className="tabular-nums">Total Rooms: {selectedResidence.totalRooms}</p>
                  <p className="tabular-nums">
                    Bed Capacity: {selectedResidence.totalBedCapacity || selectedResidence.totalRooms}
                  </p>
                  <p>Buildings: {(selectedResidence.buildings || ['Main']).join(', ')}</p>
                </div>
              </div>

              {selectedResidence.suspensionReason && (
                <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-xs text-rose-700 dark:text-rose-300">
                  <strong>Suspension Reason:</strong> {selectedResidence.suspensionReason}
                </div>
              )}

              {/* 6-Month Inactivity Tracking & Closure Lifecycle */}
              {selectedMilestones?.isInactive && (
                <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 p-4 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2 font-semibold text-amber-800 dark:text-amber-200">
                    <span className="flex items-center gap-1.5">
                      <Clock className="h-4 w-4" />
                      Inactivity Duration: {selectedMilestones.inactiveDays} / 180 days
                    </span>
                    {selectedResidence.closureEligibleAt && (
                      <span>
                        6-Month Date: {new Date(selectedResidence.closureEligibleAt).toLocaleDateString('en-KE')}
                      </span>
                    )}
                  </div>
                  {selectedResidence.inactivityReason && (
                    <p className="text-[#5B6B7D] dark:text-[#8B9AAA]">
                      Owner Reason: {selectedResidence.inactivityReason}
                    </p>
                  )}
                  {selectedResidence.reactivationNotes && (
                    <p className="text-[#5B6B7D] dark:text-[#8B9AAA]">
                      Reactivation Notes: {selectedResidence.reactivationNotes}
                    </p>
                  )}
                  <p className="text-[11px] text-[#5B6B7D] dark:text-[#8B9AAA]">
                    Notices sent: 30d ({selectedResidence.reminder30SentAt ? 'Yes' : 'No'}) · 90d (
                    {selectedResidence.reminder90SentAt ? 'Yes' : 'No'}) · 150d (
                    {selectedResidence.reminder150SentAt ? 'Yes' : 'No'}) · Final 14d Notice (
                    {selectedResidence.finalNoticeSentAt ? 'Sent' : 'Not yet'})
                  </p>
                  {selectedResidence.closureGraceDeadline && (
                    <p className="font-semibold text-rose-700 dark:text-rose-300">
                      14-Day Final Notice Deadline:{' '}
                      {new Date(selectedResidence.closureGraceDeadline).toLocaleDateString('en-KE')}
                    </p>
                  )}
                </div>
              )}

              {selectedResidence.operatingStatus === 'permanently_closed' ? (
                <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-4 text-xs text-rose-700 dark:text-rose-300 space-y-1">
                  <p className="font-semibold flex items-center gap-1.5">
                    <Lock className="h-4 w-4" />
                    Permanently Closed Residence
                  </p>
                  {selectedResidence.closureReason && <p>Reason: {selectedResidence.closureReason}</p>}
                  {selectedResidence.retentionHoldUntil && (
                    <p>
                      Audit logs retained read-only until{' '}
                      {new Date(selectedResidence.retentionHoldUntil).toLocaleDateString('en-KE')}.
                    </p>
                  )}
                </div>
              ) : (
                <div className="border-t border-slate-100 dark:border-slate-800 pt-5 space-y-5">
                  {selectedResidence.operatingStatus === 'pending_reactivation' && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                        Owner requested reactivation — review property details and restore operation:
                      </p>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleApproveReactivation()}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#35D6B0] px-4 py-2.5 text-xs font-semibold text-[#101B2B] hover:opacity-90 disabled:opacity-50"
                      >
                        <PlayCircle className="h-4 w-4" />
                        Approve Reactivation
                      </button>
                    </div>
                  )}

                  {selectedResidence.operatingStatus === 'temporarily_inactive' &&
                    selectedMilestones?.eligibleForClosureReview &&
                    !selectedResidence.finalNoticeSentAt && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleIssueFinalNotice()}
                        className="inline-flex items-center gap-2 rounded-xl border border-amber-300 dark:border-amber-700 px-4 py-2.5 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 disabled:opacity-50"
                      >
                        <BellRing className="h-4 w-4" />
                        Issue 14-Day Final Closure Notice
                      </button>
                    )}

                  {selectedResidence.active &&
                  selectedResidence.verificationStatus !== 'suspended' &&
                  (!selectedResidence.operatingStatus || selectedResidence.operatingStatus === 'active') ? (
                    <div className="space-y-2.5">
                      <label htmlFor="pa-suspend-reason" className="block text-xs font-semibold">
                        Suspension Reason (required to suspend operations)
                      </label>
                      <input
                        id="pa-suspend-reason"
                        type="text"
                        value={suspensionReason}
                        onChange={(e) => setSuspensionReason(e.target.value)}
                        placeholder="e.g. Compliance verification pending or safety audit"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleToggleResidence(true)}
                        className="inline-flex items-center gap-2 rounded-xl border border-rose-300 dark:border-rose-800 px-4 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-50"
                      >
                        <PauseCircle className="h-4 w-4" />
                        Suspend Residence
                      </button>
                    </div>
                  ) : (
                    selectedResidence.verificationStatus === 'suspended' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleToggleResidence(false)}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#35D6B0] px-4 py-2.5 text-xs font-semibold text-[#101B2B] hover:opacity-90 disabled:opacity-50"
                      >
                        <PlayCircle className="h-4 w-4" />
                        Reactivate Suspended Residence
                      </button>
                    )
                  )}

                  {/* Permanent Closure Controls */}
                  <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-2.5">
                    <label htmlFor="pa-close-reason" className="block text-xs font-semibold text-rose-700 dark:text-rose-400">
                      Permanent Residence Closure (Retains 1-Year Audit Hold)
                    </label>
                    <input
                      id="pa-close-reason"
                      type="text"
                      value={closureReason}
                      onChange={(e) => setClosureReason(e.target.value)}
                      placeholder="Closure reason (e.g. 6-month inactivity grace expired or owner shutdown request)"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-xs outline-none"
                    />
                    <label className="flex items-center gap-2 text-xs text-[#5B6B7D] dark:text-[#8B9AAA] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ownerRequestedClosure}
                        onChange={(e) => setOwnerRequestedClosure(e.target.checked)}
                        className="h-3.5 w-3.5 accent-[#35D6B0]"
                      />
                      <span>Owner explicitly requested permanent closure</span>
                    </label>
                    <button
                      type="button"
                      disabled={
                        busy ||
                        (!ownerRequestedClosure && !selectedMilestones?.eligibleForFinalClosure)
                      }
                      onClick={() => void handlePermanentClosure()}
                      className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                      <XCircle className="h-4 w-4" />
                      Permanently Close Residence
                    </button>
                    {!ownerRequestedClosure && !selectedMilestones?.eligibleForFinalClosure && (
                      <p className="text-[11px] text-[#8B9AAA]">
                        Inactivity closure requires 180 inactive days and expiration of the 14-day final notice grace period, unless owner-requested.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="py-16 text-center text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
              <Building2 className="h-8 w-8 mx-auto mb-2 opacity-50" />
              Select an item from the list to inspect verification details.
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
