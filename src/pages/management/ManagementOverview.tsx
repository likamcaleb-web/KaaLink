import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Eye,
  MessageSquareText,
  Package,
  UserCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePortalData } from '../../context/PortalDataContext';
import {
  canAccessStudentPreview,
  canModerateCommunity,
  computeMaintenanceStats,
  computeOccupancyStats,
} from '../../lib/kaalinkLogic';

export const ManagementOverview: React.FC = () => {
  const { accountStatus } = useAuth();
  const {
    mode,
    loading,
    activeResidence,
    activeResidenceRole,
    activeStaffRecord,
    rooms,
    memberships,
    maintenanceRequests,
    deliveries,
    auditLogs,
  } = usePortalData();

  const basePath = mode === 'demo' ? '/demo/management' : '/management';
  const showCommunityLink =
    mode === 'demo' || canModerateCommunity(activeResidenceRole, activeStaffRecord?.role);
  const showPreviewLink =
    mode === 'demo' ||
    canAccessStudentPreview({
      staffRole: activeStaffRecord?.role,
      staffActive: activeStaffRecord?.active,
      canPreviewStudent: activeStaffRecord?.canPreviewStudent,
      accountStatus,
    });
  const approvedResidents = memberships.filter((m) => m.status === 'approved');
  const pendingRequests = memberships.filter((m) => m.status === 'pending');
  const occupancy = computeOccupancyStats(rooms);
  const maintStats = computeMaintenanceStats(maintenanceRequests);
  const awaitingParcels = deliveries.filter((d) => d.status === 'Awaiting Collection');
  const openTickets = maintenanceRequests.filter(
    (r) => r.status !== 'Resolved' && r.status !== 'Withdrawn'
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
          ))}
        </div>
        <div className="h-72 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            {activeResidence ? `${activeResidence.name} Overview` : 'Management Overview'}
          </h1>
          <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
            {activeResidence
              ? `${activeResidence.area}, ${activeResidence.city}${
                  activeResidence.propertyType ? ` · ${activeResidence.propertyType}` : ''
                }${
                  activeResidence.buildingCount
                    ? ` · ${activeResidence.buildingCount} building(s)`
                    : ''
                }`
              : 'Select an assigned residence or submit a new property registration.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {showPreviewLink && (
            <Link
              to={`${basePath}/student-preview`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101B2B] px-3.5 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap min-h-[42px]"
            >
              <Eye className="h-3.5 w-3.5 text-[#0D8A6D] dark:text-[#35D6B0]" />
              <span>Student Preview</span>
            </Link>
          )}
          {showCommunityLink && (
            <Link
              to={`${basePath}/community`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101B2B] px-3.5 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap min-h-[42px]"
            >
              <MessageSquareText className="h-3.5 w-3.5 text-[#0D8A6D] dark:text-[#35D6B0]" />
              <span>Community</span>
            </Link>
          )}
          <Link
            to={`${basePath}/announcements`}
            className="inline-flex items-center gap-2 rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-4 py-2.5 text-xs font-semibold text-white dark:text-[#101B2B] whitespace-nowrap min-h-[42px]"
          >
            Publish Notice
          </Link>
        </div>
      </div>

      {mode === 'live' && !activeResidence && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold">No Assigned Residence Selected</h2>
            <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
              Submit a residence registration for Platform Admin review or contact your property owner to activate your staff assignment.
            </p>
          </div>
          <Link
            to="/register-residence"
            className="rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-5 py-3 text-sm font-semibold text-white dark:text-[#101B2B] whitespace-nowrap shrink-0"
          >
            Register a Residence
          </Link>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-5">
          <div className="flex items-center justify-between text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
            <span>Approved Residents</span>
            <Users className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums">{approvedResidents.length}</p>
          <p className="mt-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
            Active verified memberships
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-5">
          <div className="flex items-center justify-between text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
            <span>Occupancy Overview</span>
            <Building2 className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums">{occupancy.occupancyRate}%</p>
          <p className="mt-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA] tabular-nums">
            {occupancy.occupiedBeds} / {occupancy.totalCapacity} beds · {occupancy.availableRooms} rooms open
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-5">
          <div className="flex items-center justify-between text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
            <span>Pending Join Requests</span>
            <UserCheck className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums">{pendingRequests.length}</p>
          <Link
            to={`${basePath}/residents`}
            className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#0D8A6D] dark:text-[#35D6B0] hover:underline"
          >
            Review queue <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-5">
          <div className="flex items-center justify-between text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
            <span>Open FixIt Tickets</span>
            <Wrench className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums">{openTickets.length}</p>
          <p className="mt-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA] tabular-nums">
            {maintStats.urgentOpen} urgent · {maintStats.resolved} resolved total
          </p>
        </div>
      </div>

      {/* Important Alerts + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            Operational Alerts
          </h2>
          <div className="mt-4 space-y-3">
            {pendingRequests.length > 0 && (
              <Link
                to={`${basePath}/residents`}
                className="block rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/20 p-4 hover:opacity-90 transition"
              >
                <p className="text-sm font-semibold">
                  {pendingRequests.length} student onboarding request(s) awaiting room assignment
                </p>
                <p className="mt-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                  Approve or reject requests in Resident Management.
                </p>
              </Link>
            )}

            {openTickets.length > 0 && (
              <Link
                to={`${basePath}/maintenance`}
                className="block rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F6F8] dark:bg-[#0B131F] p-4 hover:border-[#35D6B0]/60 transition"
              >
                <p className="text-sm font-semibold">
                  {openTickets.length} active maintenance ticket(s)
                </p>
                <p className="mt-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                  {maintStats.submitted} awaiting initial review · {maintStats.inProgress} in progress.
                </p>
              </Link>
            )}

            <Link
              to={`${basePath}/deliveries`}
              className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F6F8] dark:bg-[#0B131F] p-4 hover:border-[#35D6B0]/60 transition"
            >
              <div className="flex items-center gap-3">
                <Package className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0]" />
                <div>
                  <p className="text-sm font-semibold">Front Desk Parcels</p>
                  <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA] tabular-nums">
                    {awaitingParcels.length} parcel(s) awaiting student pickup
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#8B9AAA]" />
            </Link>
          </div>
        </section>

        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-lg font-bold">Recent Residence Activity</h2>
            <Link
              to={`${basePath}/reports`}
              className="text-xs font-semibold text-[#0D8A6D] dark:text-[#35D6B0] hover:underline"
            >
              View Reports
            </Link>
          </div>

          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {auditLogs.length === 0 ? (
              <p className="py-8 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
                Operational audit logs will appear here as staff review requests and log parcels.
              </p>
            ) : (
              auditLogs.slice(0, 6).map((log) => (
                <div key={log.id} className="py-3 flex items-start justify-between gap-4 text-sm">
                  <div>
                    <p className="font-medium">{log.summary}</p>
                    <p className="mt-0.5 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                      {log.actorName} · {log.action}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-[#8B9AAA] whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleDateString('en-KE', {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
