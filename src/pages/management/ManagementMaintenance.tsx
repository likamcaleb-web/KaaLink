import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Camera, Lock, Search, Wrench } from 'lucide-react';
import { usePortalData } from '../../context/PortalDataContext';
import { isSafeHttpUrl } from '../../lib/kaalinkLogic';
import type { MaintenanceStatus } from '../../types/kaalink';

const STATUSES: MaintenanceStatus[] = [
  'Submitted',
  'Under Review',
  'In Progress',
  'Resolved',
  'Withdrawn',
];

export const ManagementMaintenance: React.FC = () => {
  const outletCtx = useOutletContext<{ globalSearch?: string } | null>();
  const { maintenanceRequests, maintenanceUpdates, staff, updateMaintenanceTicket } = usePortalData();

  const [statusFilter, setStatusFilter] = useState<'All' | MaintenanceStatus>('All');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(maintenanceRequests[0]?.id || null);

  const [nextStatus, setNextStatus] = useState<MaintenanceStatus>('Under Review');
  const [assignee, setAssignee] = useState('');
  const [publicResponse, setPublicResponse] = useState('');
  const [internalNote, setInternalNote] = useState('');
  const [busy, setBusy] = useState(false);

  const queryText = (search || outletCtx?.globalSearch || '').trim().toLowerCase();

  const filtered = maintenanceRequests.filter((r) => {
    const matchStatus = statusFilter === 'All' || r.status === statusFilter;
    const matchQuery =
      !queryText ||
      r.title.toLowerCase().includes(queryText) ||
      r.studentName.toLowerCase().includes(queryText) ||
      r.roomNumber.toLowerCase().includes(queryText);
    return matchStatus && matchQuery;
  });

  const selectedTicket =
    maintenanceRequests.find((r) => r.id === selectedId) || filtered[0] || null;
  const ticketTimeline = selectedTicket
    ? maintenanceUpdates.filter((u) => u.requestId === selectedTicket.id)
    : [];

  useEffect(() => {
    if (selectedTicket) {
      setNextStatus(selectedTicket.status === 'Withdrawn' ? 'Under Review' : selectedTicket.status);
      setAssignee(selectedTicket.assignedStaffName || '');
      setPublicResponse(selectedTicket.publicResponse || '');
      setInternalNote('');
    }
  }, [selectedTicket?.id]);

  const handleSelectTicket = (id: string) => {
    setSelectedId(id);
    const t = maintenanceRequests.find((r) => r.id === id);
    if (t) {
      setNextStatus(t.status === 'Withdrawn' ? 'Under Review' : t.status);
      setAssignee(t.assignedStaffName || '');
      setPublicResponse(t.publicResponse || '');
      setInternalNote('');
    }
  };

  const handleSaveUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;
    setBusy(true);
    try {
      await updateMaintenanceTicket({
        requestId: selectedTicket.id,
        status: nextStatus,
        assignedStaffName: assignee,
        publicResponse,
        internalNote,
      });
      setInternalNote('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">FixIt Queue</h1>
        <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
          Assign technicians, update repair status, post resident responses, and log private staff notes.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-200/70 dark:bg-[#101B2B] p-1">
          {(['All', ...STATUSES] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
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
            aria-label="Search maintenance tickets"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ticket, room, or resident…"
            className="w-full bg-transparent text-xs outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Ticket Queue */}
        <div className="lg:col-span-6 space-y-3">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-10 text-center">
              <Wrench className="h-8 w-8 mx-auto text-[#8B9AAA]" />
              <p className="mt-3 text-sm font-semibold">No maintenance tickets in this view</p>
            </div>
          ) : (
            filtered.map((ticket) => {
              const active = selectedTicket?.id === ticket.id;
              return (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={() => handleSelectTicket(ticket.id)}
                  className={`w-full text-left rounded-2xl border p-4 transition ${
                    active
                      ? 'border-[#35D6B0] bg-white dark:bg-[#101B2B]'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                    <span>
                      Room <strong className="font-mono text-[#101B2B] dark:text-[#F4F6F8]">{ticket.roomNumber}</strong> · {ticket.studentName}
                    </span>
                    <span className="font-semibold text-[#0D8A6D] dark:text-[#35D6B0]">{ticket.status}</span>
                  </div>
                  <p className="mt-1.5 font-display text-sm font-bold">{ticket.title}</p>
                  <p className="mt-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                    {ticket.category} · Priority {ticket.priority}
                  </p>
                </button>
              );
            })
          )}
        </div>

        {/* Ticket Inspector */}
        <div className="lg:col-span-6">
          {selectedTicket ? (
            <form
              onSubmit={handleSaveUpdate}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4"
            >
              <div>
                <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                  Room {selectedTicket.roomNumber} · {selectedTicket.studentName} · {selectedTicket.category}
                </p>
                <h2 className="mt-1 font-display text-lg font-bold">{selectedTicket.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-[#5B6B7D] dark:text-[#8B9AAA]">
                  {selectedTicket.description}
                </p>
                {selectedTicket.photoUrls && selectedTicket.photoUrls.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {selectedTicket.photoUrls.map((url, idx) =>
                      isSafeHttpUrl(url) ? (
                        <a
                          key={idx}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block h-16 w-16 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 hover:opacity-90"
                        >
                          <img
                            src={url}
                            alt={`Attachment ${idx + 1} for ${selectedTicket.title}`}
                            className="h-full w-full object-cover"
                          />
                        </a>
                      ) : (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-2.5 py-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]"
                        >
                          <Camera className="h-3 w-3" />
                          {url}
                        </span>
                      )
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <label htmlFor="m-status" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                    Update Status
                  </label>
                  <select
                    id="m-status"
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as MaintenanceStatus)}
                    className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 text-sm"
                  >
                    {STATUSES.filter((s) => s !== 'Withdrawn').map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="m-assign" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                    Assign Staff / Technician
                  </label>
                  <input
                    id="m-assign"
                    type="text"
                    list="kaalink-staff-list"
                    value={assignee}
                    onChange={(e) => setAssignee(e.target.value)}
                    placeholder="Select or enter technician"
                    className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 text-sm"
                  />
                  <datalist id="kaalink-staff-list">
                    {staff.map((s) => (
                      <option key={s.id} value={s.displayName} />
                    ))}
                    <option value="Samuel Otieno (Plumbing)" />
                    <option value="Tech Support Team" />
                  </datalist>
                </div>
              </div>

              <div>
                <label htmlFor="m-pub" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                  Response Visible to Student
                </label>
                <textarea
                  id="m-pub"
                  rows={2}
                  value={publicResponse}
                  onChange={(e) => setPublicResponse(e.target.value)}
                  placeholder="Share ETA or resolution notes with the resident..."
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="m-int" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA] flex items-center gap-1.5">
                  <Lock className="h-3 w-3" />
                  Internal Caretaker Note (hidden from students)
                </label>
                <textarea
                  id="m-int"
                  rows={2}
                  value={internalNote}
                  onChange={(e) => setInternalNote(e.target.value)}
                  placeholder="Parts cost, vendor note, or inspection memo..."
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] py-2.5 text-sm font-semibold text-white dark:text-[#101B2B] min-h-[44px]"
              >
                {busy ? 'Saving Update…' : 'Save Ticket Update'}
              </button>

              {ticketTimeline.length > 0 && (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <p className="text-xs font-semibold text-[#5B6B7D] dark:text-[#8B9AAA]">Resolution History</p>
                  {ticketTimeline.map((u) => (
                    <div
                      key={u.id}
                      className={`rounded-xl p-3 text-xs ${
                        u.isInternal
                          ? 'bg-amber-50 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-800/50'
                          : 'bg-[#F4F6F8] dark:bg-[#0B131F]'
                      }`}
                    >
                      <p className="font-semibold">
                        {u.authorName} {u.isInternal ? '· Internal Note' : '· Public Update'}
                      </p>
                      <p className="mt-1 text-[#5B6B7D] dark:text-[#8B9AAA]">{u.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </form>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-10 text-center text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
              Select a ticket from the queue to inspect and update.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
