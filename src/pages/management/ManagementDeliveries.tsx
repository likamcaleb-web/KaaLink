import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Package, Plus } from 'lucide-react';
import { usePortalData } from '../../context/PortalDataContext';

export const ManagementDeliveries: React.FC = () => {
  const outletCtx = useOutletContext<{ globalSearch?: string } | null>();
  const { memberships, deliveries, logDelivery, markDeliveryCollectedByStaff } = usePortalData();
  const approvedResidents = memberships.filter((m) => m.status === 'approved');

  const [residentUid, setResidentUid] = useState(approvedResidents[0]?.uid || '');
  const [courier, setCourier] = useState('');
  const [trackingRef, setTrackingRef] = useState('');
  const [description, setDescription] = useState('');
  const [filter, setFilter] = useState<'All' | 'Awaiting Collection' | 'Collected'>('All');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedResident =
    approvedResidents.find((r) => r.uid === residentUid) || approvedResidents[0] || null;

  const queryText = (outletCtx?.globalSearch || '').trim().toLowerCase();
  const filtered = deliveries.filter((d) => {
    const matchesStatus = filter === 'All' || d.status === filter;
    const matchesSearch =
      !queryText ||
      d.residentName.toLowerCase().includes(queryText) ||
      d.roomNumber.toLowerCase().includes(queryText) ||
      d.courier.toLowerCase().includes(queryText) ||
      (d.trackingRef || '').toLowerCase().includes(queryText) ||
      d.description.toLowerCase().includes(queryText);
    return matchesStatus && matchesSearch;
  });

  const handleLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResident || !courier.trim() || !description.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await logDelivery({
        residentUid: selectedResident.uid,
        residentName: selectedResident.studentName,
        roomNumber: selectedResident.roomNumber || 'Front Desk',
        courier,
        trackingRef,
        description,
      });
      setCourier('');
      setTrackingRef('');
      setDescription('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to log parcel.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Deliveries &amp; Parcels</h1>
        <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
          Log incoming parcels at the front desk, notify residents automatically, and confirm collection.
        </p>
      </div>

      {errorMsg && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-sm text-rose-700 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form
        onSubmit={handleLog}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4"
      >
        <h2 className="font-display text-lg font-bold flex items-center gap-2">
          <Plus className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0]" />
          Record Incoming Parcel
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="del-res" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Recipient Resident
            </label>
            <select
              id="del-res"
              value={selectedResident?.uid || ''}
              onChange={(e) => setResidentUid(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm"
            >
              {approvedResidents.length === 0 && <option value="">No approved residents</option>}
              {approvedResidents.map((r) => (
                <option key={r.uid} value={r.uid}>
                  {r.studentName} (Room {r.roomNumber || 'TBD'})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="del-courier" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Courier / Sender
            </label>
            <input
              id="del-courier"
              type="text"
              required
              value={courier}
              onChange={(e) => setCourier(e.target.value)}
              placeholder="e.g. G4S, Fargo, Jumia"
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="del-ref" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Tracking Reference (optional)
            </label>
            <input
              id="del-ref"
              type="text"
              value={trackingRef}
              onChange={(e) => setTrackingRef(e.target.value)}
              placeholder="KE-JM-9012"
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 font-mono text-sm"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            aria-label="Parcel description"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief description (e.g. Medium cardboard box, envelope)"
            className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={busy || !selectedResident}
            className="rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-5 py-2.5 text-sm font-semibold text-white dark:text-[#101B2B] disabled:opacity-50 min-h-[44px] whitespace-nowrap"
          >
            {busy ? 'Logging…' : 'Log Parcel & Notify Student'}
          </button>
        </div>
      </form>

      <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 dark:bg-[#101B2B] p-1 w-fit">
        {(['All', 'Awaiting Collection', 'Collected'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
              filter === tab
                ? 'bg-white dark:bg-[#162336] text-[#101B2B] dark:text-[#F4F6F8] shadow-xs'
                : 'text-[#5B6B7D] dark:text-[#8B9AAA]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-[#5B6B7D] dark:text-[#8B9AAA]">
                <th className="py-3.5 px-4">Resident &amp; Room</th>
                <th className="py-3.5 px-4">Courier &amp; Parcel</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
                    <Package className="h-7 w-7 mx-auto text-[#8B9AAA] mb-2" />
                    No deliveries recorded yet.
                  </td>
                </tr>
              ) : (
                filtered.map((d) => (
                  <tr key={d.id}>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold">{d.residentName}</p>
                      <p className="font-mono text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">Room {d.roomNumber}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium">{d.courier}</p>
                      <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                        {d.description} {d.trackingRef ? `· ${d.trackingRef}` : ''}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`text-xs font-semibold ${
                          d.status === 'Awaiting Collection'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-[#0D8A6D] dark:text-[#35D6B0]'
                        }`}
                      >
                        {d.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {d.status === 'Awaiting Collection' ? (
                        <button
                          type="button"
                          onClick={() => void markDeliveryCollectedByStaff(d.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#35D6B0] px-3 py-1.5 text-xs font-semibold text-[#101B2B] whitespace-nowrap"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Confirm Handover
                        </button>
                      ) : (
                        <span className="text-xs text-[#8B9AAA]">Completed</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
