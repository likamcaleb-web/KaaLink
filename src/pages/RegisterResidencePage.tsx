import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  FileText,
  History,
  Info,
  LogIn,
  Paperclip,
  Plus,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import {
  COMMON_RESIDENCE_FACILITIES,
  PROPERTY_TYPES,
  validateAttachmentFiles,
} from '../lib/kaalinkLogic';
import {
  resubmitResidenceRegistration,
  submitResidenceRegistration,
} from '../lib/registrationService';
import type { ResidenceRegistrationRecord, VerificationStatus } from '../types/kaalink';

function statusCopy(status: VerificationStatus): {
  label: string;
  tone: string;
  desc: string;
} {
  switch (status) {
    case 'approved':
      return {
        label: 'Approved & Live',
        tone: 'text-[#0D8A6D] dark:text-[#35D6B0]',
        desc: 'Verified by KaaLink Platform Administration. Management access is active.',
      };
    case 'info_requested':
      return {
        label: 'Additional Information Requested',
        tone: 'text-amber-700 dark:text-amber-300',
        desc: 'Please review the administrator note below, update your details, and resubmit.',
      };
    case 'rejected':
      return {
        label: 'Not Approved',
        tone: 'text-rose-700 dark:text-rose-300',
        desc: 'This application was declined by Platform Administration.',
      };
    case 'suspended':
      return {
        label: 'Suspended',
        tone: 'text-rose-700 dark:text-rose-300',
        desc: 'Residence operations are currently paused by Platform Administration.',
      };
    default:
      return {
        label: 'Pending Verification',
        tone: 'text-amber-700 dark:text-amber-300',
        desc: 'Awaiting review by a KaaLink Platform Administrator. Management access remains locked until approved.',
      };
  }
}

