import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Briefcase,
  Home,
  LogOut,
  MessageSquare,
  User,
  Wrench,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { NotificationDrawer } from './NotificationDrawer';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemeToggle } from './ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { usePortalData } from '../context/PortalDataContext';

export const StudentShell: React.FC = () => {
  const { user, profile, activeMembership, logout, updateUserProfiles } = useAuth();
  const {
    mode,
    activeResidence,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    demoActor,
  } = usePortalData();
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);

  const basePath = mode === 'demo' ? '/demo/student' : '/student';
  const unreadCount = notifications.filter((n) => !n.read).length;

  const displayName =
    mode === 'demo'
      ? demoActor.displayName
      : profile?.displayName || user?.displayName || 'Student';
  const roomNumber =
    mode === 'demo'
      ? demoActor.roomNumber
      : activeMembership?.roomNumber || profile?.activeRoomNumber || 'Pending Room';
  const residenceName =
    activeResidence?.name ||
    (mode === 'demo' ? demoActor.residenceName : profile?.activeResidenceName || 'KaaLink Residence');

  const navItems = [
    { to: basePath, label: 'Home', icon: Home, end: true },
    { to: `${basePath}/fixit`, label: 'FixIt', icon: Wrench, end: false },
    { to: `${basePath}/community`, label: 'Community', icon: MessageSquare, end: false },
    { to: `${basePath}/services`, label: 'Services', icon: Briefcase, end: false },
    { to: `${basePath}/profile`, label: 'Profile', icon: User, end: false },
  ];

  const handleSignOut = async () => {
    if (mode === 'demo') {
      navigate('/');
      return;
    }
    await logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-[#F4F6F8] dark:bg-[#0B131F] text-[#101B2B] dark:text-[#F4F6F8] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B]">
        <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200 dark:border-slate-800">
          <Link to="/" className="whitespace-nowrap shrink-0">
            <BrandMark />
          </Link>
        </div>

        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800/80">
          <p className="text-xs font-medium text-[#0D8A6D] dark:text-[#35D6B0] truncate">
            {residenceName}
          </p>
          <p className="mt-0.5 text-sm font-semibold truncate">{displayName}</p>
          <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA] font-mono">
            Room {roomNumber}
          </p>
        </div>

        <nav aria-label="Student portal navigation" className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition min-h-[42px] whitespace-nowrap ${
                    isActive
                      ? 'bg-[#101B2B] text-[#F4F6F8] dark:bg-[#35D6B0] dark:text-[#101B2B]'
                      : 'text-[#5B6B7D] dark:text-[#8B9AAA] hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-[#101B2B] dark:hover:text-[#F4F6F8]'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
          <PWAInstallButton compact />
          {mode === 'demo' && (
            <Link
              to="/demo/management"
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition whitespace-nowrap"
            >
              <span>Management Demo</span>
            </Link>
          )}
          <div className="flex items-center justify-between gap-2 pt-1">
            <ThemeToggle
              variant="compact"
              onSelectTheme={(pref) => {
                if (mode === 'live' && user?.emailVerified) {
                  void updateUserProfiles({ themePreference: pref });
                }
              }}
            />
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA] hover:text-[#101B2B] dark:hover:text-[#F4F6F8] hover:bg-slate-50 dark:hover:bg-slate-800 transition min-h-[40px] whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{mode === 'demo' ? 'Exit Demo' : 'Sign Out'}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 w-full md:pl-64 flex flex-col min-h-screen">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-14 md:h-16 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#101B2B]/90 backdrop-blur-md">
          <div className="mx-auto flex h-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <Link to="/" className="md:hidden shrink-0">
                <BrandMark size={24} />
              </Link>
              <div className="hidden md:block min-w-0">
                <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA] truncate">
                  {mode === 'demo'
                    ? 'Demonstration Preview · Sample records (not saved to Firebase)'
                    : `${residenceName} · Live Firebase Session`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {mode === 'demo' && (
                <Link
                  to="/auth"
                  className="hidden sm:inline-flex items-center rounded-xl bg-[#35D6B0] px-3 py-1.5 text-xs font-semibold text-[#101B2B] whitespace-nowrap shrink-0"
                >
                  Sign In (Live)
                </Link>
              )}
              <button
                type="button"
                aria-label="Open notifications"
                onClick={() => setNotifOpen(true)}
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#162336] hover:bg-slate-50 dark:hover:bg-slate-800 transition"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#35D6B0] px-1 font-mono text-[10px] font-bold text-[#101B2B]">
                    {unreadCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>

        {mode === 'demo' && (
          <div className="md:hidden border-b border-amber-300/60 dark:border-amber-700/40 bg-amber-50 dark:bg-amber-950/30 px-4 py-1.5 text-[11px] font-medium text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2">
            <span>Demo Preview · Not connected to live Firebase</span>
            <Link to="/demo/management" className="underline whitespace-nowrap shrink-0">
              Manager Demo
            </Link>
          </div>
        )}

        <main className="flex-1 min-w-0 mx-auto w-full max-w-5xl px-4 sm:px-6 pt-6 pb-24 md:pb-10">
          {mode === 'live' && activeResidence && (!activeResidence.active || (activeResidence.operatingStatus && activeResidence.operatingStatus !== 'active')) && (
            <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 text-xs text-amber-900 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <div>
                <p className="font-semibold">
                  {activeResidence.operatingStatus === 'permanently_closed'
                    ? 'Residence Permanently Closed'
                    : activeResidence.operatingStatus === 'temporarily_inactive' || activeResidence.operatingStatus === 'pending_reactivation'
                    ? 'Residence Temporarily Inactive'
                    : 'Residence Operations Paused'}
                </p>
                <p className="mt-0.5">
                  {activeResidence.operatingStatus === 'permanently_closed'
                    ? 'This residence record is closed and read-only. You can still review past notices or manage your account.'
                    : activeResidence.inactivityReason ||
                      activeResidence.suspensionReason ||
                      'New FixIt submissions, community posts, and parcel updates are paused while this property is inactive.'}
                </p>
              </div>
            </div>
          )}
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (< 15% mobile height) */}
      <nav
        aria-label="Student mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#101B2B]/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-5 h-15">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition min-h-[44px] ${
                    isActive
                      ? 'text-[#0D8A6D] dark:text-[#35D6B0]'
                      : 'text-[#5B6B7D] dark:text-[#8B9AAA]'
                  }`
                }
              >
                <Icon className="h-5 w-5" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      <NotificationDrawer
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        notifications={notifications}
        onMarkRead={(id) => void markNotificationRead(id)}
        onMarkAllRead={() => void markAllNotificationsRead()}
        onNavigate={(link) => {
          const target = mode === 'demo' && !link.startsWith('/demo') ? `/demo${link}` : link;
          navigate(target);
        }}
      />
    </div>
  );
};
