import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Building2,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { ThemeToggle } from './ThemeToggle';
import { useAuth } from '../context/AuthContext';
import {
  fetchPlatformGovernanceData,
  type PlatformSnapshot,
} from '../lib/platformAdminService';

interface PlatformAdminContextValue {
  loading: boolean;
  error: string | null;
  snapshot: PlatformSnapshot;
  refreshGovernance: () => Promise<void>;
}

const emptySnapshot: PlatformSnapshot = {
  registrations: [],
  residences: [],
  users: [],
  platformAdmins: [],
  auditLogs: [],
};

const PlatformAdminContext = createContext<PlatformAdminContextValue | undefined>(undefined);

export function usePlatformAdminData() {
  const ctx = useContext(PlatformAdminContext);
  if (!ctx) throw new Error('usePlatformAdminData must be used inside PlatformAdminShell');
  return ctx;
}

export const PlatformAdminShell: React.FC = () => {
  const { user, profile, staffAssignments, logout, updateUserProfiles } = useAuth();
  const navigate = useNavigate();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<PlatformSnapshot>(emptySnapshot);

  const refreshGovernance = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await fetchPlatformGovernanceData();
      setSnapshot(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load platform governance records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshGovernance();
  }, [refreshGovernance]);

  const pendingCount = snapshot.registrations.filter(
    (r) => r.status === 'pending' || r.status === 'info_requested'
  ).length;

  const navItems = [
    { to: '/platform-admin', label: 'Platform Overview', icon: LayoutDashboard, end: true },
    {
      to: '/platform-admin/residences',
      label: pendingCount > 0 ? `Residences (${pendingCount})` : 'Residences & Review',
      icon: ClipboardCheck,
      end: false,
    },
    { to: '/platform-admin/access', label: 'Users, Admins & Audit', icon: Users, end: false },
  ];

  const handleSignOut = async () => {
    await logout();
    navigate('/');
  };

  const SidebarContent = (
    <div className="flex h-full flex-col bg-[#101B2B] text-[#F4F6F8]">
      <div className="flex h-16 items-center justify-between px-5 border-b border-slate-800">
        <Link to="/" className="whitespace-nowrap shrink-0">
          <BrandMark />
        </Link>
        <button
          type="button"
          aria-label="Close governance navigation"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="px-5 py-4 border-b border-slate-800">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#35D6B0]">
          <Shield className="h-3.5 w-3.5 shrink-0" />
          <span>KaaLink Platform Governance</span>
        </div>
        <p className="mt-1.5 text-sm font-semibold truncate">
          {profile?.displayName || user?.displayName || 'Platform Administrator'}
        </p>
        <p className="text-xs text-slate-400 truncate">{user?.email}</p>
      </div>

      <nav aria-label="Platform administration navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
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
                    ? 'bg-[#35D6B0] text-[#101B2B]'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800 space-y-2.5">
        {staffAssignments.some((s) => s.active) && (
          <Link
            to="/management"
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition whitespace-nowrap"
          >
            <Building2 className="h-3.5 w-3.5 text-[#35D6B0]" />
            <span>Residence Management</span>
          </Link>
        )}
        <div className="flex items-center justify-between gap-2">
          <ThemeToggle
            variant="compact"
            onSelectTheme={(pref) => {
              if (user?.emailVerified) void updateUserProfiles({ themePreference: pref });
            }}
          />
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition min-h-[40px] whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <PlatformAdminContext.Provider value={{ loading, error, snapshot, refreshGovernance }}>
      <div className="min-h-screen bg-[#F4F6F8] dark:bg-[#0B131F] text-[#101B2B] dark:text-[#F4F6F8] flex">
        <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-800 bg-[#101B2B]">
          {SidebarContent}
        </aside>

        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden bg-black/60 backdrop-blur-xs">
            <aside className="w-72 max-w-[85vw] h-full border-r border-slate-800 bg-[#101B2B]">
              {SidebarContent}
            </aside>
          </div>
        )}

        <div className="flex-1 lg:pl-64 flex flex-col min-h-screen min-w-0">
          <header className="sticky top-0 z-30 h-16 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#101B2B]/95 backdrop-blur-md">
            <div className="flex h-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  aria-label="Open governance menu"
                  onClick={() => setMobileNavOpen(true)}
                  className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700"
                >
                  <Menu className="h-5 w-5" />
                </button>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0D8A6D] dark:text-[#35D6B0] truncate">
                    Platform Administration · Network Governance
                  </p>
                  <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA] truncate">
                    Separate from residence-level operations
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void refreshGovernance()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">Refresh</span>
                </button>
              </div>
            </div>
          </header>

          <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
            <Outlet />
          </main>
        </div>
      </div>
    </PlatformAdminContext.Provider>
  );
};