export const RegisterResidencePage: React.FC = () => {
  const {
    authReady,
    user,
    profile,
    privateProfile,
    myRegistrations,
    residenceRegistrationEligibility,
    reloadUserData,
  } = useAuth();
  const navigate = useNavigate();

  const [editingReg, setEditingReg] = useState<ResidenceRegistrationRecord | null>(null);

  // Form fields
  const [residenceName, setResidenceName] = useState('');
  const [propertyType, setPropertyType] = useState<string>(PROPERTY_TYPES[0]);
  const [area, setArea] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [locationNotes, setLocationNotes] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [ownerRoleTitle, setOwnerRoleTitle] = useState('Property Owner');
  const [buildingCount, setBuildingCount] = useState(1);
  const [buildingsText, setBuildingsText] = useState('Main Block');
  const [approximateRooms, setApproximateRooms] = useState(20);
  const [totalBedCapacity, setTotalBedCapacity] = useState(30);
  const [facilities, setFacilities] = useState<string[]>([
    'High-Speed Wi-Fi',
    '24/7 Security & CCTV',
  ]);
  const [customFacility, setCustomFacility] = useState('');
  const [description, setDescription] = useState('');
  const [supportingInfo, setSupportingInfo] = useState('');
  const [files, setFiles] = useState<File[]>([]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!editingReg && user) {
      if (!ownerName && (profile?.displayName || user.displayName)) {
        setOwnerName(profile?.displayName || user.displayName || '');
      }
      if (!ownerPhone && privateProfile?.phone) {
        setOwnerPhone(privateProfile.phone);
      }
      if (!contactEmail && user.email) {
        setContactEmail(user.email);
      }
    }
  }, [user, profile, privateProfile, editingReg, ownerName, ownerPhone, contactEmail]);

  const populateForResubmit = (reg: ResidenceRegistrationRecord) => {
    setEditingReg(reg);
    setResidenceName(reg.residenceName);
    setPropertyType(reg.propertyType);
    setArea(reg.area);
    setCity(reg.city);
    setAddress(reg.address);
    setLocationNotes(reg.locationNotes || '');
    setContactPhone(reg.contactPhone);
    setContactEmail(reg.contactEmail);
    setOwnerName(reg.ownerName);
    setOwnerPhone(reg.ownerPhone);
    setOwnerRoleTitle(reg.ownerRoleTitle);
    setBuildingCount(reg.buildingCount);
    setBuildingsText((reg.buildings || []).join(', '));
    setApproximateRooms(reg.approximateRooms);
    setTotalBedCapacity(reg.totalBedCapacity);
    setFacilities(reg.facilities || []);
    setDescription(reg.description);
    setSupportingInfo(reg.supportingInfo);
    setFiles([]);
    setError(null);
    setSuccessMsg(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleFacility = (facility: string) => {
    setFacilities((prev) =>
      prev.includes(facility) ? prev.filter((item) => item !== facility) : [...prev, facility]
    );
  };

  const addCustomFacility = () => {
    const clean = customFacility.trim();
    if (!clean || facilities.includes(clean)) return;
    setFacilities((prev) => [...prev, clean.slice(0, 60)]);
    setCustomFacility('');
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    if (picked.length === 0) return;
    const check = validateAttachmentFiles(picked, true);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    setError(null);
    setFiles(picked.slice(0, 3));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!user) {
      navigate('/auth?next=/register-residence');
      return;
    }
    if (!user.emailVerified) {
      navigate('/auth?mode=verify&next=/register-residence');
      return;
    }

    const buildings = buildingsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const input = {
      residenceName,
      propertyType,
      area,
      city,
      address,
      contactPhone,
      contactEmail,
      ownerName,
      ownerPhone,
      ownerRoleTitle,
      buildingCount: Number(buildingCount),
      buildings: buildings.length > 0 ? buildings : ['Main Block'],
      approximateRooms: Number(approximateRooms),
      totalBedCapacity: Number(totalBedCapacity),
      facilities,
      description,
      supportingInfo,
    };

    setBusy(true);
    try {
      if (editingReg) {
        await resubmitResidenceRegistration({
          user,
          existing: editingReg,
          input,
          locationNotes,
          files,
        });
        setSuccessMsg(
          `Updated application for "${residenceName}" resubmitted for Platform Administrator review.`
        );
        setEditingReg(null);
      } else {
        await submitResidenceRegistration({
          user,
          input,
          locationNotes,
          files,
        });
        setSuccessMsg(
          `Application received for "${residenceName}". Status is Pending Verification — a Platform Administrator will review your details before activating management access.`
        );
      }
      setFiles([]);
      await reloadUserData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit residence registration.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F8] dark:bg-[#0B131F] text-[#101B2B] dark:text-[#F4F6F8]">
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#101B2B]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 h-16">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA] hover:text-[#101B2B] dark:hover:text-[#F4F6F8]"
            >
              <ArrowLeft className="h-4 w-4" />
              <BrandMark />
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle variant="compact" />
            {user ? (
              <Link
                to="/onboarding"
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                Account Status
              </Link>
            ) : (
              <Link
                to="/auth?next=/register-residence"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-3.5 py-2 text-xs font-semibold text-white dark:text-[#101B2B] whitespace-nowrap"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        <div className="max-w-3xl">
          <p className="text-xs font-medium text-[#0D8A6D] dark:text-[#35D6B0]">
            Property Onboarding · Independent &amp; Campus-Adjacent Accommodation
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold tracking-tight">
            Register a Student Residence on KaaLink
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#5B6B7D] dark:text-[#8B9AAA]">
            Submit your property details for verification. All new residence registrations remain{' '}
            <strong className="text-[#101B2B] dark:text-[#F4F6F8]">pending</strong> until reviewed and approved by a
            KaaLink Platform Administrator to protect student safety and data isolation.
          </p>
        </div>

        {/* Auth prompt banner if unauthenticated */}
        {authReady && (!user || !user.emailVerified) && (
          <div className="rounded-2xl border border-[#35D6B0]/50 bg-[#35D6B0]/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Info className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0] mt-0.5 shrink-0" />
              <div>
                <h2 className="font-display text-sm font-bold">
                  {user && !user.emailVerified
                    ? 'Verify your email to submit a residence application'
                    : 'Sign in or create an owner account to submit'}
                </h2>
                <p className="mt-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                  Your verified Firebase account is linked as the property owner record once your application is
                  approved by Platform Administration.
                </p>
              </div>
            </div>
            <Link
              to={
                user && !user.emailVerified
                  ? '/auth?mode=verify&next=/register-residence'
                  : '/auth?next=/register-residence'
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-4 py-2.5 text-xs font-semibold text-white dark:text-[#101B2B] whitespace-nowrap shrink-0"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>{user && !user.emailVerified ? 'Complete Email Verification' : 'Sign In / Create Account'}</span>
            </Link>
          </div>
        )}

        {/* Submitted Applications Tracker */}
        {user && myRegistrations.length > 0 && (
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div className="flex items-center gap-2.5">
                <History className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0]" />
                <h2 className="font-display text-lg font-bold">Your Submitted Applications</h2>
              </div>
              <button
                type="button"
                onClick={() => void reloadUserData()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </button>
            </div>
            <div className="space-y-3">
              {myRegistrations.map((reg) => {
                const meta = statusCopy(reg.status);
                return (
                  <div
                    key={reg.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F6F8] dark:bg-[#0B131F] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="font-display text-base font-bold">{reg.residenceName}</h3>
                        <span className={`text-xs font-semibold ${meta.tone}`}>{meta.label}</span>
                      </div>
                      <p className="mt-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                        {reg.propertyType} · {reg.area}, {reg.city} · {reg.approximateRooms} rooms ·{' '}
                        {reg.totalBedCapacity} beds
                      </p>
                      <p className="mt-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">{meta.desc}</p>
                      {reg.reviewNotes && (
                        <p className="mt-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101B2B] px-3 py-2 text-xs">
                          <strong className="font-semibold">Reviewer Note:</strong> {reg.reviewNotes}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {reg.status === 'info_requested' && (
                        <button
                          type="button"
                          onClick={() => populateForResubmit(reg)}
                          className="rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-3.5 py-2 text-xs font-semibold text-white dark:text-[#101B2B] whitespace-nowrap"
                        >
                          Edit &amp; Resubmit
                        </button>
                      )}
                      {reg.status === 'approved' && (
                        <Link
                          to="/management"
                          className="rounded-xl bg-[#35D6B0] px-3.5 py-2 text-xs font-semibold text-[#101B2B] whitespace-nowrap"
                        >
                          Open Management Portal
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-4 text-sm text-rose-700 dark:text-rose-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-start gap-2.5 rounded-xl border border-[#35D6B0]/40 bg-[#35D6B0]/10 p-4 text-sm text-[#0D8A6D] dark:text-[#35D6B0]">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {authReady && user && user.emailVerified && !residenceRegistrationEligibility.allowed ? (
          <section className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-white dark:bg-[#101B2B] p-8 space-y-4">
            <div className="flex items-start gap-3">
              <ShieldAlert className="h-6 w-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display text-xl font-bold">
                  Residence Registration Restricted for This Account
                </h2>
                <p className="mt-2 text-sm text-[#5B6B7D] dark:text-[#8B9AAA] leading-relaxed">
                  {residenceRegistrationEligibility.reason ||
                    'Student residence accounts cannot register or manage residences on KaaLink. Each email address holds a single account identity.'}
                </p>
                <p className="mt-2 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                  To onboard a residence property, sign out and register using a dedicated property owner or manager email address.
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <Link
                    to="/student"
                    className="inline-flex items-center rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-4 py-2.5 text-xs font-semibold text-white dark:text-[#101B2B]"
                  >
                    Return to Student Portal
                  </Link>
                  <Link
                    to="/onboarding"
                    className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    View Account Onboarding
                  </Link>
                </div>
              </div>
            </div>
          </section>
        ) : (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-6">
            {editingReg && (
              <div className="rounded-2xl border border-amber-300 dark:border-amber-700/50 bg-amber-50 dark:bg-amber-950/20 p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs">
                  <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>
                    Updating and resubmitting application for <strong>{editingReg.residenceName}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingReg(null)}
                  className="text-xs font-semibold underline"
                >
                  Cancel edit
                </button>
              </div>
            )}

            {/* Section 1: Residence Profile & Physical Location */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <Building2 className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0]" />
                <h2 className="font-display text-lg font-bold">1. Property &amp; Location Details</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="rr-name" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                    Residence Name *
                  </label>
                  <input
                    id="rr-name"
                    type="text"
                    required
                    value={residenceName}
                    onChange={(e) => setResidenceName(e.target.value)}
                    placeholder="e.g. Acacia Ridge Student Court"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                  />
                </div>
                <div>
                  <label htmlFor="rr-type" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                    Property Type *
                  </label>
                  <select
                    id="rr-type"
                    value={propertyType}
                    onChange={(e) => setPropertyType(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                  >
                    {PROPERTY_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="rr-area" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                    Neighbourhood / Area *
                  </label>
                  <input
                    id="rr-area"
                    type="text"
                    required
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="e.g. Madaraka, Juja, Kilimani, Westlands"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                  />
                </div>
                <div>
                  <label htmlFor="rr-city" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                    City / Town *
                  </label>
                  <input
                    id="rr-city"
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Nairobi, Eldoret, Mombasa, Kisumu"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="rr-address" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                  Physical Street Address &amp; Plot *
                </label>
                <input
                  id="rr-address"
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. Ole Sangale Link Road, Plot 42"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                />
              </div>

              <div>
                <label htmlFor="rr-locnotes" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                  Location Landmarks &amp; Transit Proximity (optional)
                </label>
                <input
                  id="rr-locnotes"
                  type="text"
                  value={locationNotes}
                  onChange={(e) => setLocationNotes(e.target.value)}
                  placeholder="e.g. 400m from nearest main transit stage, behind central market"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                />
              </div>

              <div>
                <label htmlFor="rr-desc" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                  Residence Description *
                </label>
                <textarea
                  id="rr-desc"
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the residence environment, room standards, security setup, and nearby student amenities."
                  className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                />
              </div>
            </section>

            {/* Section 2: Buildings, Capacity & Facilities */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4">
              <h2 className="font-display text-lg font-bold">2. Buildings, Capacity &amp; Facilities</h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="rr-bcount" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                    Number of Buildings *
                  </label>
                  <input
                    id="rr-bcount"
                    type="number"
                    min={1}
                    max={50}
                    required
                    value={buildingCount}
                    onChange={(e) => setBuildingCount(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm tabular-nums outline-none focus:border-[#35D6B0]"
                  />
                </div>
                <div>
                  <label htmlFor="rr-rooms" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                    Approx. Total Rooms *
                  </label>
                  <input
                    id="rr-rooms"
                    type="number"
                    min={1}
                    max={5000}
                    required
                    value={approximateRooms}
                    onChange={(e) => setApproximateRooms(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm tabular-nums outline-none focus:border-[#35D6B0]"
                  />
                </div>
                <div>
                  <label htmlFor="rr-beds" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                    Total Bed Capacity *
                  </label>
                  <input
                    id="rr-beds"
                    type="number"
                    min={1}
                    max={20000}
                    required
                    value={totalBedCapacity}
                    onChange={(e) => setTotalBedCapacity(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm tabular-nums outline-none focus:border-[#35D6B0]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="rr-buildings" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                  Building / Block Names (comma-separated)
                </label>
                <input
                  id="rr-buildings"
                  type="text"
                  value={buildingsText}
                  onChange={(e) => setBuildingsText(e.target.value)}
                  placeholder="Block A, Block B, Annex Wing"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                />
              </div>

              <div>
                <p className="text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA] mb-2">
                  Available Facilities &amp; Services
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {COMMON_RESIDENCE_FACILITIES.map((item) => {
                    const checked = facilities.includes(item);
                    return (
                      <label
                        key={item}
                        className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-medium cursor-pointer transition ${
                          checked
                            ? 'border-[#35D6B0] bg-[#35D6B0]/10 text-[#101B2B] dark:text-[#F4F6F8]'
                            : 'border-slate-200 dark:border-slate-700 text-[#5B6B7D] dark:text-[#8B9AAA]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleFacility(item)}
                          className="accent-[#35D6B0]"
                        />
                        <span>{item}</span>
                      </label>
                    );
                  })}
                </div>
                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={customFacility}
                    onChange={(e) => setCustomFacility(e.target.value)}
                    placeholder="Add custom facility (e.g. Dining Hall)"
                    className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2 text-xs outline-none focus:border-[#35D6B0]"
                  />
                  <button
                    type="button"
                    onClick={addCustomFacility}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>
                {facilities.filter((f) => !(COMMON_RESIDENCE_FACILITIES as readonly string[]).includes(f)).length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {facilities
                      .filter((f) => !(COMMON_RESIDENCE_FACILITIES as readonly string[]).includes(f))
                      .map((custom) => (
                        <button
                          key={custom}
                          type="button"
                          onClick={() => toggleFacility(custom)}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs"
                        >
                          <span>{custom}</span>
                          <X className="h-3 w-3" />
                        </button>
                      ))}
                  </div>
                )}
              </div>
            </section>

            {/* Section 3: Supporting Verification */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <FileText className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0]" />
                <h2 className="font-display text-lg font-bold">3. Supporting Verification Information</h2>
              </div>
              <div>
                <label htmlFor="rr-support" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                  Business Registration, Permit Reference, or Property Verification Notes *
                </label>
                <textarea
                  id="rr-support"
                  rows={3}
                  required
                  value={supportingInfo}
                  onChange={(e) => setSupportingInfo(e.target.value)}
                  placeholder="Provide business/property permit reference, managing agency name, or verification contact details."
                  className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                />
              </div>

              <div>
                <label htmlFor="rr-files" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                  Supporting Documents (Optional · PDF, JPEG, PNG, WebP · max 3 files, 5 MB each)
                </label>
                <label
                  htmlFor="rr-files"
                  className="mt-1.5 flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-4 py-4 text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA] cursor-pointer hover:border-[#35D6B0]"
                >
                  <Paperclip className="h-4 w-4" />
                  <span>
                    {files.length > 0
                      ? `${files.length} file(s) attached: ${files.map((f) => f.name).join(', ')}`
                      : 'Attach permit scan, business certificate, or property photo (optional)'}
                  </span>
                  <input
                    id="rr-files"
                    type="file"
                    multiple
                    accept=".pdf,image/jpeg,image/png,image/webp"
                    onChange={handleFilePick}
                    className="sr-only"
                  />
                </label>
              </div>
            </section>
          </div>

          {/* Right Column: Owner / Manager Contact + Submit */}
          <div className="lg:col-span-4 space-y-6">
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4">
              <h2 className="font-display text-lg font-bold">4. Owner &amp; Office Contact</h2>

              <div>
                <label htmlFor="rr-owner" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                  Owner / Authorised Manager Full Name *
                </label>
                <input
                  id="rr-owner"
                  type="text"
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="e.g. Grace Wanjiku"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                />
              </div>

              <div>
                <label htmlFor="rr-role" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                  Authority / Title *
                </label>
                <select
                  id="rr-role"
                  value={ownerRoleTitle}
                  onChange={(e) => setOwnerRoleTitle(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                >
                  <option value="Property Owner">Property Owner</option>
                  <option value="Authorised Property Manager">Authorised Property Manager</option>
                  <option value="Operations Director">Operations Director</option>
                </select>
              </div>

              <div>
                <label htmlFor="rr-ophone" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                  Owner / Manager Direct Phone *
                </label>
                <input
                  id="rr-ophone"
                  type="tel"
                  required
                  value={ownerPhone}
                  onChange={(e) => setOwnerPhone(e.target.value)}
                  placeholder="+254 712 345 678"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                />
              </div>

              <div>
                <label htmlFor="rr-cphone" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                  Residence Front Office Phone *
                </label>
                <input
                  id="rr-cphone"
                  type="tel"
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+254 700 111 222"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                />
              </div>

              <div>
                <label htmlFor="rr-cemail" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                  Residence Official Contact Email *
                </label>
                <input
                  id="rr-cemail"
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="office@yourresidence.ke"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                />
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F6F8] dark:bg-[#0B131F] p-3.5 text-xs text-[#5B6B7D] dark:text-[#8B9AAA] flex items-start gap-2.5">
                <ShieldAlert className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0] shrink-0 mt-0.5" />
                <span>
                  Submitting an application does not automatically unlock management tools. Access activates only after
                  Platform Administrator verification.
                </span>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] py-3 text-sm font-semibold text-white dark:text-[#101B2B] hover:opacity-90 disabled:opacity-50 min-h-[44px]"
              >
                {busy
                  ? 'Submitting Application…'
                  : !user
                  ? 'Sign In to Submit Registration'
                  : editingReg
                  ? 'Resubmit Updated Application'
                  : 'Submit Residence Registration'}
              </button>
            </section>
          </div>
        </form>
        )}
      </main>
    </div>
  );
};
