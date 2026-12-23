import React, { useMemo, useState } from 'react';
import { AlertCircle, ArrowRightLeft, CheckCircle2, Eye, Lock, Plus, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePortalData } from '../../context/PortalDataContext';
import { canManageStaffAndSettings, canManageStaffRole } from '../../lib/kaalinkLogic';
import type { StaffRole } from '../../types/kaalink';

export const ManagementStaff: React.FC = () => {
  const { user } = useAuth();
  const {
    mode,
    staff,
    activeResidence,
    activeResidenceRole,
    activeStaffRecord,
    activeResidenceOperational,
    upsertStaffMember,
    toggleStaffStudentPreview,
    transferResidenceOwnership,
  } = usePortalData();

  const actorRole = mode === 'demo' ? 'residence_owner' : activeResidenceRole;
  const explicitRole = mode === 'demo' ? 'residence_owner' : activeStaffRecord?.role;
  const isOwner =
    mode === 'demo' ||
    explicitRole === 'residence_owner' ||
    (Boolean(user?.uid) && activeResidence?.ownerUid === user?.uid);
  const isPermanentlyClosed = activeResidence?.operatingStatus === 'permanently_closed';

  const canEditStaff =
    (mode === 'demo' || canManageStaffAndSettings(actorRole, explicitRole)) &&
    activeResidenceOperational;

  const canAssignAdmin = canManageStaffRole({
    actorRole,
    targetRole: 'residence_admin',
    explicitStaffRole: explicitRole,
  });
  const canAssignOwner = canManageStaffRole({
    actorRole,
    targetRole: 'residence_owner',
    explicitStaffRole: explicitRole,
  });

  const [uid, setUid] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [role, setRole] = useState<StaffRole>('caretaker');
  const [busy, setBusy] = useState(false);
  const [previewBusyId, setPreviewBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const transferCandidates = useMemo(
    () =>
      staff.filter(
        (s) => s.active && s.uid !== (activeResidence?.ownerUid || user?.uid || '')
      ),
    [staff, activeResidence?.ownerUid, user?.uid]
  );

  const [selectedCandidateUid, setSelectedCandidateUid] = useState('');
  const [targetOwnerUid, setTargetOwnerUid] = useState('');
  const [targetOwnerName, setTargetOwnerName] = useState('');
  const [targetOwnerEmail, setTargetOwnerEmail] = useState('');
  const [demoteSelfToAdmin, setDemoteSelfToAdmin] = useState(true);
  const [transferConfirm, setTransferConfirm] = useState('');
  const [transferBusy, setTransferBusy] = useState(false);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditStaff || !uid.trim() || !displayName.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await upsertStaffMember({
        uid,
        displayName,
        staffEmail,
        role,
        active: true,
      });
      setUid('');
      setDisplayName('');
      setStaffEmail('');
      setSuccessMsg('Staff role updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save staff role.');
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePreview = async (staffId: string, nextValue: boolean) => {
    if (!canEditStaff) return;
    setPreviewBusyId(staffId);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await toggleStaffStudentPreview({ staffId, canPreviewStudent: nextValue });
      setSuccessMsg(
        nextValue
          ? 'Caretaker read-only Student Preview enabled.'
          : 'Caretaker read-only Student Preview revoked.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update Student Preview permission.');
    } finally {
      setPreviewBusyId(null);
    }
  };

  const handleSelectCandidate = (candidateUid: string) => {
    setSelectedCandidateUid(candidateUid);
    const found = transferCandidates.find((c) => c.uid === candidateUid);
    if (found) {
      setTargetOwnerUid(found.uid);
      setTargetOwnerName(found.displayName);
      setTargetOwnerEmail(found.staffEmail || '');
    } else {
      setTargetOwnerUid('');
      setTargetOwnerName('');
      setTargetOwnerEmail('');
    }
  };

  const handleTransferOwnership = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner || isPermanentlyClosed) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!targetOwnerUid.trim() || !targetOwnerName.trim()) {
      setErrorMsg('Select a staff member or enter the new owner UID and full name.');
      return;
    }
    if (transferConfirm.trim().toUpperCase() !== 'TRANSFER') {
      setErrorMsg('Type TRANSFER in the confirmation box to transfer primary ownership.');
      return;
    }
    setTransferBusy(true);
    try {
      await transferResidenceOwnership({
        targetUid: targetOwnerUid.trim(),
        targetName: targetOwnerName.trim(),
        targetEmail: targetOwnerEmail.trim() || undefined,
        demoteSelfToAdmin,
      });
      setSelectedCandidateUid('');
      setTargetOwnerUid('');
      setTargetOwnerName('');
      setTargetOwnerEmail('');
      setTransferConfirm('');
      setSuccessMsg(
        `Primary ownership of ${activeResidence?.name || 'this residence'} transferred to ${targetOwnerName.trim()}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to transfer residence ownership.');
    } finally {
      setTransferBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Staff &amp; Permissions</h1>
        <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
          Assign residence owner, residence administrator, and caretaker permissions isolated strictly to this property, and delegate read-only Student Preview to caretakers.
        </p>
      </div>

      {!canEditStaff && (
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-4 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
          <Lock className="h-4 w-4 text-amber-500 shrink-0" />
          <span>
            {!activeResidenceOperational
              ? 'Staff assignments are locked while this residence is inactive, suspended, or closed.'
              : 'Only Residence Owners or Residence Administrators can modify staff permissions.'}
          </span>
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-sm text-rose-700 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#35D6B0]/40 bg-[#35D6B0]/10 p-3.5 text-sm text-[#0D8A6D] dark:text-[#35D6B0]">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {canEditStaff && (
        <form
          onSubmit={handleAssign}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <Plus className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0]" />
            Assign Staff Account
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="st-uid" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                User Auth UID
              </label>
              <input
                id="st-uid"
                type="text"
                required
                value={uid}
                onChange={(e) => setUid(e.target.value)}
                placeholder="Firebase Auth UID"
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label htmlFor="st-name" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                Staff Full Name
              </label>
              <input
                id="st-name"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Josephine Njoroge"
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="st-email" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                Staff Email
              </label>
              <input
                id="st-email"
                type="email"
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
                placeholder="staff@hostel.co.ke"
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="st-role" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                Role
              </label>
              <select
                id="st-role"
                value={role}
                onChange={(e) => setRole(e.target.value as StaffRole)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 text-sm"
              >
                <option value="caretaker">Caretaker</option>
                {canAssignAdmin && <option value="residence_admin">Residence Admin</option>}
                {canAssignOwner && <option value="residence_owner">Residence Owner</option>}
              </select>
            </div>
          </div>
          <div className="flex items-center justify-between gap-4">
            <p className="text-[11px] text-[#8B9AAA]">
              Platform Administrator roles are never assignable from property management.
            </p>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-5 py-2.5 text-sm font-semibold text-white dark:text-[#101B2B] min-h-[42px] whitespace-nowrap"
            >
              {busy ? 'Assigning…' : 'Save Staff Role'}
            </button>
          </div>
        </form>
      )}

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-[#5B6B7D] dark:text-[#8B9AAA]">
                <th className="py-3.5 px-4">Staff Member</th>
                <th className="py-3.5 px-4">Role</th>
                <th className="py-3.5 px-4">Student Preview</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {staff.map((s) => {
                const canToggleRow =
                  canEditStaff &&
                  canManageStaffRole({
                    actorRole,
                    targetRole: s.role,
                    explicitStaffRole: explicitRole,
                  });
                const isPrimaryOwner = activeResidence?.ownerUid === s.uid;
                return (
                  <tr key={s.id}>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0]" />
                        <span>{s.displayName}</span>
                        {isPrimaryOwner && (
                          <span className="text-[10px] font-semibold uppercase tracking-wide rounded-md bg-[#35D6B0]/15 px-1.5 py-0.5 text-[#0D8A6D] dark:text-[#35D6B0]">
                            Primary Owner
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA] font-mono">
                        {s.staffEmail || s.uid}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 capitalize text-xs font-medium">
                      {s.role.replace('_', ' ')}
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      {s.role === 'caretaker' ? (
                        canEditStaff && s.active ? (
                          <button
                            type="button"
                            disabled={previewBusyId === s.id}
                            onClick={() => void handleTogglePreview(s.id, !s.canPreviewStudent)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                              s.canPreviewStudent
                                ? 'border-[#35D6B0] bg-[#35D6B0]/10 text-[#0D8A6D] dark:text-[#35D6B0]'
                                : 'border-slate-200 dark:border-slate-700 text-[#5B6B7D] dark:text-[#8B9AAA] hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>
                              {previewBusyId === s.id
                                ? 'Updating…'
                                : s.canPreviewStudent
                                ? 'Preview On'
                                : 'Grant Preview'}
                            </span>
                          </button>
                        ) : (
                          <span className="text-[#8B9AAA]">
                            {s.canPreviewStudent ? 'Delegated' : 'Not delegated'}
                          </span>
                        )
                      ) : (
                        <span className="text-[#0D8A6D] dark:text-[#35D6B0] font-medium">
                          Enabled (Role)
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`text-xs font-semibold ${
                          s.active ? 'text-[#0D8A6D] dark:text-[#35D6B0]' : 'text-[#8B9AAA]'
                        }`}
                      >
                        {s.active ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {canToggleRow && !isPrimaryOwner ? (
                        <button
                          type="button"
                          onClick={async () => {
                            setErrorMsg(null);
                            setSuccessMsg(null);
                            try {
                              await upsertStaffMember({
                                uid: s.uid,
                                displayName: s.displayName,
                                staffEmail: s.staffEmail,
                                role: s.role,
                                active: !s.active,
                              });
                            } catch (err) {
                              setErrorMsg(
                                err instanceof Error ? err.message : 'Unable to update staff status.'
                              );
                            }
                          }}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          {s.active ? 'Disable' : 'Reactivate'}
                        </button>
                      ) : (
                        <span className="text-xs text-[#8B9AAA]">
                          {isPrimaryOwner ? 'Primary Owner' : canEditStaff ? 'Higher Role' : 'Read-only'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Transfer Primary Residence Ownership */}
      {isOwner && !isPermanentlyClosed && (
        <form
          onSubmit={handleTransferOwnership}
          className="rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-white dark:bg-[#101B2B] p-6 space-y-4"
        >
          <div className="flex items-start gap-3">
            <ArrowRightLeft className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-lg font-bold">Transfer Residence Ownership</h2>
              <p className="mt-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA] leading-relaxed">
                Transfer primary ownership of <span className="font-semibold">{activeResidence?.name}</span> to another verified manager or co-owner. This updates the property owner record atomically and is required before a sole owner can delete their personal account.
              </p>
            </div>
          </div>

          {transferCandidates.length > 0 && (
            <div>
              <label htmlFor="tx-candidate" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                Select Existing Active Staff Member (optional)
              </label>
              <select
                id="tx-candidate"
                value={selectedCandidateUid}
                onChange={(e) => handleSelectCandidate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm"
              >
                <option value="">Choose active staff or enter details manually below…</option>
                {transferCandidates.map((c) => (
                  <option key={c.uid} value={c.uid}>
                    {c.displayName} ({c.role.replace('_', ' ')}) · {c.staffEmail || c.uid}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="tx-uid" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                New Owner Auth UID *
              </label>
              <input
                id="tx-uid"
                type="text"
                required
                value={targetOwnerUid}
                onChange={(e) => setTargetOwnerUid(e.target.value)}
                placeholder="Verified Firebase Auth UID"
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label htmlFor="tx-name" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                New Owner Full Name *
              </label>
              <input
                id="tx-name"
                type="text"
                required
                value={targetOwnerName}
                onChange={(e) => setTargetOwnerName(e.target.value)}
                placeholder="Full Name"
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="tx-email" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                New Owner Email
              </label>
              <input
                id="tx-email"
                type="email"
                value={targetOwnerEmail}
                onChange={(e) => setTargetOwnerEmail(e.target.value)}
                placeholder="new.owner@hostel.co.ke"
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <label className="flex items-center gap-2.5 text-xs text-[#5B6B7D] dark:text-[#8B9AAA] cursor-pointer py-2">
              <input
                type="checkbox"
                checked={demoteSelfToAdmin}
                onChange={(e) => setDemoteSelfToAdmin(e.target.checked)}
                className="h-4 w-4 accent-[#35D6B0]"
              />
              <span>Keep my staff access as Residence Administrator after transfer</span>
            </label>

            <div>
              <label htmlFor="tx-confirm" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                Type <span className="font-mono font-bold">TRANSFER</span> to confirm
              </label>
              <input
                id="tx-confirm"
                type="text"
                required
                value={transferConfirm}
                onChange={(e) => setTransferConfirm(e.target.value)}
                placeholder="TRANSFER"
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 font-mono text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={transferBusy || transferConfirm.trim().toUpperCase() !== 'TRANSFER'}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50 min-h-[42px]"
            >
              <ArrowRightLeft className="h-4 w-4" />
              <span>{transferBusy ? 'Transferring Ownership…' : 'Transfer Residence Ownership'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

