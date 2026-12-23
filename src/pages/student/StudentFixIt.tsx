import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  Plus,
  Undo2,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePortalData } from '../../context/PortalDataContext';
import {
  canStudentConfirmResolution,
  canStudentWithdrawRequest,
  isSafeHttpUrl,
  validateAttachmentFiles,
} from '../../lib/kaalinkLogic';
import type {
  MaintenanceCategory,
  MaintenancePriority,
  MaintenanceStatus,
} from '../../types/kaalink';

const CATEGORIES: MaintenanceCategory[] = [
  'Plumbing',
  'Electrical',
  'Wi-Fi & Network',
  'Furniture & Locks',
  'Cleaning',
  'Other',
];

const PRIORITIES: MaintenancePriority[] = ['Low', 'Normal', 'High', 'Urgent'];

const STATUS_TABS: ('All' | MaintenanceStatus)[] = [
  'All',
  'Submitted',
  'Under Review',
  'In Progress',
  'Resolved',
];

export const StudentFixIt: React.FC = () => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const {
    mode,
    maintenanceRequests,
    maintenanceUpdates,
    submitMaintenanceRequest,
    withdrawMaintenanceRequest,
    confirmMaintenanceResolved,
    demoActor,
  } = usePortalData();

  const myUid = mode === 'demo' ? demoActor.uid : user?.uid || '';
  const myRequests = maintenanceRequests.filter((r) => r.uid === myUid);

  const [showForm, setShowForm] = useState(searchParams.get('fromCommunity') === '1');
  const [filter, setFilter] = useState<'All' | MaintenanceStatus>('All');
  const [category, setCategory] = useState<MaintenanceCategory>('Plumbing');
  const [priority, setPriority] = useState<MaintenancePriority>('Normal');
  const [title, setTitle] = useState(searchParams.get('title') || '');
  const [description, setDescription] = useState(searchParams.get('description') || '');
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (searchParams.get('fromCommunity') === '1') {
      setShowForm(true);
      const qTitle = searchParams.get('title');
      const qDesc = searchParams.get('description');
      if (qTitle) setTitle(qTitle);
      if (qDesc) setDescription(qDesc);
    }
  }, [searchParams]);

  const filtered = filter === 'All' ? myRequests : myRequests.filter((r) => r.status === filter);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    if (title.trim().length < 3 || description.trim().length < 5) {
      setError('Enter a clear issue title (3+ characters) and description (5+ characters).');
      return;
    }
    setBusy(true);
    try {
      await submitMaintenanceRequest({
        category,
        priority,
        title,
        description,
        files,
      });
      setTitle('');
      setDescription('');
      setFiles([]);
      setShowForm(false);
      setFeedback('Maintenance request submitted. Caretakers have been notified.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit request.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">FixIt Maintenance</h1>
          <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
            Submit room or facility issues, attach photos, and track progress from Submitted to Resolved.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowForm((s) => !s);
            setError(null);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-4 py-2.5 text-sm font-semibold text-white dark:text-[#101B2B] hover:opacity-90 min-h-[44px] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>{showForm ? 'Cancel' : 'New FixIt Request'}</span>
        </button>
      </div>

      {feedback && (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#35D6B0]/40 bg-[#35D6B0]/10 p-3.5 text-sm text-[#0D8A6D] dark:text-[#35D6B0]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-bold">Report a Room or Building Issue</h2>
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="fix-cat" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                Category
              </label>
              <select
                id="fix-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as MaintenanceCategory)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="fix-prio" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                Urgency
              </label>
              <select
                id="fix-prio"
                value={priority}
                onChange={(e) => setPriority(e.target.value as MaintenancePriority)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="fix-title" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Issue Summary
            </label>
            <input
              id="fix-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Bathroom sink tap leaking steadily"
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
            />
          </div>

          <div>
            <label htmlFor="fix-desc" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Detailed Description
            </label>
            <textarea
              id="fix-desc"
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what happened, exact location in room, and best time for technician access."
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
            />
          </div>

          <div>
            <label htmlFor="fix-photos" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Attach Photos (optional, up to 3 — stored in Firebase Storage)
            </label>
            <label
              htmlFor="fix-photos"
              className="mt-1.5 flex items-center gap-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-4 py-3 text-xs text-[#5B6B7D] dark:text-[#8B9AAA] cursor-pointer hover:border-[#35D6B0]"
            >
              <Camera className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0]" />
              <span>
                {files.length > 0
                  ? `${files.length} photo(s) selected: ${files.map((f) => f.name).join(', ')}`
                  : 'Tap to choose photos from camera or gallery'}
              </span>
              <input
                id="fix-photos"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                className="sr-only"
                onChange={(e) => {
                  const picked = Array.from(e.target.files || []);
                  const check = validateAttachmentFiles(picked);
                  if (!check.ok) {
                    setError(check.error);
                    setFiles([]);
                    e.target.value = '';
                    return;
                  }
                  setError(null);
                  setFiles(picked);
                }}
              />
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-medium min-h-[44px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-5 py-2.5 text-sm font-semibold text-white dark:text-[#101B2B] disabled:opacity-50 min-h-[44px]"
            >
              {busy ? 'Submitting…' : 'Submit FixIt Request'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-200/70 dark:bg-[#101B2B] p-1">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              filter === tab
                ? 'bg-white dark:bg-[#162336] text-[#101B2B] dark:text-[#F4F6F8] shadow-xs'
                : 'text-[#5B6B7D] dark:text-[#8B9AAA] hover:text-[#101B2B] dark:hover:text-[#F4F6F8]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Request List */}
      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-10 text-center">
            <Wrench className="h-8 w-8 mx-auto text-[#8B9AAA]" />
            <p className="mt-3 font-display text-base font-bold">No requests in this view</p>
            <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
              Use &ldquo;New FixIt Request&rdquo; whenever something in your room needs attention.
            </p>
          </div>
        ) : (
          filtered.map((req) => {
            const timeline = maintenanceUpdates.filter((u) => u.requestId === req.id && !u.isInternal);
            return (
              <article
                key={req.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                  <div className="flex items-center gap-2">
                    <span>{req.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>Priority: {req.priority}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">Room {req.roomNumber}</span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#0D8A6D] dark:text-[#35D6B0]">
                    <Clock className="h-3.5 w-3.5" />
                    {req.status}
                  </span>
                </div>

                <h3 className="mt-2 font-display text-lg font-bold">{req.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#5B6B7D] dark:text-[#8B9AAA]">
                  {req.description}
                </p>

                {req.photoUrls && req.photoUrls.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {req.photoUrls.map((url, idx) =>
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
                            alt={`Attachment ${idx + 1} for ${req.title}`}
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

                {req.assignedStaffName && (
                  <p className="mt-3 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                    Assigned technician: <strong className="text-[#101B2B] dark:text-[#F4F6F8]">{req.assignedStaffName}</strong>
                  </p>
                )}

                {req.publicResponse && (
                  <div className="mt-3 rounded-xl bg-[#F4F6F8] dark:bg-[#0B131F] p-3.5 text-xs leading-relaxed">
                    <span className="font-semibold text-[#0D8A6D] dark:text-[#35D6B0]">Staff Response: </span>
                    <span>{req.publicResponse}</span>
                  </div>
                )}

                {timeline.length > 0 && (
                  <div className="mt-3 space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-3">
                    {timeline.map((u) => (
                      <p key={u.id} className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                        <strong className="text-[#101B2B] dark:text-[#F4F6F8]">{u.authorName}:</strong> {u.message}
                      </p>
                    ))}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  {canStudentWithdrawRequest(req.status) && (
                    <button
                      type="button"
                      onClick={() => void withdrawMaintenanceRequest(req.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA] hover:text-rose-600 dark:hover:text-rose-400 transition min-h-[40px]"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      Withdraw Request
                    </button>
                  )}
                  {canStudentConfirmResolution(req.status, req.studentConfirmed) && (
                    <button
                      type="button"
                      onClick={() => void confirmMaintenanceResolved(req.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#35D6B0] px-4 py-2 text-xs font-semibold text-[#101B2B] hover:opacity-90 min-h-[40px]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Confirm Issue Resolved
                    </button>
                  )}
                  {req.studentConfirmed && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0D8A6D] dark:text-[#35D6B0]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Resolution confirmed by you
                    </span>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
};
