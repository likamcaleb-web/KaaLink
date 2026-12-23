import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  Eye,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Package,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { NotificationDrawer } from './NotificationDrawer';
import { ThemeToggle } from './ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { usePortalData } from '../context/PortalDataContext';
import {
  canAccessStudentPreview,
  canManageStaffAndSettings,
  canModerateCommunity,
} from '../lib/kaalinkLogic';

export const ManagementShell: React.FC = () => {
  const { user, profile, isPlatformAdmin, logout, updateUserProfiles } = useAuth();
  const {
    mode,
    activeResidence,
    residences,
    selectedResidenceId,
    setSelectedResidenceId,
    activeResidenceRole,
    activeStaffRecord,
    activeResidenceOperational,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    demoManager,
  } = usePortalData();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  useEffect(() => {
    const requestedRes = searchParams.get('residence');
    if (
      mode === 'live' &&
      requestedRes &&
      residences.some((r) => r.id === requestedRes) &&
      selectedResidenceId !== requestedRes
    ) {
      setSelectedResidenceId(requestedRes);
    }
  }, [mode, searchParams, residences, selectedResidenceId, setSelectedResidenceId]);

  const basePath = mode === 'demo' ? '/demo/management' : '/management';
  const unreadCount = notifications.filter((n) => !n.read).length;

  const managerName =
    mode === 'demo'
      ? demoManager.displayName
      : profile?.displayName || user?.displayName || 'Manager';
  const roleLabel =
    mode === 'demo'
      ? 'Residence Owner (Demo)'
      : activeResidenceRole.replace('_', ' ');

  const canSeeAdminSections =
    mode === 'demo' || canManageStaffAndSettings(activeResidenceRole);
  const canSeeCommunityModeration =
    mode === 'demo' || canModerateCommunity(activeResidenceRole);
  const canSeeStudentPreview =
    mode === 'demo' ||
    canAccessStudentPreview({
      staffRole: activeStaffRecord?.role,
      staffActive: activeStaffRecord?.active,
      canPreviewStudent: activeStaffRecord?.canPreviewStudent,
      accountStatus: profile?.accountStatus,
    });

  const navItems = [
    { to: basePath, label: 'Overview', icon: LayoutDashboard, end: true, allowed: true },
    { to: `${basePath}/residents`, label: 'Residents', icon: Users, end: false, allowed: true },
    { to: `${basePath}/announcements`, label: 'Announcements', icon: Megaphone, end: false, allowed: true },
    { to: `${basePath}/community`, label: 'Community', icon: MessageSquare, end: false, allowed: canSeeCommunityModeration },
    { to: `${basePath}/maintenance`, label: 'Maintenance', icon: Wrench, end: false, allowed: true },
    { to: `${basePath}/deliveries`, label: 'Deliveries', icon: Package, end: false, allowed: true },
    { to: `${basePath}/staff`, label: 'Staff & Roles', icon: ShieldCheck, end: false, allowed: canSeeAdminSections },
    { to: `${basePath}/reports`, label: 'Reports', icon: BarChart3, end: false, allowed: canSeeAdminSections },
    { to: `${basePath}/settings`, label: 'Settings', icon: Settings, end: false, allowed: canSeeAdminSections },
  ].filter((item) => item.allowed);

  const handleSignOut = async () => {
    if (mode === 'demo') {
      navigate('/');
      return;
    }
    await logout();
    navigate('/');
  };

  const SidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200 dark:border-slate-800">
        <Link to="/" className="whitespace-nowrap shrink-0">
          <BrandMark />
        </Link>
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5B6B7D]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800/80">
        <div className="flex items-center gap-2 text-xs font-medium text-[#0D8A6D] dark:text-[#35D6B0]">
          <Building2 className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{activeResidence?.name || 'Residence Console'}</span>
        </div>
        {residences.length > 1 && (
          <div className="mt-2">
            <label htmlFor="mgmt-residence-select" className="sr-only">
              Active Residence
            </label>
            <select
              id="mgmt-residence-select"
              value={selectedResidenceId || activeResidence?.id || ''}
              onChange={(e) => setSelectedResidenceId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-2.5 py-1.5 text-xs font-medium outline-none focus:border-[#35D6B0]"
            >
              {residences.map((res) => (
                <option key={res.id} value={res.id}>
                  {res.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <p className="mt-1.5 text-sm font-semibold truncate">{managerName}</p>
        <p className="text-xs capitalize text-[#5B6B7D] dark:text-[#8B9AAA]">{roleLabel}</p>
      </div>

      <nav aria-label="Management portal navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileNavOpen(false)}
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
        {mode === 'live' && isPlatformAdmin && (
          <Link
            to="/platform-admin"
            className="flex items-center justify-center gap-2 rounded-xl bg-[#101B2B] dark:bg-[#162336] px-3 py-2 text-xs font-semibold text-[#35D6B0] hover:opacity-90 transition whitespace-nowrap"
          >
            <Shield className="h-3.5 w-3.5" />
            <span>Platform Admin Portal</span>
          </Link>
        )}
        {canSeeStudentPreview && (
          <Link
            to={`${basePath}/student-preview`}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition whitespace-nowrap"
          >
            <Eye className="h-3.5 w-3.5 text-[#0D8A6D] dark:text-[#35D6B0]" />
            <span>Student Preview (Read-Only)</span>
          </Link>
        )}
        <div className="flex items-center justify-between gap-2">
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
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F6F8] dark:bg-[#0B131F] text-[#101B2B] dark:text-[#F4F6F8] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B]">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden bg-black/50 backdrop-blur-xs">
          <aside className="w-72 max-w-[85vw] h-full border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B]">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Workspace Column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen min-w-0">
        <header className="sticky top-0 z-30 h-16 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#101B2B]/90 backdrop-blur-md">
          <div className="flex h-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA] truncate">
                  {mode === 'demo'
                    ? 'Demonstration Preview · Sample Residence Management (Not saved to Firebase)'
                    : `${activeResidence?.name || 'KaaLink Management'} · Live Firestore Console`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="hidden md:flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-1.5 w-60">
                <Search className="h-3.5 w-3.5 text-[#8B9AAA] shrink-0" />
                <input
                  type="search"
                  aria-label="Quick search management records"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Filter residents or tickets…"
                  className="w-full bg-transparent text-xs outline-none"
                />
              </div>

              {mode === 'demo' && (
                <Link
                  to="/auth"
                  className="hidden sm:inline-flex items-center rounded-xl bg-[#35D6B0] px-3 py-1.5 text-xs font-semibold text-[#101B2B] whitespace-nowrap"
                >
                  Sign In (Live)
                </Link>
              )}

              <button
                type="button"
                aria-label="Open notifications"
                onClick={() => setNotifOpen(true)}
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#162336]"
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

        <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {mode === 'live' && activeResidence && !activeResidenceOperational && (
            <div className="mb-6 flex items-start gap-3 rounded-2xl border border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-4 text-sm text-rose-800 dark:text-rose-200">
              <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
              <div>
                <p className="font-semibold">
                  {activeResidence.operatingStatus === 'permanently_closed'
                    ? 'Residence Permanently Closed Under 6-Month Inactivity Policy'
                    : activeResidence.operatingStatus === 'pending_reactivation'
                    ? 'Reactivation Request Pending Platform Administration Review'
                    : activeResidence.operatingStatus === 'temporarily_inactive'
                    ? 'Residence Marked Temporarily Inactive'
                    : 'Residence Operations Suspended by KaaLink Platform Administration'}
                </p>
                <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">
                  {activeResidence.operatingStatus === 'permanently_closed'
                    ? activeResidence.closureReason ||
                      'This residence is permanently closed and read-only for historical records.'
                    : activeResidence.operatingStatus === 'pending_reactivation'
                    ? activeResidence.reactivationNotes ||
                      'Awaiting Platform Administration approval to resume residence operations.'
                    : activeResidence.operatingStatus === 'temporarily_inactive'
                    ? activeResidence.inactivityReason ||
                      'Normal invitations and resident bookings are paused. Owners can request reactivation in Settings.'
                    : activeResidence.suspensionReason ||
                      'Student onboarding, invitation code generation, and residence profile changes are locked until this property is reactivated.'}
                </p>
              </div>
            </div>
          )}
          <Outlet context={{ globalSearch }} />
        </main>
      </div>

      <NotificationDrawer
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        notifications={notifications}
        onMarkRead={(id) => void markNotificationRead(id)}
        onMarkAllRead={() => void markAllNotificationsRead()}
        onNavigate={(link) => {
          const safeLink =
            mode === 'demo' && !link.startsWith('/demo')
              ? link.startsWith('/management')
                ? `/demo${link}`
                : '/demo/management'
              : link;
          navigate(safeLink);
        }}
      />
    </div>
  );
};
