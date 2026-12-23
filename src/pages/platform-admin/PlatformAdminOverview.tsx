import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  PauseCircle,
  Search,
  Users,
  XCircle,
} from 'lucide-react';
import { usePlatformAdminData } from '../../components/PlatformAdminShell';

export const PlatformAdminOverview: React.FC = () => {
  const { loading, error, snapshot } = usePlatformAdminData();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const counts = useMemo(() => {
    const pendingApps = snapshot.registrations.filter(
      (r) => r.status === 'pending' || r.status === 'info_requested'
    ).length;
    const rejectedApps = snapshot.registrations.filter((r) => r.status === 'rejected').length;
    const approvedRes = snapshot.residences.filter(
      (r) =>
        r.active &&
        (!r.verificationStatus || r.verificationStatus === 'approved') &&
        (!r.operatingStatus || r.operatingStatus === 'active')
    ).length;
    const suspendedRes = snapshot.residences.filter(
      (r) =>
        r.verificationStatus === 'suspended' ||
        r.operatingStatus === 'temporarily_inactive' ||
        r.operatingStatus === 'pending_reactivation' ||
        r.operatingStatus === 'permanently_closed' ||
        !r.active
    ).length;
    const totalRegistered = snapshot.residences.length + pendingApps + rejectedApps;

    return {
      totalRegistered,
      pendingApps,
      approvedRes,
      rejectedApps,
      suspendedRes,
      totalUsers: snapshot.users.length,
    };
  }, [snapshot]);

  const combinedDirectory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const resItems = snapshot.residences.map((r) => {
      const op = r.operatingStatus || 'active';
      const status =
        op === 'permanently_closed' || op === 'temporarily_inactive' || op === 'pending_reactivation'
          ? op
          : !r.active || r.verificationStatus === 'suspended'
          ? 'suspended'
          : 'approved';
      return {
        id: r.id,
        kind: 'residence' as const,
        name: r.name,
        areaCity: `${r.area}, ${r.city}`,
        ownerName: r.ownerName || r.ownerUid,
        rooms: r.totalRooms,
        beds: r.totalBedCapacity || r.totalRooms,
        status,
        updatedAt: r.updatedAt,
      };
    });

    const nonApprovedRegs = snapshot.registrations
      .filter((reg) => reg.status !== 'approved')
      .map((reg) => ({
        id: reg.id,
        kind: 'registration' as const,
        name: reg.residenceName,
        areaCity: `${reg.area}, ${reg.city}`,
        ownerName: reg.ownerName,
        rooms: reg.approximateRooms,
        beds: reg.totalBedCapacity,
        status: reg.status,
        updatedAt: reg.updatedAt,
      }));

    return [...nonApprovedRegs, ...resItems]
      .filter((item) => (statusFilter === 'all' ? true : item.status === statusFilter))
      .filter(
        (item) =>
          !q ||
          item.name.toLowerCase().includes(q) ||
          item.areaCity.toLowerCase().includes(q) ||
          item.ownerName.toLowerCase().includes(q)
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [snapshot, searchQuery, statusFilter]);

  if (loading && snapshot.residences.length === 0 && snapshot.registrations.length === 0) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Platform Overview
          </h1>
          <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
            Network-wide residence onboarding, verification states, user counts, and governance activity.
          </p>
        </div>
        <Link
          to="/platform-admin/residences"
          className="inline-flex items-center gap-2 rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-4 py-2.5 text-xs font-semibold text-white dark:text-[#101B2B] whitespace-nowrap shrink-0"
        >
          <span>Review Applications ({counts.pendingApps})</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Total Registered', value: counts.totalRegistered, icon: Building2, tone: 'text-[#101B2B] dark:text-[#F4F6F8]' },
          { label: 'Pending Review', value: counts.pendingApps, icon: Clock, tone: 'text-amber-600 dark:text-amber-300' },
          { label: 'Approved Live', value: counts.approvedRes, icon: CheckCircle2, tone: 'text-[#0D8A6D] dark:text-[#35D6B0]' },
          { label: 'Rejected Apps', value: counts.rejectedApps, icon: XCircle, tone: 'text-rose-600 dark:text-rose-400' },
          { label: 'Inactive / Closed', value: counts.suspendedRes, icon: PauseCircle, tone: 'text-rose-600 dark:text-rose-400' },
          { label: 'Registered Users', value: counts.totalUsers, icon: Users, tone: 'text-[#101B2B] dark:text-[#F4F6F8]' },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-4"
            >
              <div className="flex items-center justify-between text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                <span>{kpi.label}</span>
                <Icon className={`h-4 w-4 ${kpi.tone}`} />
              </div>
              <p className={`mt-2 font-display text-2xl font-bold tabular-nums ${kpi.tone}`}>
                {kpi.value}
              </p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Residence Search & Filtering */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold">Residence Search &amp; Status</h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-1.5">
                <Search className="h-3.5 w-3.5 text-[#8B9AAA]" />
                <input
                  type="search"
                  aria-label="Search platform residences"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Name, area, owner…"
                  className="bg-transparent text-xs outline-none w-36"
                />
              </div>
              <select
                aria-label="Filter residence status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-1.5 text-xs outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="info_requested">Info Requested</option>
                <option value="approved">Approved</option>
                <option value="temporarily_inactive">Temporarily Inactive</option>
                <option value="pending_reactivation">Pending Reactivation</option>
                <option value="permanently_closed">Permanently Closed</option>
                <option value="suspended">Suspended</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>

          {combinedDirectory.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
              No residences or applications match this filter.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {combinedDirectory.slice(0, 12).map((item) => (
                <div key={`${item.kind}_${item.id}`} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{item.name}</p>
                    <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA] truncate">
                      {item.areaCity} · {item.ownerName} · {item.rooms} rooms
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-xs font-semibold capitalize ${
                        item.status === 'approved'
                          ? 'text-[#0D8A6D] dark:text-[#35D6B0]'
                          : item.status === 'suspended' || item.status === 'rejected'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-600 dark:text-amber-300'
                      }`}
                    >
                      {item.status.replace('_', ' ')}
                    </span>
                    <Link
                      to="/platform-admin/residences"
                      className="text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA] hover:underline"
                    >
                      Inspect
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Platform Activity */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0]" />
              Recent Platform Activity
            </h2>
            <Link to="/platform-admin/access" className="text-xs font-semibold text-[#0D8A6D] dark:text-[#35D6B0] hover:underline">
              Full Audit Log
            </Link>
          </div>

          {snapshot.auditLogs.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
              No audit activity recorded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {snapshot.auditLogs.slice(0, 10).map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-slate-100 dark:border-slate-800 bg-[#F4F6F8] dark:bg-[#0B131F] p-3"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#5B6B7D] dark:text-[#8B9AAA]">
                    <span className="font-mono font-semibold text-[#101B2B] dark:text-[#F4F6F8]">
                      {log.action}
                    </span>
                    <span className="tabular-nums">
                      {new Date(log.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#101B2B] dark:text-[#F4F6F8]">{log.summary}</p>
                  <p className="mt-0.5 text-[11px] text-[#5B6B7D] dark:text-[#8B9AAA]">
                    Actor: {log.actorName} · Scope: {log.residenceId}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
