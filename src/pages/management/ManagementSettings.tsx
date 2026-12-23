import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  KeyRound,
  Lock,
  PauseCircle,
  PlayCircle,
  Plus,
  Save,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePortalData } from '../../context/PortalDataContext';
import {
  canManageStaffAndSettings,
  COMMON_RESIDENCE_FACILITIES,
  formatKes,
  isInviteCodeUsable,
  PROPERTY_TYPES,
} from '../../lib/kaalinkLogic';
import type { RoomRecord } from '../../types/kaalink';

export const ManagementSettings: React.FC = () => {
  const { user, deleteOwnAccount } = useAuth();
  const navigate = useNavigate();
  const {
    mode,
    activeResidence,
    activeResidenceRole,
    activeStaffRecord,
    activeResidenceOperational,
    settings,
    rooms,
    inviteCodes,
    updateResidenceDetails,
    updateResidenceOperatingStatus,
    saveResidenceSettings,
    addRoom,
    generateInviteCode,
    toggleInviteCodeActive,
  } = usePortalData();

  const canManageAdminSettings =
    (mode === 'demo' || canManageStaffAndSettings(activeResidenceRole, activeStaffRecord?.role)) &&
    activeResidenceOperational;
  const isOwner =
    mode === 'demo' ||
    activeResidenceRole === 'residence_owner' ||
    activeStaffRecord?.role === 'residence_owner' ||
    (Boolean(user?.uid) && activeResidence?.ownerUid === user?.uid);
  const operatingStatus = activeResidence?.operatingStatus || 'active';

  const [resName, setResName] = useState(activeResidence?.name || '');
  const [resPropertyType, setResPropertyType] = useState(
    activeResidence?.propertyType || PROPERTY_TYPES[0]
  );
  const [resArea, setResArea] = useState(activeResidence?.area || '');
  const [resCity, setResCity] = useState(activeResidence?.city || 'Nairobi');
  const [resAddress, setResAddress] = useState(activeResidence?.address || '');
  const [resDescription, setResDescription] = useState(activeResidence?.description || '');
  const [resOwnerName, setResOwnerName] = useState(activeResidence?.ownerName || '');
  const [resContactPhone, setResContactPhone] = useState(activeResidence?.contactPhone || '');
  const [resContactEmail, setResContactEmail] = useState(activeResidence?.contactEmail || '');
  const [resBuildingCount, setResBuildingCount] = useState(activeResidence?.buildingCount || 1);
  const [resBuildingsText, setResBuildingsText] = useState(
    (activeResidence?.buildings || []).join(', ')
  );
  const [resTotalRooms, setResTotalRooms] = useState(activeResidence?.totalRooms || 48);
  const [resBedCapacity, setResBedCapacity] = useState(
    activeResidence?.totalBedCapacity || activeResidence?.totalRooms || 48
  );
  const [resFacilities, setResFacilities] = useState<string[]>(
    activeResidence?.facilities || []
  );

  const [inactivityReason, setInactivityReason] = useState('');
  const [reactivationNotes, setReactivationNotes] = useState('');
  const [statusBusy, setStatusBusy] = useState(false);

  const [deletionCheckLoading, setDeletionCheckLoading] = useState(false);
  const [deletionCheckResult, setDeletionCheckResult] = useState<{
    checked: boolean;
    allowed: boolean;
    blockingResidences: Array<{ id: string; name: string }>;
    error?: string;
  } | null>(null);
  const [showDeleteForm, setShowDeleteForm] = useState(false);
  const [deletePhrase, setDeletePhrase] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const usesPasswordAuth = Boolean(user?.providerData?.some((p) => p.providerId === 'password'));

  const [wifiSsid, setWifiSsid] = useState(settings?.wifiSsid || '');
  const [wifiPasswordHint, setWifiPasswordHint] = useState(settings?.wifiPasswordHint || '');
  const [wifiScheduleNote, setWifiScheduleNote] = useState(settings?.wifiScheduleNote || '');
  const [caretakerName, setCaretakerName] = useState(settings?.caretakerName || '');
  const [caretakerPhone, setCaretakerPhone] = useState(settings?.caretakerPhone || '');
  const [securityPhone, setSecurityPhone] = useState(settings?.securityPhone || '');
  const [officeHours, setOfficeHours] = useState(settings?.officeHours || '');
  const [rulesText, setRulesText] = useState((settings?.rules || []).join('\n'));
  const [facilitiesText, setFacilitiesText] = useState((settings?.facilities || []).join('\n'));
  const [schedulesText, setSchedulesText] = useState((settings?.schedules || []).join('\n'));

  const [roomNumber, setRoomNumber] = useState('');
  const [roomType, setRoomType] = useState<RoomRecord['roomType']>('Single Studio');
  const [capacity, setCapacity] = useState(1);
  const [monthlyRentKes, setMonthlyRentKes] = useState(18500);
  const [maxUses, setMaxUses] = useState(25);
  const [expiresInDays, setExpiresInDays] = useState(30);

  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [savingRes, setSavingRes] = useState(false);
  const [inviteBusy, setInviteBusy] = useState(false);

  useEffect(() => {
    if (activeResidence) {
      setResName(activeResidence.name || '');
      setResPropertyType(activeResidence.propertyType || PROPERTY_TYPES[0]);
      setResArea(activeResidence.area || '');
      setResCity(activeResidence.city || 'Nairobi');
      setResAddress(activeResidence.address || '');
      setResDescription(activeResidence.description || '');
      setResOwnerName(activeResidence.ownerName || '');
      setResContactPhone(activeResidence.contactPhone || '');
      setResContactEmail(activeResidence.contactEmail || '');
      setResBuildingCount(activeResidence.buildingCount || 1);
      setResBuildingsText((activeResidence.buildings || []).join(', '));
      setResTotalRooms(activeResidence.totalRooms || 48);
      setResBedCapacity(activeResidence.totalBedCapacity || activeResidence.totalRooms || 48);
      setResFacilities(activeResidence.facilities || []);
    }
  }, [activeResidence]);

  useEffect(() => {
    if (settings) {
      setWifiSsid(settings.wifiSsid || '');
      setWifiPasswordHint(settings.wifiPasswordHint || '');
      setWifiScheduleNote(settings.wifiScheduleNote || '');
      setCaretakerName(settings.caretakerName || '');
      setCaretakerPhone(settings.caretakerPhone || '');
      setSecurityPhone(settings.securityPhone || '');
      setOfficeHours(settings.officeHours || '');
      setRulesText((settings.rules || []).join('\n'));
      setFacilitiesText((settings.facilities || []).join('\n'));
      setSchedulesText((settings.schedules || []).join('\n'));
    }
  }, [settings]);

  const toggleResidenceFacility = (item: string) => {
    setResFacilities((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const handleSaveResidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageAdminSettings) return;
    setSavingRes(true);
    setSavedNotice(null);
    setErrorNotice(null);
    try {
      const parsedBuildings = resBuildingsText
        .split(',')
        .map((b) => b.trim())
        .filter(Boolean);
      await updateResidenceDetails({
        name: resName,
        propertyType: resPropertyType,
        area: resArea,
        city: resCity,
        address: resAddress,
        description: resDescription,
        ownerName: resOwnerName,
        contactPhone: resContactPhone,
        contactEmail: resContactEmail,
        buildingCount: resBuildingCount,
        buildings: parsedBuildings,
        totalRooms: resTotalRooms,
        totalBedCapacity: resBedCapacity,
        facilities: resFacilities,
      });
      setSavedNotice('Residence profile updated.');
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Unable to update residence profile.');
    } finally {
      setSavingRes(false);
    }
  };

  const handleMarkTemporarilyInactive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    setStatusBusy(true);
    setSavedNotice(null);
    setErrorNotice(null);
    try {
      await updateResidenceOperatingStatus({
        status: 'temporarily_inactive',
        reason: inactivityReason,
      });
      setInactivityReason('');
      setSavedNotice(
        'Residence marked temporarily inactive. Student onboarding, new FixIt tickets, and community posting are paused.'
      );
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Unable to mark residence inactive.');
    } finally {
      setStatusBusy(false);
    }
  };

  const handleRequestReactivation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    setStatusBusy(true);
    setSavedNotice(null);
    setErrorNotice(null);
    try {
      await updateResidenceOperatingStatus({
        status: 'pending_reactivation',
        notes: reactivationNotes,
      });
      setReactivationNotes('');
      setSavedNotice('Reactivation request submitted to KaaLink Platform Administration.');
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Unable to submit reactivation request.');
    } finally {
      setStatusBusy(false);
    }
  };

  const handleRunDeletionCheck = async () => {
    if (mode !== 'live' || !user) return;
    setDeletionCheckLoading(true);
    setDeleteError(null);
    try {
      const token = await user.getIdToken();
      const resp = await fetch('/api/account/deletion-check', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      });
      const data = (await resp.json()) as {
        allowed?: boolean;
        blockingResidences?: Array<{ id: string; name: string }>;
        error?: string;
      };
      const allowed = Boolean(resp.ok && data.allowed);
      setDeletionCheckResult({
        checked: true,
        allowed,
        blockingResidences: Array.isArray(data.blockingResidences) ? data.blockingResidences : [],
        error: data.error,
      });
      if (allowed) {
        setShowDeleteForm(true);
      } else {
        setShowDeleteForm(false);
      }
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to verify ownership status.');
    } finally {
      setDeletionCheckLoading(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode !== 'live') return;
    setDeleteError(null);
    if (deletePhrase.trim() !== 'DELETE MY ACCOUNT') {
      setDeleteError('Type DELETE MY ACCOUNT exactly to confirm permanent account deletion.');
      return;
    }
    if (usesPasswordAuth && !deletePassword) {
      setDeleteError('Enter your current password to verify your identity.');
      return;
    }
    setDeletingAccount(true);
    try {
      await deleteOwnAccount({ password: usesPasswordAuth ? deletePassword : undefined });
      navigate('/', { replace: true });
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Unable to delete your account. Please re-authenticate and try again.'
      );
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageAdminSettings) return;
    setBusy(true);
    setSavedNotice(null);
    setErrorNotice(null);
    try {
      await saveResidenceSettings({
        wifiSsid,
        wifiPasswordHint,
        wifiScheduleNote,
        caretakerName,
        caretakerPhone,
        securityPhone,
        officeHours,
        rules: rulesText.split('\n').map((s) => s.trim()).filter(Boolean),
        facilities: facilitiesText.split('\n').map((s) => s.trim()).filter(Boolean),
        schedules: schedulesText.split('\n').map((s) => s.trim()).filter(Boolean),
      });
      setSavedNotice('Residence settings updated.');
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Unable to update residence settings.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageAdminSettings || !roomNumber.trim()) return;
    setErrorNotice(null);
    setSavedNotice(null);
    try {
      await addRoom({ roomNumber, roomType, capacity, monthlyRentKes });
      setRoomNumber('');
      setSavedNotice(`Room ${roomNumber.trim().toUpperCase()} added to inventory.`);
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Unable to add room.');
    }
  };

  const handleGenerateCode = async () => {
    if (!canManageAdminSettings) return;
    setInviteBusy(true);
    setErrorNotice(null);
    setSavedNotice(null);
    try {
      const code = await generateInviteCode(maxUses, expiresInDays);
      setSavedNotice(`Invitation code ${code} generated (expires in ${expiresInDays} days).`);
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Unable to generate invitation code.');
    } finally {
      setInviteBusy(false);
    }
  };

  const handleToggleCode = async (code: string, active: boolean) => {
    if (!canManageAdminSettings) return;
    setErrorNotice(null);
    try {
      await toggleInviteCodeActive(code, active);
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Unable to update invitation code status.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Residence Settings</h1>
          <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
            {activeResidence?.name || 'Residence'} · Residence details, buildings, facilities, invitation codes, room inventory, and operations.
          </p>
        </div>
        <Link
          to="/register-residence"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101B2B] px-4 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 min-h-[40px]"
        >
          <Plus className="h-3.5 w-3.5 text-[#0D8A6D] dark:text-[#35D6B0]" />
          <span>Register Another Residence</span>
        </Link>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-[#35D6B0]/40 bg-[#35D6B0]/10 p-3.5 text-sm text-[#0D8A6D] dark:text-[#35D6B0]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {errorNotice && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-sm text-rose-700 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorNotice}</span>
        </div>
      )}

      {!canManageAdminSettings && (
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-4 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
          <Lock className="h-4 w-4 text-amber-500 shrink-0" />
          <span>
            {!activeResidenceOperational
              ? 'Residence profile edits, rooms, and invitation codes are locked while this residence is inactive, suspended, pending reactivation, or closed.'
              : 'Residence Profile edits and Invitation Code generation require a Residence Owner or Residence Administrator role.'}
          </span>
        </div>
      )}

      {/* Residence Operating Status (Owner Lifecycle) */}
      {isOwner && activeResidence && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold flex items-center gap-2">
                {operatingStatus === 'active' ? (
                  <PlayCircle className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0]" />
                ) : (
                  <PauseCircle className="h-5 w-5 text-amber-500" />
                )}
                Residence Operating Status
              </h2>
              <p className="mt-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                Temporarily pause operations during renovations or off-term periods. Properties inactive for 180 days (6 months) receive 30, 90, 150, and 180-day notices before permanent closure review.
              </p>
            </div>
            <span
              className={`rounded-lg px-3 py-1 text-xs font-bold uppercase tracking-wide ${
                operatingStatus === 'active'
                  ? 'bg-[#35D6B0]/15 text-[#0D8A6D] dark:text-[#35D6B0]'
                  : operatingStatus === 'permanently_closed'
                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
              }`}
            >
              {operatingStatus.replace('_', ' ')}
            </span>
          </div>

          {operatingStatus === 'active' && activeResidence.verificationStatus !== 'suspended' && (
            <form onSubmit={handleMarkTemporarilyInactive} className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
              <label htmlFor="inactivity-reason" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                Reason for Temporary Inactivity (e.g. seasonal holiday closure or renovation)
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  id="inactivity-reason"
                  type="text"
                  required
                  minLength={5}
                  value={inactivityReason}
                  onChange={(e) => setInactivityReason(e.target.value)}
                  placeholder="Enter reason (minimum 5 characters)…"
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm"
                />
                <button
                  type="submit"
                  disabled={statusBusy}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-700 px-4 py-2.5 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 whitespace-nowrap min-h-[42px]"
                >
                  <PauseCircle className="h-4 w-4" />
                  <span>{statusBusy ? 'Pausing…' : 'Mark Temporarily Inactive'}</span>
                </button>
              </div>
            </form>
          )}

          {operatingStatus === 'temporarily_inactive' && (
            <form onSubmit={handleRequestReactivation} className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
              <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 p-3.5 text-xs text-amber-800 dark:text-amber-200 space-y-1">
                <p className="font-semibold">
                  Paused since:{' '}
                  {activeResidence.inactiveSince
                    ? new Date(activeResidence.inactiveSince).toLocaleDateString('en-KE')
                    : 'Recently'}
                  {activeResidence.closureEligibleAt &&
                    ` · 6-Month Closure Review Date: ${new Date(activeResidence.closureEligibleAt).toLocaleDateString('en-KE')}`}
                </p>
                {activeResidence.inactivityReason && <p>Reason: {activeResidence.inactivityReason}</p>}
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={reactivationNotes}
                  onChange={(e) => setReactivationNotes(e.target.value)}
                  placeholder="Optional reactivation notes for Platform Administration…"
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm"
                />
                <button
                  type="submit"
                  disabled={statusBusy}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#35D6B0] px-4 py-2.5 text-xs font-semibold text-[#101B2B] hover:opacity-90 whitespace-nowrap min-h-[42px]"
                >
                  <PlayCircle className="h-4 w-4" />
                  <span>{statusBusy ? 'Submitting…' : 'Request Reactivation'}</span>
                </button>
              </div>
            </form>
          )}

          {operatingStatus === 'pending_reactivation' && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 p-3.5 text-xs text-amber-800 dark:text-amber-200">
              Reactivation request submitted and awaiting verification by KaaLink Platform Administration.
            </div>
          )}

          {operatingStatus === 'permanently_closed' && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-xs text-rose-700 dark:text-rose-300 space-y-1">
              <p className="font-semibold">This residence has been permanently closed.</p>
              {activeResidence.closureReason && <p>Closure Reason: {activeResidence.closureReason}</p>}
              {activeResidence.retentionHoldUntil && (
                <p>
                  Read-only operational audit retention expires:{' '}
                  {new Date(activeResidence.retentionHoldUntil).toLocaleDateString('en-KE')}
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {/* Residence Profile */}
      <form
        onSubmit={handleSaveResidence}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-5"
      >
        <h2 className="font-display text-lg font-bold flex items-center gap-2">
          <Building2 className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0]" />
          Residence Profile &amp; Property Metadata
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="res-name" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Residence Name
            </label>
            <input
              id="res-name"
              type="text"
              required
              disabled={!canManageAdminSettings}
              minLength={2}
              value={resName}
              onChange={(e) => setResName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm disabled:opacity-60"
            />
          </div>
          <div>
            <label htmlFor="res-type" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Property Type
            </label>
            <select
              id="res-type"
              disabled={!canManageAdminSettings}
              value={resPropertyType}
              onChange={(e) => setResPropertyType(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm disabled:opacity-60"
            >
              {PROPERTY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="res-owner" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Owner / Primary Manager
            </label>
            <input
              id="res-owner"
              type="text"
              disabled={!canManageAdminSettings}
              value={resOwnerName}
              onChange={(e) => setResOwnerName(e.target.value)}
              placeholder="Property Owner Name"
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm disabled:opacity-60"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="res-area" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Neighborhood / Area
            </label>
            <input
              id="res-area"
              type="text"
              required
              disabled={!canManageAdminSettings}
              minLength={2}
              value={resArea}
              onChange={(e) => setResArea(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm disabled:opacity-60"
            />
          </div>
          <div>
            <label htmlFor="res-city" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              City / Town
            </label>
            <input
              id="res-city"
              type="text"
              required
              disabled={!canManageAdminSettings}
              minLength={2}
              value={resCity}
              onChange={(e) => setResCity(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm disabled:opacity-60"
            />
          </div>
          <div>
            <label htmlFor="res-cphone" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Office Contact Phone
            </label>
            <input
              id="res-cphone"
              type="tel"
              disabled={!canManageAdminSettings}
              value={resContactPhone}
              onChange={(e) => setResContactPhone(e.target.value)}
              placeholder="+254 7..."
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 font-mono text-sm disabled:opacity-60"
            />
          </div>
          <div>
            <label htmlFor="res-cemail" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Office Contact Email
            </label>
            <input
              id="res-cemail"
              type="email"
              disabled={!canManageAdminSettings}
              value={resContactEmail}
              onChange={(e) => setResContactEmail(e.target.value)}
              placeholder="office@residence.co.ke"
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm disabled:opacity-60"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="res-buildings" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Buildings / Blocks (comma-separated)
            </label>
            <input
              id="res-buildings"
              type="text"
              disabled={!canManageAdminSettings}
              value={resBuildingsText}
              onChange={(e) => setResBuildingsText(e.target.value)}
              placeholder="Block A, Block B, Annex Wing"
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm disabled:opacity-60"
            />
          </div>
          <div>
            <label htmlFor="res-bcount" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Building Count
            </label>
            <input
              id="res-bcount"
              type="number"
              disabled={!canManageAdminSettings}
              min={1}
              max={50}
              value={resBuildingCount}
              onChange={(e) => setResBuildingCount(Number(e.target.value) || 1)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 font-mono text-sm disabled:opacity-60"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="res-rooms" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                Rooms
              </label>
              <input
                id="res-rooms"
                type="number"
                disabled={!canManageAdminSettings}
                min={1}
                max={5000}
                value={resTotalRooms}
                onChange={(e) => setResTotalRooms(Number(e.target.value) || 1)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2.5 font-mono text-sm disabled:opacity-60"
              />
            </div>
            <div>
              <label htmlFor="res-beds" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                Bed Cap.
              </label>
              <input
                id="res-beds"
                type="number"
                disabled={!canManageAdminSettings}
                min={1}
                max={20000}
                value={resBedCapacity}
                onChange={(e) => setResBedCapacity(Number(e.target.value) || 1)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2.5 font-mono text-sm disabled:opacity-60"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="res-addr" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Street Address
            </label>
            <input
              id="res-addr"
              type="text"
              required
              disabled={!canManageAdminSettings}
              minLength={3}
              value={resAddress}
              onChange={(e) => setResAddress(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm disabled:opacity-60"
            />
          </div>
          <div>
            <label htmlFor="res-desc" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Description
            </label>
            <input
              id="res-desc"
              type="text"
              disabled={!canManageAdminSettings}
              value={resDescription}
              onChange={(e) => setResDescription(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm disabled:opacity-60"
            />
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA] mb-2">
            Property Amenities &amp; Facilities
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {COMMON_RESIDENCE_FACILITIES.map((item) => {
              const checked = resFacilities.includes(item);
              return (
                <label
                  key={item}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs cursor-pointer transition ${
                    checked
                      ? 'border-[#35D6B0] bg-[#35D6B0]/10 font-semibold text-[#101B2B] dark:text-[#F4F6F8]'
                      : 'border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] text-[#5B6B7D] dark:text-[#8B9AAA]'
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={!canManageAdminSettings}
                    checked={checked}
                    onChange={() => toggleResidenceFacility(item)}
                    className="h-3.5 w-3.5 accent-[#35D6B0]"
                  />
                  <span className="truncate">{item}</span>
                </label>
              );
            })}
          </div>
        </div>

        {canManageAdminSettings && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingRes}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[40px]"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{savingRes ? 'Saving…' : 'Save Residence Profile'}</span>
            </button>
          </div>
        )}
      </form>

      {/* Invitation Code Management */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0]" />
              Invitation Codes
            </h2>
            <p className="mt-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
              Codes are signed via the KaaLink backend, honor expiry timestamps, and lock automatically if the residence is suspended.
            </p>
          </div>
          {canManageAdminSettings && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-[11px] text-[#5B6B7D] dark:text-[#8B9AAA]">
                Uses
                <input
                  type="number"
                  aria-label="Max code uses"
                  min={1}
                  max={500}
                  value={maxUses}
                  onChange={(e) => setMaxUses(Number(e.target.value) || 25)}
                  className="ml-1.5 w-16 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-2.5 py-2 font-mono text-xs"
                />
              </label>
              <label className="text-[11px] text-[#5B6B7D] dark:text-[#8B9AAA]">
                Expiry (days)
                <input
                  type="number"
                  aria-label="Expiry in days"
                  min={1}
                  max={365}
                  value={expiresInDays}
                  onChange={(e) => setExpiresInDays(Number(e.target.value) || 30)}
                  className="ml-1.5 w-16 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-2.5 py-2 font-mono text-xs"
                />
              </label>
              <button
                type="button"
                disabled={inviteBusy}
                onClick={() => void handleGenerateCode()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-4 py-2 text-xs font-semibold text-white dark:text-[#101B2B] whitespace-nowrap min-h-[40px] disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                {inviteBusy ? 'Generating…' : 'Generate Code'}
              </button>
            </div>
          )}
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {inviteCodes.length === 0 ? (
            <p className="py-4 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
              No invitation codes generated yet.
            </p>
          ) : (
            inviteCodes.map((c) => {
              const usability = isInviteCodeUsable(c);
              return (
                <div key={c.code} className="py-3 flex items-center justify-between gap-4 text-sm">
                  <div>
                    <p className="font-mono font-bold tracking-wider">{c.code}</p>
                    <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA] tabular-nums">
                      Uses: {c.usesCount} / {c.maxUses} ·{' '}
                      {!c.active
                        ? 'Revoked'
                        : !usability.usable
                        ? 'Expired / Exhausted'
                        : 'Active'}
                      {c.expiresAt
                        ? ` · Expires ${new Date(c.expiresAt).toLocaleDateString('en-KE')}`
                        : ''}
                    </p>
                  </div>
                  {canManageAdminSettings ? (
                    <button
                      type="button"
                      onClick={() => void handleToggleCode(c.code, !c.active)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {c.active ? 'Revoke' : 'Reactivate'}
                    </button>
                  ) : (
                    <span className="text-xs text-[#8B9AAA]">Locked</span>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Room Inventory */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4">
        <h2 className="font-display text-lg font-bold">Room Inventory</h2>
        <form onSubmit={handleAddRoom} className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <input
            type="text"
            aria-label="Room number"
            disabled={!canManageAdminSettings}
            required
            value={roomNumber}
            onChange={(e) => setRoomNumber(e.target.value)}
            placeholder="Room e.g. D-105"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 font-mono text-xs disabled:opacity-60"
          />
          <select
            aria-label="Room type"
            disabled={!canManageAdminSettings}
            value={roomType}
            onChange={(e) => setRoomType(e.target.value as RoomRecord['roomType'])}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 text-xs disabled:opacity-60"
          >
            <option value="Single Studio">Single Studio</option>
            <option value="Shared Twin">Shared Twin</option>
            <option value="Ensuite">Ensuite</option>
            <option value="Bedsitter">Bedsitter</option>
          </select>
          <input
            type="number"
            aria-label="Bed capacity"
            disabled={!canManageAdminSettings}
            min={1}
            max={6}
            value={capacity}
            onChange={(e) => setCapacity(Number(e.target.value) || 1)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 font-mono text-xs disabled:opacity-60"
          />
          <input
            type="number"
            aria-label="Monthly rent in KES"
            disabled={!canManageAdminSettings}
            min={0}
            step={500}
            value={monthlyRentKes}
            onChange={(e) => setMonthlyRentKes(Number(e.target.value) || 0)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 font-mono text-xs disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!canManageAdminSettings}
            className="col-span-2 sm:col-span-1 rounded-xl bg-[#35D6B0] px-3 py-2 text-xs font-semibold text-[#101B2B] disabled:opacity-50"
          >
            Add Room
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
          {rooms.map((r) => (
            <div
              key={r.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F6F8] dark:bg-[#0B131F] p-3.5 text-xs"
            >
              <div className="flex items-center justify-between font-semibold">
                <span className="font-mono text-sm">{r.roomNumber}</span>
                <span className="text-[#0D8A6D] dark:text-[#35D6B0]">{r.status}</span>
              </div>
              <p className="mt-1 text-[#5B6B7D] dark:text-[#8B9AAA]">
                {r.roomType} · {r.occupiedCount}/{r.capacity} beds
              </p>
              {r.monthlyRentKes ? (
                <p className="mt-1 font-mono text-[#5B6B7D] dark:text-[#8B9AAA]">
                  {formatKes(r.monthlyRentKes)}/mo
                </p>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      {/* Operational Info Form */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4"
      >
        <h2 className="font-display text-lg font-bold">Wi-Fi, Contacts, Rules &amp; Schedules</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-ssid" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Wi-Fi SSID
            </label>
            <input
              id="set-ssid"
              type="text"
              disabled={!canManageAdminSettings}
              value={wifiSsid}
              onChange={(e) => setWifiSsid(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 font-mono text-sm disabled:opacity-60"
            />
          </div>
          <div>
            <label htmlFor="set-whint" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Wi-Fi Access Hint
            </label>
            <input
              id="set-whint"
              type="text"
              disabled={!canManageAdminSettings}
              value={wifiPasswordHint}
              onChange={(e) => setWifiPasswordHint(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm disabled:opacity-60"
            />
          </div>
          <div>
            <label htmlFor="set-cname" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Caretaker Name
            </label>
            <input
              id="set-cname"
              type="text"
              disabled={!canManageAdminSettings}
              value={caretakerName}
              onChange={(e) => setCaretakerName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm disabled:opacity-60"
            />
          </div>
          <div>
            <label htmlFor="set-cphone" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Caretaker Phone
            </label>
            <input
              id="set-cphone"
              type="tel"
              disabled={!canManageAdminSettings}
              value={caretakerPhone}
              onChange={(e) => setCaretakerPhone(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 font-mono text-sm disabled:opacity-60"
            />
          </div>
          <div>
            <label htmlFor="set-sphone" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              24/7 Security Desk Phone
            </label>
            <input
              id="set-sphone"
              type="tel"
              disabled={!canManageAdminSettings}
              value={securityPhone}
              onChange={(e) => setSecurityPhone(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 font-mono text-sm disabled:opacity-60"
            />
          </div>
          <div>
            <label htmlFor="set-hours" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Office Hours
            </label>
            <input
              id="set-hours"
              type="text"
              disabled={!canManageAdminSettings}
              value={officeHours}
              onChange={(e) => setOfficeHours(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm disabled:opacity-60"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="set-rules" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Residence Rules (one per line)
            </label>
            <textarea
              id="set-rules"
              rows={4}
              disabled={!canManageAdminSettings}
              value={rulesText}
              onChange={(e) => setRulesText(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 text-xs disabled:opacity-60"
            />
          </div>
          <div>
            <label htmlFor="set-fac" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Resident Info Facilities (one per line)
            </label>
            <textarea
              id="set-fac"
              rows={4}
              disabled={!canManageAdminSettings}
              value={facilitiesText}
              onChange={(e) => setFacilitiesText(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 text-xs disabled:opacity-60"
            />
          </div>
          <div>
            <label htmlFor="set-sched" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Schedules (one per line)
            </label>
            <textarea
              id="set-sched"
              rows={4}
              disabled={!canManageAdminSettings}
              value={schedulesText}
              onChange={(e) => setSchedulesText(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 text-xs disabled:opacity-60"
            />
          </div>
        </div>

        {canManageAdminSettings && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-5 py-2.5 text-sm font-semibold text-white dark:text-[#101B2B] min-h-[44px]"
            >
              <Save className="h-4 w-4" />
              <span>{busy ? 'Saving…' : 'Save Residence Settings'}</span>
            </button>
          </div>
        )}
      </form>

      {/* Personal Account Deletion (with Sole Owner Safeguard) */}
      <section className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-[#101B2B] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-rose-700 dark:text-rose-400 flex items-center gap-2">
              <Trash2 className="h-4 w-4" />
              Delete Personal Account
            </h2>
            <p className="mt-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA] leading-relaxed">
              Permanently delete your KaaLink account. Sole Residence Owners must first transfer property ownership in{' '}
              <Link to={mode === 'demo' ? '/demo/management/staff' : '/management/staff'} className="underline font-semibold">
                Staff &amp; Permissions
              </Link>{' '}
              or permanently close the property before deletion is permitted.
            </p>
          </div>
          {mode === 'live' && !showDeleteForm && (
            <button
              type="button"
              disabled={deletionCheckLoading}
              onClick={() => void handleRunDeletionCheck()}
              className="rounded-xl border border-rose-300 dark:border-rose-800 px-4 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 whitespace-nowrap shrink-0 min-h-[40px]"
            >
              {deletionCheckLoading ? 'Checking Ownership…' : 'Check & Request Account Deletion'}
            </button>
          )}
        </div>

        {mode === 'demo' && (
          <p className="rounded-xl bg-[#F4F6F8] dark:bg-[#0B131F] p-3 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
            Account deletion is disabled in Demonstration Mode.
          </p>
        )}

        {mode === 'live' && deletionCheckResult && !deletionCheckResult.allowed && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/20 p-4 text-xs text-amber-900 dark:text-amber-200">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div className="space-y-1.5">
              <p className="font-semibold">Account Deletion Blocked</p>
              <p>{deletionCheckResult.error}</p>
              {deletionCheckResult.blockingResidences.length > 0 && (
                <p>
                  Active properties requiring ownership transfer or permanent closure:{' '}
                  <span className="font-semibold">
                    {deletionCheckResult.blockingResidences.map((r) => r.name).join(', ')}
                  </span>
                </p>
              )}
              <Link
                to="/management/staff"
                className="inline-block font-semibold underline text-[#0D8A6D] dark:text-[#35D6B0]"
              >
                Go to Staff &amp; Permissions to Transfer Ownership
              </Link>
            </div>
          </div>
        )}

        {mode === 'live' && showDeleteForm && (
          <form
            onSubmit={handleDeleteAccount}
            className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/20 p-4 space-y-4"
          >
            {deleteError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-300 dark:border-rose-800 bg-white dark:bg-[#101B2B] p-3 text-xs text-rose-700 dark:text-rose-300"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="mgmt-delete-phrase" className="block text-xs font-semibold text-rose-800 dark:text-rose-200">
                  Type <span className="font-mono">DELETE MY ACCOUNT</span> to confirm
                </label>
                <input
                  id="mgmt-delete-phrase"
                  type="text"
                  required
                  value={deletePhrase}
                  onChange={(e) => setDeletePhrase(e.target.value)}
                  placeholder="DELETE MY ACCOUNT"
                  className="mt-1 w-full rounded-xl border border-rose-200 dark:border-rose-800 bg-white dark:bg-[#0B131F] px-3.5 py-2.5 font-mono text-xs"
                />
              </div>

              {usesPasswordAuth ? (
                <div>
                  <label htmlFor="mgmt-delete-password" className="block text-xs font-semibold text-rose-800 dark:text-rose-200">
                    Current Password
                  </label>
                  <input
                    id="mgmt-delete-password"
                    type="password"
                    required
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Confirm current password"
                    className="mt-1 w-full rounded-xl border border-rose-200 dark:border-rose-800 bg-white dark:bg-[#0B131F] px-3.5 py-2.5 text-xs"
                  />
                </div>
              ) : (
                <div className="flex items-end">
                  <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                    You will be prompted to re-authenticate with Google before deletion completes.
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => {
                  setShowDeleteForm(false);
                  setDeletePhrase('');
                  setDeletePassword('');
                  setDeleteError(null);
                }}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101B2B] px-4 py-2 text-xs font-medium min-h-[40px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={deletingAccount || deletePhrase.trim() !== 'DELETE MY ACCOUNT'}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50 min-h-[40px]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{deletingAccount ? 'Deleting Account…' : 'Permanently Delete Account'}</span>
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
};
