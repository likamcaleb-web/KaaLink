import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { AlertCircle, Check, History, Lock, Search, ShieldOff, UserCheck, X } from 'lucide-react';
import { usePortalData } from '../../context/PortalDataContext';
import { canApproveMembershipsAndCodes } from '../../lib/kaalinkLogic';

type FilterStatus = 'All' | 'pending' | 'approved' | 'rejected' | 'suspended';

export const ManagementResidents: React.FC = () => {
  const outletCtx = useOutletContext<{ globalSearch?: string } | null>();
  const {
    mode,
    memberships,
    rooms,
    activeResidenceRole,
    activeResidenceOperational,
    reviewMembership,
  } = usePortalData();

  const [statusFilter, setStatusFilter] = useState<FilterStatus>('All');
  const [search, setSearch] = useState('');
  const [roomAssignments, setRoomAssignments] = useState<Record<string, string>>({});
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canManageApprovals =
    mode === 'demo' ||
    (canApproveMembershipsAndCodes(activeResidenceRole) && activeResidenceOperational);

  const effectiveQuery = (search || outletCtx?.globalSearch || '').trim().toLowerCase();

  const filtered = memberships.filter((m) => {
    const matchesStatus = statusFilter === 'All' || m.status === statusFilter;
    const matchesQuery =
      !effectiveQuery ||
      m.studentName.toLowerCase().includes(effectiveQuery) ||
      (m.roomNumber || '').toLowerCase().includes(effectiveQuery) ||
      (m.studentUniversity || '').toLowerCase().includes(effectiveQuery);
    return matchesStatus && matchesQuery;
  });

  const handleAction = async (
    membershipId: string,
    status: 'approved' | 'rejected' | 'suspended',
    defaultRoom?: string
  ) => {
    if (!canManageApprovals) return;
    setBusyId(membershipId);
    setErrorMsg(null);
    try {
      const assignedRoom = (roomAssignments[membershipId] ?? defaultRoom ?? '').trim();
      const matchedRoom = rooms.find((r) => r.roomNumber === assignedRoom);
      await reviewMembership({
        membershipId,
        status,
        roomId: matchedRoom?.id,
        roomNumber: assignedRoom || undefined,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update resident membership.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Resident Management</h1>
        <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
          Approve joining requests, assign rooms, inspect membership history, and manage active memberships.
        </p>
      </div>

      {!canManageApprovals && (
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-4 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
          <Lock className="h-4 w-4 text-amber-500 shrink-0" />
          <span>
            {!activeResidenceOperational
              ? 'This residence is suspended by Platform Administration. Resident approvals and room updates are locked.'
              : 'Caretaker accounts have read-only access to the resident directory. Only Residence Owners or Residence Administrators can approve, reject, or suspend residents.'}
          </span>
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-sm text-rose-700 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-200/70 dark:bg-[#101B2B] p-1">
          {(['All', 'pending', 'approved', 'suspended', 'rejected'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition whitespace-nowrap shrink-0 ${
                statusFilter === tab
                  ? 'bg-white dark:bg-[#162336] text-[#101B2B] dark:text-[#F4F6F8] shadow-xs'
                  : 'text-[#5B6B7D] dark:text-[#8B9AAA]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101B2B] px-3.5 py-2 sm:w-64">
          <Search className="h-4 w-4 text-[#8B9AAA]" />
          <input
            type="search"
            aria-label="Search residents"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name, room, or faculty…"
            className="w-full bg-transparent text-xs outline-none"
          />
        </div>
      </div>

      {/* Data Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-[#5B6B7D] dark:text-[#8B9AAA]">
                <th className="py-3.5 px-4">Resident</th>
                <th className="py-3.5 px-4">Academic / Invite</th>
                <th className="py-3.5 px-4">Room Assignment</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
                    No resident records match this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((m) => {
                  const showHistory = expandedHistoryId === m.id;
                  const historyRows =
                    m.history && m.history.length > 0
                      ? m.history
                      : [
                          {
                            status: m.status,
                            actorUid: m.reviewedBy || m.uid,
                            actorName: m.reviewedBy ? 'Residence Management' : m.studentName,
                            roomNumber: m.roomNumber,
                            note: m.note,
                            createdAt: m.updatedAt || m.createdAt,
                          },
                        ];

                  return (
                    <React.Fragment key={m.id}>
                      <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                        <td className="py-3.5 px-4">
                          <p className="font-semibold">{m.studentName}</p>
                          {m.note && (
                            <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA] max-w-xs truncate">
                              {m.note}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                          <p>{m.studentUniversity || 'Independent Student'}</p>
                          {m.inviteCode && <p className="font-mono mt-0.5">{m.inviteCode}</p>}
                        </td>
                        <td className="py-3.5 px-4">
                          <input
                            type="text"
                            aria-label={`Assign room for ${m.studentName}`}
                            disabled={!canManageApprovals}
                            value={roomAssignments[m.id] ?? m.roomNumber ?? ''}
                            onChange={(e) =>
                              setRoomAssignments((prev) => ({ ...prev, [m.id]: e.target.value }))
                            }
                            placeholder="e.g. A-102"
                            list="kaalink-room-list"
                            className="w-28 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-2.5 py-1.5 font-mono text-xs disabled:opacity-60"
                          />
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`text-xs font-semibold capitalize ${
                              m.status === 'approved'
                                ? 'text-[#0D8A6D] dark:text-[#35D6B0]'
                                : m.status === 'pending'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {m.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setExpandedHistoryId(showHistory ? null : m.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                            >
                              <History className="h-3.5 w-3.5" />
                              History
                            </button>
                            {canManageApprovals && m.status !== 'approved' && (
                              <button
                                type="button"
                                disabled={busyId === m.id}
                                onClick={() => void handleAction(m.id, 'approved', m.roomNumber)}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#35D6B0] px-2.5 py-1.5 text-xs font-semibold text-[#101B2B] hover:opacity-90 whitespace-nowrap"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Approve
                              </button>
                            )}
                            {canManageApprovals && m.status === 'approved' && (
                              <button
                                type="button"
                                disabled={busyId === m.id}
                                onClick={() => void handleAction(m.id, 'approved', m.roomNumber)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                              >
                                <UserCheck className="h-3.5 w-3.5" />
                                Save Room
                              </button>
                            )}
                            {canManageApprovals && m.status === 'pending' && (
                              <button
                                type="button"
                                disabled={busyId === m.id}
                                onClick={() => void handleAction(m.id, 'rejected')}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-900/60 px-2.5 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 whitespace-nowrap"
                              >
                                <X className="h-3.5 w-3.5" />
                                Reject
                              </button>
                            )}
                            {canManageApprovals && m.status === 'approved' && (
                              <button
                                type="button"
                                disabled={busyId === m.id}
                                onClick={() => void handleAction(m.id, 'suspended')}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-900/60 px-2.5 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 whitespace-nowrap"
                              >
                                <ShieldOff className="h-3.5 w-3.5" />
                                Suspend
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                      {showHistory && (
                        <tr className="bg-[#F4F6F8]/70 dark:bg-[#0B131F]/70">
                          <td colSpan={5} className="px-6 py-4">
                            <p className="text-xs font-semibold text-[#5B6B7D] dark:text-[#8B9AAA] mb-2">
                              Membership Lifecycle History · {m.studentName}
                            </p>
                            <div className="space-y-1.5">
                              {historyRows.map((entry, idx) => (
                                <div
                                  key={`${m.id}_hist_${idx}`}
                                  className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-slate-200/70 dark:border-slate-800/70 pb-1.5 last:border-none last:pb-0"
                                >
                                  <div>
                                    <span className="font-semibold capitalize">{entry.status}</span>
                                    {entry.roomNumber && (
                                      <span className="font-mono text-[#5B6B7D] dark:text-[#8B9AAA]">
                                        {' '}
                                        · Room {entry.roomNumber}
                                      </span>
                                    )}
                                    <span className="text-[#5B6B7D] dark:text-[#8B9AAA]">
                                      {' '}
                                      · by {entry.actorName}
                                    </span>
                                    {entry.note && (
                                      <span className="text-[#8B9AAA]"> — {entry.note}</span>
                                    )}
                                  </div>
                                  <span className="font-mono text-[11px] text-[#8B9AAA] tabular-nums">
                                    {new Date(entry.createdAt).toLocaleString('en-KE')}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <datalist id="kaalink-room-list">
          {rooms.map((r) => (
            <option key={r.id} value={r.roomNumber} />
          ))}
        </datalist>
      </div>
    </div>
  );
};
