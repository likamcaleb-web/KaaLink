import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, Flag, Megaphone, Pencil, Pin, Plus, ShieldAlert, Trash2, X } from 'lucide-react';
import { usePortalData } from '../../context/PortalDataContext';
import { canModerateCommunity } from '../../lib/kaalinkLogic';
import type { AnnouncementCategory, AnnouncementRecord } from '../../types/kaalink';

const CATEGORIES: AnnouncementCategory[] = ['General', 'Utilities', 'Security', 'Events', 'Urgent'];

export const ManagementAnnouncements: React.FC = () => {
  const {
    mode,
    activeResidenceRole,
    activeStaffRecord,
    announcements,
    communityPosts,
    createAnnouncement,
    updateAnnouncement,
    toggleAnnouncementPin,
    deleteAnnouncement,
    moderatePost,
    deleteCommunityPost,
  } = usePortalData();

  const canModerate =
    mode === 'demo' || canModerateCommunity(activeResidenceRole, activeStaffRecord?.role);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<AnnouncementCategory>('General');
  const [pinned, setPinned] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sortedPosts = useMemo(
    () =>
      [...communityPosts].sort(
        (a, b) =>
          b.reportedCount - a.reportedCount ||
          Number(b.hiddenByMod) - Number(a.hiddenByMod) ||
          b.createdAt.localeCompare(a.createdAt)
      ),
    [communityPosts]
  );

  const startEdit = (ann: AnnouncementRecord) => {
    setEditingId(ann.id);
    setTitle(ann.title);
    setBody(ann.body);
    setCategory(ann.category);
    setPinned(ann.pinned);
    setErrorMsg(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setTitle('');
    setBody('');
    setCategory('General');
    setPinned(false);
    setErrorMsg(null);
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3 || body.trim().length < 5) {
      setErrorMsg('Please enter a headline (3+ characters) and announcement body (5+ characters).');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      if (editingId) {
        await updateAnnouncement(editingId, { title, body, category, pinned });
      } else {
        await createAnnouncement({ title, body, category, pinned });
      }
      cancelEdit();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save announcement.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
          {canModerate ? 'Announcements & Moderation' : 'Official Announcements'}
        </h1>
        <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
          {canModerate
            ? 'Publish verified notices to approved residents, edit or pin updates, and moderate student discussions.'
            : 'Publish verified notices to approved residents, and edit or pin operational updates.'}
        </p>
      </div>

      <form
        onSubmit={handlePublish}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            {editingId ? (
              <Pencil className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0]" />
            ) : (
              <Plus className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0]" />
            )}
            <span>{editingId ? 'Edit Official Notice' : 'Create Official Notice'}</span>
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={cancelEdit}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" />
              Cancel Edit
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="ann-title" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Headline
            </label>
            <input
              id="ann-title"
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Scheduled Water Maintenance — Saturday Morning"
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="ann-cat" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Category
            </label>
            <select
              id="ann-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as AnnouncementCategory)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="ann-body" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
            Announcement Details
          </label>
          <textarea
            id="ann-body"
            rows={3}
            required
            minLength={5}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write clear operational details for residents..."
            className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
              className="h-4 w-4 accent-[#35D6B0]"
            />
            <span>Pin to top of Student Home</span>
          </label>
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-5 py-2.5 text-sm font-semibold text-white dark:text-[#101B2B] min-h-[42px]"
          >
            {busy ? 'Saving…' : editingId ? 'Save Changes' : 'Publish Announcement'}
          </button>
        </div>
      </form>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">Published Notices ({announcements.length})</h2>
        {announcements.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-10 text-center">
            <Megaphone className="h-8 w-8 mx-auto text-[#8B9AAA]" />
            <p className="mt-3 font-display text-base font-bold">No announcements yet</p>
          </div>
        ) : (
          announcements.map((ann) => (
            <article
              key={ann.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                  {ann.pinned && (
                    <span className="font-semibold text-[#0D8A6D] dark:text-[#35D6B0]">Pinned</span>
                  )}
                  {ann.pinned && <span aria-hidden="true">·</span>}
                  <span>{ann.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{ann.authorName}</span>
                </div>
                <h3 className="mt-1 font-display text-base font-bold">{ann.title}</h3>
                <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">{ann.body}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => startEdit(ann)}
                  aria-label={`Edit ${ann.title}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => void toggleAnnouncementPin(ann.id, !ann.pinned)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Pin className="h-3.5 w-3.5" />
                  <span>{ann.pinned ? 'Unpin' : 'Pin'}</span>
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${ann.title}`}
                  onClick={() => void deleteAnnouncement(ann.id)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </article>
          ))
        )}
      </section>

      {/* Community Moderation Queue (Residence Owner & Admin only) */}
      {canModerate && (
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-amber-500" />
            <span>Community Moderation ({sortedPosts.length})</span>
          </h2>
          <span className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA] tabular-nums">
            {sortedPosts.filter((p) => p.reportedCount > 0).length} reported
          </span>
        </div>

        {sortedPosts.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-8 text-center text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
            No student community posts to review.
          </div>
        ) : (
          <div className="space-y-3">
            {sortedPosts.map((post) => (
              <article
                key={post.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                    <span className="font-semibold text-[#101B2B] dark:text-white">{post.authorName}</span>
                    {post.authorRoom && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">Room {post.authorRoom}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{post.category}</span>
                    {post.reportedCount > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400">
                          <Flag className="h-3 w-3" />
                          {post.reportedCount} reports
                        </span>
                      </>
                    )}
                    {post.hiddenByMod && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-amber-600 dark:text-amber-400">Hidden from feed</span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-1 font-display text-base font-bold">{post.title}</h3>
                  <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">{post.body}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void moderatePost({ postId: post.id, pinned: !post.pinned })}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Pin className="h-3.5 w-3.5" />
                    <span>{post.pinned ? 'Unpin' : 'Pin'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void moderatePost({ postId: post.id, hiddenByMod: !post.hiddenByMod })}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {post.hiddenByMod ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    <span>{post.hiddenByMod ? 'Restore' : 'Hide'}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove post ${post.title}`}
                    onClick={() => void deleteCommunityPost(post.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      )}
    </div>
  );
};

