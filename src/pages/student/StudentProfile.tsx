import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  HelpCircle,
  Lock,
  LogOut,
  Save,
  Trash2,
  User,
} from 'lucide-react';
import { PWAInstallButton } from '../../components/PWAInstallButton';
import { ThemeToggle } from '../../components/ThemeToggle';
import { useAuth } from '../../context/AuthContext';
import { usePortalData } from '../../context/PortalDataContext';
import { registerWebPushNotifications } from '../../lib/firebase';

export const StudentProfile: React.FC = () => {
  const { user, profile, privateProfile, activeMembership, logout, updateUserProfiles, deleteOwnAccount } = useAuth();
  const { mode, activeResidence, demoActor } = usePortalData();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState(
    mode === 'demo' ? demoActor.displayName : profile?.displayName || ''
  );
  const [phone, setPhone] = useState(mode === 'demo' ? demoActor.phone : privateProfile?.phone || '');
  const [universityId, setUniversityId] = useState(
    mode === 'demo' ? demoActor.universityId : privateProfile?.universityId || ''
  );
  const [course, setCourse] = useState(mode === 'demo' ? demoActor.course : profile?.course || '');
  const [yearOfStudy, setYearOfStudy] = useState(
    mode === 'demo' ? demoActor.yearOfStudy : profile?.yearOfStudy || 'Year 1'
  );
  const [emergencyName, setEmergencyName] = useState(privateProfile?.emergencyContactName || '');
  const [emergencyPhone, setEmergencyPhone] = useState(privateProfile?.emergencyContactPhone || '');

  const [notifyAnnouncements, setNotifyAnnouncements] = useState(privateProfile?.notifyAnnouncements ?? true);
  const [notifyMaintenance, setNotifyMaintenance] = useState(privateProfile?.notifyMaintenance ?? true);
  const [notifyDeliveries, setNotifyDeliveries] = useState(privateProfile?.notifyDeliveries ?? true);
  const [notifyCommunity, setNotifyCommunity] = useState(privateProfile?.notifyCommunity ?? true);

  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletePhrase, setDeletePhrase] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const usesPasswordAuth = Boolean(user?.providerData?.some((p) => p.providerId === 'password'));

  useEffect(() => {
    if (mode === 'live' && profile) {
      setDisplayName(profile.displayName || '');
      setCourse(profile.course || '');
      setYearOfStudy(profile.yearOfStudy || 'Year 1');
    }
    if (mode === 'live' && privateProfile) {
      setPhone(privateProfile.phone || '');
      setUniversityId(privateProfile.universityId || '');
      setEmergencyName(privateProfile.emergencyContactName || '');
      setEmergencyPhone(privateProfile.emergencyContactPhone || '');
      setNotifyAnnouncements(privateProfile.notifyAnnouncements);
      setNotifyMaintenance(privateProfile.notifyMaintenance);
      setNotifyDeliveries(privateProfile.notifyDeliveries);
      setNotifyCommunity(privateProfile.notifyCommunity);
    }
  }, [mode, profile, privateProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedBanner(null);
    if (mode === 'demo') {
      setSavedBanner('Profile preferences updated in demonstration preview (sign in to save to Firebase).');
      return;
    }
    setBusy(true);
    try {
      await updateUserProfiles({
        displayName,
        course,
        yearOfStudy,
        phone,
        universityId,
        emergencyContactName: emergencyName,
        emergencyContactPhone: emergencyPhone,
        notifyAnnouncements,
        notifyMaintenance,
        notifyDeliveries,
        notifyCommunity,
      });
      setSavedBanner('Profile and notification preferences saved to Cloud Firestore.');
    } finally {
      setBusy(false);
    }
  };

  const handleEnablePush = async () => {
    setPushMessage(null);
    const result = await registerWebPushNotifications();
    if (result.token) {
      if (mode === 'live') {
        await updateUserProfiles({ pushEnabled: true, fcmToken: result.token });
      }
      setPushMessage('Web push notifications enabled and device token registered.');
    } else {
      setPushMessage(result.reason || 'Push notifications are not configured in this browser.');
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Profile &amp; Settings</h1>
        <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
          Personal information, room allocation, theme preference, notifications, and account security.
        </p>
      </div>

      {savedBanner && (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#35D6B0]/40 bg-[#35D6B0]/10 p-3.5 text-sm text-[#0D8A6D] dark:text-[#35D6B0]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedBanner}</span>
        </div>
      )}

      {/* Residence & Room Summary */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">Assigned Residence &amp; Room</p>
            <h2 className="mt-1 font-display text-xl font-bold">
              {activeResidence?.name || demoActor.residenceName} · Room{' '}
              <span className="font-mono">
                {mode === 'demo' ? demoActor.roomNumber : activeMembership?.roomNumber || profile?.activeRoomNumber || 'Pending'}
              </span>
            </h2>
            <p className="mt-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
              {activeResidence?.address || 'Residence address available once assigned'}
            </p>
          </div>
          <PWAInstallButton />
        </div>
      </section>

      {/* Profile Editing Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-5"
      >
        <div className="flex items-center gap-2.5">
          <User className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0]" />
          <h2 className="font-display text-lg font-bold">Personal &amp; Academic Details</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-email" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Account Email (Verified)
            </label>
            <input
              id="prof-email"
              type="email"
              disabled
              value={mode === 'demo' ? demoActor.email : user?.email || ''}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-[#8B9AAA]"
            />
          </div>
          <div>
            <label htmlFor="prof-phone" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Phone Number
            </label>
            <input
              id="prof-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-reg" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Student / Institution ID
            </label>
            <input
              id="prof-reg"
              type="text"
              value={universityId}
              onChange={(e) => setUniversityId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm font-mono"
            />
          </div>
          <div>
            <label htmlFor="prof-course" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Course / Faculty
            </label>
            <input
              id="prof-course"
              type="text"
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-year" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Year of Study
            </label>
            <select
              id="prof-year"
              value={yearOfStudy}
              onChange={(e) => setYearOfStudy(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm"
            >
              {['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Postgraduate'].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="prof-em-name" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Emergency Contact Name
            </label>
            <input
              id="prof-em-name"
              type="text"
              value={emergencyName}
              onChange={(e) => setEmergencyName(e.target.value)}
              placeholder="Parent / Guardian name"
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-em-phone" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Emergency Contact Phone
            </label>
            <input
              id="prof-em-phone"
              type="tel"
              value={emergencyPhone}
              onChange={(e) => setEmergencyPhone(e.target.value)}
              placeholder="+254 7..."
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        {/* Notification Preferences */}
        <div className="border-t border-slate-200 dark:border-slate-800 pt-5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0]" />
              <h3 className="font-display text-base font-bold">Notification Preferences</h3>
            </div>
            <button
              type="button"
              onClick={() => void handleEnablePush()}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Configure Browser Push (FCM)
            </button>
          </div>
          {pushMessage && (
            <p className="mt-2 rounded-xl bg-[#F4F6F8] dark:bg-[#0B131F] p-3 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
              {pushMessage}
            </p>
          )}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { label: 'Official Residence Announcements', checked: notifyAnnouncements, setter: setNotifyAnnouncements },
              { label: 'FixIt Maintenance Status Updates', checked: notifyMaintenance, setter: setNotifyMaintenance },
              { label: 'Parcel & Delivery Alerts', checked: notifyDeliveries, setter: setNotifyDeliveries },
              { label: 'Community Replies & Activity', checked: notifyCommunity, setter: setNotifyCommunity },
            ].map((item) => (
              <label
                key={item.label}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-3 text-sm cursor-pointer"
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.setter(e.target.checked)}
                  className="h-4 w-4 accent-[#35D6B0]"
                />
              </label>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-5 py-2.5 text-sm font-semibold text-white dark:text-[#101B2B] min-h-[44px]"
          >
            <Save className="h-4 w-4" />
            <span>{busy ? 'Saving…' : 'Save Preferences'}</span>
          </button>
        </div>
      </form>

      {/* Theme, Privacy, Support & Sign Out */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4">
          <h2 className="font-display text-base font-bold">Appearance</h2>
          <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
            Choose Light, Dark, or follow your device system setting.
          </p>
          <ThemeToggle
            onSelectTheme={(pref) => {
              if (mode === 'live' && user?.emailVerified) {
                void updateUserProfiles({ themePreference: pref });
              }
            }}
          />
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4">
          <h2 className="font-display text-base font-bold flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0]" />
            Privacy, Support &amp; Account
          </h2>
          <p className="text-xs leading-relaxed text-[#5B6B7D] dark:text-[#8B9AAA]">
            Your phone number, registration number, and emergency contact are isolated in private Firestore storage accessible only to you and verified residence staff.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="mailto:support@kaalink.co.ke"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              Help &amp; Support
            </a>
            <button
              type="button"
              onClick={async () => {
                if (mode === 'live') await logout();
                navigate('/');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
            >
              <LogOut className="h-3.5 w-3.5" />
              {mode === 'demo' ? 'Exit Demo Mode' : 'Sign Out Securely'}
            </button>
          </div>
        </section>
      </div>

      {/* Danger Zone: Self-Service Account Deletion */}
      <section className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-[#101B2B] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-rose-700 dark:text-rose-400 flex items-center gap-2">
              <Trash2 className="h-4 w-4" />
              Delete Account
            </h2>
            <p className="mt-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA] leading-relaxed">
              Permanently remove your KaaLink profile, contact details, and active residence membership. Community posts and comments are anonymised as &ldquo;Deleted Member&rdquo; while operational records required for property continuity are preserved.
            </p>
          </div>
          {mode === 'live' && !showDeleteConfirm && (
            <button
              type="button"
              onClick={() => {
                setDeleteError(null);
                setShowDeleteConfirm(true);
              }}
              className="rounded-xl border border-rose-300 dark:border-rose-800 px-4 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 whitespace-nowrap shrink-0 min-h-[40px]"
            >
              Request Account Deletion
            </button>
          )}
        </div>

        {mode === 'demo' && (
          <p className="rounded-xl bg-[#F4F6F8] dark:bg-[#0B131F] p-3 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
            Account deletion is disabled in Demonstration Mode. Sign in with a verified student account to manage or delete your profile.
          </p>
        )}

        {mode === 'live' && showDeleteConfirm && (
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
                <label htmlFor="delete-phrase" className="block text-xs font-semibold text-rose-800 dark:text-rose-200">
                  Type <span className="font-mono">DELETE MY ACCOUNT</span> to confirm
                </label>
                <input
                  id="delete-phrase"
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
                  <label htmlFor="delete-password" className="block text-xs font-semibold text-rose-800 dark:text-rose-200">
                    Current Password
                  </label>
                  <input
                    id="delete-password"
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
                  setShowDeleteConfirm(false);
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
