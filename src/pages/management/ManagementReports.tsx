import React from 'react';
import { Download } from 'lucide-react';
import { usePortalData } from '../../context/PortalDataContext';
import { computeMaintenanceStats, computeOccupancyStats, formatKes } from '../../lib/kaalinkLogic';

export const ManagementReports: React.FC = () => {
  const { activeResidence, rooms, memberships, maintenanceRequests, deliveries, auditLogs } =
    usePortalData();

  const occ = computeOccupancyStats(rooms);
  const maint = computeMaintenanceStats(maintenanceRequests);
  const approvedCount = memberships.filter((m) => m.status === 'approved').length;
  const pendingCount = memberships.filter((m) => m.status === 'pending').length;
  const awaitingParcels = deliveries.filter((d) => d.status === 'Awaiting Collection').length;
  const collectedParcels = deliveries.filter((d) => d.status === 'Collected').length;

  const estimatedMonthlyRent = rooms
    .filter((r) => r.occupiedCount > 0 && r.monthlyRentKes)
    .reduce((sum, r) => sum + (r.monthlyRentKes || 0) * r.occupiedCount, 0);

  const handleDownloadCsv = () => {
    const rows = [
      ['Metric', 'Value'],
      ['Residence', activeResidence?.name || 'Residence'],
      ['Approved Residents', String(approvedCount)],
      ['Pending Requests', String(pendingCount)],
      ['Occupancy Rate', `${occ.occupancyRate}%`],
      ['Occupied Beds', `${occ.occupiedBeds}/${occ.totalCapacity}`],
      ['FixIt Total', String(maint.total)],
      ['FixIt Open', String(maint.submitted + maint.underReview + maint.inProgress)],
      ['FixIt Resolved', String(maint.resolved)],
      ['Parcels Awaiting', String(awaitingParcels)],
      ['Parcels Collected', String(collectedParcels)],
    ];
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kaalink-report-${activeResidence?.id || 'residence'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Operational Reports</h1>
          <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
            Resident occupancy, FixIt resolution breakdown, parcel records, and audit history.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadCsv}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-4 py-2.5 text-xs font-semibold text-white dark:text-[#101B2B] min-h-[42px] whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" />
          Download CSV
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-3">
          <h2 className="font-display text-base font-bold">Resident &amp; Occupancy Stats</h2>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-[#5B6B7D] dark:text-[#8B9AAA]">Occupancy Rate</dt>
              <dd className="font-mono font-semibold tabular-nums">{occ.occupancyRate}%</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#5B6B7D] dark:text-[#8B9AAA]">Approved Residents</dt>
              <dd className="font-mono font-semibold tabular-nums">{approvedCount}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#5B6B7D] dark:text-[#8B9AAA]">Pending Applications</dt>
              <dd className="font-mono font-semibold tabular-nums">{pendingCount}</dd>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
              <dt className="text-[#5B6B7D] dark:text-[#8B9AAA]">Est. Monthly Billing</dt>
              <dd className="font-mono font-semibold tabular-nums">{formatKes(estimatedMonthlyRent)}</dd>
            </div>
          </dl>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-3">
          <h2 className="font-display text-base font-bold">Maintenance Statistics</h2>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-[#5B6B7D] dark:text-[#8B9AAA]">Submitted</dt>
              <dd className="font-mono font-semibold tabular-nums">{maint.submitted}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#5B6B7D] dark:text-[#8B9AAA]">Under Review</dt>
              <dd className="font-mono font-semibold tabular-nums">{maint.underReview}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#5B6B7D] dark:text-[#8B9AAA]">In Progress</dt>
              <dd className="font-mono font-semibold tabular-nums">{maint.inProgress}</dd>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
              <dt className="text-[#5B6B7D] dark:text-[#8B9AAA]">Resolved</dt>
              <dd className="font-mono font-semibold text-[#0D8A6D] dark:text-[#35D6B0] tabular-nums">
                {maint.resolved}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-3">
          <h2 className="font-display text-base font-bold">Delivery Turnaround</h2>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-[#5B6B7D] dark:text-[#8B9AAA]">Total Parcels Logged</dt>
              <dd className="font-mono font-semibold tabular-nums">{deliveries.length}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#5B6B7D] dark:text-[#8B9AAA]">Awaiting Collection</dt>
              <dd className="font-mono font-semibold tabular-nums">{awaitingParcels}</dd>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
              <dt className="text-[#5B6B7D] dark:text-[#8B9AAA]">Collected</dt>
              <dd className="font-mono font-semibold text-[#0D8A6D] dark:text-[#35D6B0] tabular-nums">
                {collectedParcels}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Audit Log */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-base font-bold">Residence Activity &amp; Audit Trail</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-[#5B6B7D] dark:text-[#8B9AAA]">
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Summary</th>
                <th className="py-3 px-4 text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-[#5B6B7D] dark:text-[#8B9AAA]">
                    No audit records logged yet.
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-3 px-4 font-semibold">{log.actorName}</td>
                    <td className="py-3 px-4 font-mono">{log.action}</td>
                    <td className="py-3 px-4 text-[#5B6B7D] dark:text-[#8B9AAA]">{log.summary}</td>
                    <td className="py-3 px-4 text-right font-mono text-[#8B9AAA] tabular-nums">
                      {new Date(log.createdAt).toLocaleDateString('en-KE')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
