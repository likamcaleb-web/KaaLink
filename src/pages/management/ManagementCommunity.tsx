import React, { useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Flag,
  HelpCircle,
  MessageSquare,
  Pin,
  Send,
  ShieldAlert,
  Trash2,
  UserX,
  Wrench,
} from 'lucide-react';
import { usePortalData } from '../../context/PortalDataContext';
import type { CommunityAuthorRecord, CommunityCategory, CommunityPostRecord } from '../../types/kaalink';

const CATEGORIES: CommunityCategory[] = [
  'Discussion',
  'Study Group',
  'Marketplace',
  'Lost & Found',
  'Question',
];

export const ManagementCommunity: React.FC = () => {
  const {
    activeResidence,
    communityPosts,
    comments,
    communityAuthorRecords,
    communityModerationStates,
    createCommunityPost,
    addComment,
    moderatePost,
    moderateComment,
    deleteCommunityPost,
    deleteComment,
    revealAnonymousAuthor,
    warnOrMuteResident,
    directPostToFixIt,
  } = usePortalData();

  const [viewFilter, setViewFilter] = useState<'all' | 'reported' | 'hidden'>('all');
  const [showComposer, setShowComposer] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<CommunityCategory>('Discussion');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const [revealedMap, setRevealedMap] = useState<Record<string, CommunityAuthorRecord>>({});
  const [inspectTarget, setInspectTarget] = useState<{
    targetId: string;
    targetType: 'post' | 'comment';
  } | null>(null);
  const [inspectReason, setInspectReason] = useState('Moderation & resident safety review');

  const [fixItModalPost, setFixItModalPost] = useState<CommunityPostRecord | null>(null);
  const [fixItNote, setFixItNote] = useState(
    'Please submit room or building repair requests in FixIt so our technicians can assign and track them.'
  );

  const [modResident, setModResident] = useState<{ uid: string; name: string } | null>(null);
  const [warningNote, setWarningNote] = useState('Please follow residence community guidelines.');
  const [muteDuration, setMuteDuration] = useState<'warn' | '24h' | '72h' | 'permanent'>('warn');

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filteredPosts = communityPosts.filter((p) => {
    const postComments = comments.filter((c) => c.postId === p.id);
    const hasReportedComment = postComments.some((c) => (c.reportedCount || 0) > 0);
    if (viewFilter === 'reported') return p.reportedCount > 0 || hasReportedComment;
    if (viewFilter === 'hidden') return p.hiddenByMod;
    return true;
  });

  const reportedCountTotal = communityPosts.filter(
    (p) => p.reportedCount > 0 || comments.some((c) => c.postId === p.id && (c.reportedCount || 0) > 0)
  ).length;

  const handlePublishManagementPost = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setBusy(true);
    try {
      await createCommunityPost({
        title,
        body,
        category,
        asManagement: true,
      });
      setTitle('');
      setBody('');
      setShowComposer(false);
      setFeedback('Published post as Residence Management.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish management post.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReveal = async () => {
    if (!inspectTarget) return;
    setError(null);
    setBusy(true);
    try {
      const record = await revealAnonymousAuthor({
        targetId: inspectTarget.targetId,
        targetType: inspectTarget.targetType,
        reason: inspectReason,
      });
      if (record) {
        setRevealedMap((prev) => ({ ...prev, [inspectTarget.targetId]: record }));
        setFeedback(
          `Anonymous identity revealed (${record.authorName}${record.authorRoom ? `, Room ${record.authorRoom}` : ''}) and recorded in audit logs.`
        );
      } else {
        setError('Protected author record not found or post was anonymised during account deletion.');
      }
      setInspectTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reveal anonymous identity.');
    } finally {
      setBusy(false);
    }
  };

  const handleApplyModeration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modResident) return;
    setError(null);
    setBusy(true);
    try {
      await warnOrMuteResident({
        targetUid: modResident.uid,
        targetName: modResident.name,
        warningNote,
        restrictedHours: muteDuration === '24h' ? 24 : muteDuration === '72h' ? 72 : undefined,
        isMutedPermanently: muteDuration === 'permanent',
      });
      setFeedback(`Updated moderation state for ${modResident.name}.`);
      setModResident(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to apply moderation state.');
    } finally {
      setBusy(false);
    }
  };

  const resolveRealUidForModeration = (authorUid: string, targetId: string): { uid: string; name: string } | null => {
    if (authorUid !== 'anonymous' && authorUid !== 'deleted') {
      const postMatch = communityPosts.find((p) => p.id === targetId);
      const commentMatch = comments.find((c) => c.id === targetId);
      return {
        uid: authorUid,
        name: postMatch?.authorName || commentMatch?.authorName || 'Resident',
      };
    }
    const mapped = revealedMap[targetId] || communityAuthorRecords.find((r) => r.targetId === targetId);
    if (mapped) {
      return { uid: mapped.authorUid, name: mapped.authorName };
    }
    return null;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Residence Community Moderation
          </h1>
          <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
            Participate as Residence Management, review reported posts or comments, and direct repair threads to FixIt for {activeResidence?.name || 'this residence'}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowComposer((s) => !s)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-4 py-2.5 text-sm font-semibold text-white dark:text-[#101B2B] min-h-[44px] whitespace-nowrap shrink-0"
        >
          <Building2 className="h-4 w-4" />
          <span>{showComposer ? 'Close Composer' : 'Post as Residence Management'}</span>
        </button>
      </div>

      {feedback && (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#35D6B0]/40 bg-[#35D6B0]/10 p-3.5 text-xs text-[#0D8A6D] dark:text-[#35D6B0]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showComposer && (
        <form
          onSubmit={handlePublishManagementPost}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4"
        >
          <h2 className="font-display text-base font-bold flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0]" />
            New Post as &ldquo;Residence Management&rdquo;
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Topic title"
              className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as CommunityCategory)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <textarea
            rows={3}
            required
            minLength={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Share a management prompt or community clarification..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowComposer(false)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-5 py-2 text-xs font-semibold text-white dark:text-[#101B2B]"
            >
              {busy ? 'Publishing…' : 'Publish as Residence Management'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 dark:bg-[#101B2B] p-1 w-fit">
        {[
          { key: 'all', label: `All Threads (${communityPosts.length})` },
          { key: 'reported', label: `Reported (${reportedCountTotal})` },
          { key: 'hidden', label: `Hidden (${communityPosts.filter((p) => p.hiddenByMod).length})` },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setViewFilter(tab.key as 'all' | 'reported' | 'hidden')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap ${
              viewFilter === tab.key
                ? 'bg-white dark:bg-[#162336] text-[#101B2B] dark:text-[#F4F6F8] shadow-xs'
                : 'text-[#5B6B7D] dark:text-[#8B9AAA]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Active Mutes & Warnings Summary */}
      {communityModerationStates.length > 0 && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-5">
          <h2 className="font-display text-sm font-bold flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-500" />
            Active Community Warnings &amp; Restrictions
          </h2>
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {communityModerationStates.map((st) => {
              const restricted =
                st.isMutedPermanently ||
                (st.restrictedUntil && new Date(st.restrictedUntil).getTime() > Date.now());
              return (
                <div key={st.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="font-semibold">{st.displayName || st.uid}</span>
                    <span className="ml-2 text-[#5B6B7D] dark:text-[#8B9AAA]">
                      {st.warningCount} warning(s)
                      {st.isMutedPermanently
                        ? ' · Permanently Muted'
                        : st.restrictedUntil
                        ? ` · Restricted until ${new Date(st.restrictedUntil).toLocaleString()}`
                        : ''}
                    </span>
                    {st.lastWarningNote && (
                      <p className="text-[11px] text-[#8B9AAA] mt-0.5">{st.lastWarningNote}</p>
                    )}
                  </div>
                  {restricted && (
                    <button
                      type="button"
                      onClick={() =>
                        void warnOrMuteResident({
                          targetUid: st.uid,
                          targetName: st.displayName || 'Resident',
                          clearRestriction: true,
                        })
                      }
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      Restore Access
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Threads */}
      <div className="space-y-4">
        {filteredPosts.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-10 text-center">
            <MessageSquare className="h-8 w-8 mx-auto text-[#8B9AAA]" />
            <p className="mt-3 font-display text-base font-bold">No threads in this filter</p>
          </div>
        ) : (
          filteredPosts.map((post) => {
            const postComments = comments.filter((c) => c.postId === post.id);
            const revealed = revealedMap[post.id];
            const modTarget = resolveRealUidForModeration(post.authorUid, post.id);

            return (
              <article
                key={post.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                      <span className="font-semibold text-[#101B2B] dark:text-[#F4F6F8]">
                        {post.category}
                      </span>
                      <span>·</span>
                      <span>
                        {post.authorType === 'management'
                          ? 'Residence Management'
                          : post.isAnonymous
                          ? 'Anonymous Member'
                          : `${post.authorName}${post.authorRoom ? ` (Room ${post.authorRoom})` : ''}`}
                      </span>
                      {post.reportedCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded bg-rose-100 dark:bg-rose-950/50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                          <Flag className="h-3 w-3" />
                          {post.reportedCount} report(s)
                        </span>
                      )}
                      {post.hiddenByMod && (
                        <span className="rounded bg-amber-100 dark:bg-amber-950/50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-200">
                          Hidden from Students
                        </span>
                      )}
                      {post.directedToFixIt && (
                        <span className="rounded bg-[#35D6B0]/15 px-2 py-0.5 text-[11px] font-semibold text-[#0D8A6D] dark:text-[#35D6B0]">
                          Directed to FixIt
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1.5 font-display text-lg font-bold">{post.title}</h2>
                    <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">{post.body}</p>
                    {revealed && (
                      <p className="mt-2 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-3 py-1.5 text-xs text-amber-900 dark:text-amber-200">
                        Revealed Author (Audit-Logged): <strong>{revealed.authorName}</strong>
                        {revealed.authorRoom ? ` · Room ${revealed.authorRoom}` : ''}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void moderatePost({ postId: post.id, pinned: !post.pinned })}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Pin className="h-3.5 w-3.5" />
                      {post.pinned ? 'Unpin' : 'Pin'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void moderatePost({ postId: post.id, hiddenByMod: !post.hiddenByMod })}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {post.hiddenByMod ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      {post.hiddenByMod ? 'Restore' : 'Hide'}
                    </button>
                    {!post.directedToFixIt && (
                      <button
                        type="button"
                        onClick={() => setFixItModalPost(post)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#35D6B0]/60 px-3 py-1.5 text-xs font-semibold text-[#0D8A6D] dark:text-[#35D6B0] hover:bg-[#35D6B0]/10"
                      >
                        <Wrench className="h-3.5 w-3.5" />
                        Direct to FixIt
                      </button>
                    )}
                    {post.isAnonymous && !revealed && (
                      <button
                        type="button"
                        onClick={() => setInspectTarget({ targetId: post.id, targetType: 'post' })}
                        className="inline-flex items-center gap-1 rounded-xl border border-amber-300 dark:border-amber-700 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                      >
                        <HelpCircle className="h-3.5 w-3.5" />
                        Reveal Anonymous Identity
                      </button>
                    )}
                    {modTarget && post.authorType !== 'management' && (
                      <button
                        type="button"
                        onClick={() => setModResident(modTarget)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <UserX className="h-3.5 w-3.5" />
                        Warn / Mute
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void deleteCommunityPost(post.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 dark:border-rose-900/60 px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>

                {/* Comments Moderation */}
                <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                  {postComments.map((c) => {
                    const revealedComment = revealedMap[c.id];
                    const commentTarget = resolveRealUidForModeration(c.authorUid, c.id);
                    return (
                      <div
                        key={c.id}
                        className="rounded-xl bg-[#F4F6F8] dark:bg-[#0B131F] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold">
                              {c.authorType === 'management'
                                ? 'Residence Management'
                                : c.isAnonymous
                                ? 'Anonymous Member'
                                : c.authorName}
                            </span>
                            {(c.reportedCount || 0) > 0 && (
                              <span className="text-rose-600 dark:text-rose-400 font-semibold">
                                · {c.reportedCount} report(s)
                              </span>
                            )}
                            {c.hiddenByMod && (
                              <span className="text-amber-600 dark:text-amber-400 font-semibold">· Hidden</span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[#5B6B7D] dark:text-[#8B9AAA]">{c.body}</p>
                          {revealedComment && (
                            <p className="mt-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                              Revealed: {revealedComment.authorName}
                              {revealedComment.authorRoom ? ` (Room ${revealedComment.authorRoom})` : ''}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {c.isAnonymous && !revealedComment && (
                            <button
                              type="button"
                              onClick={() => setInspectTarget({ targetId: c.id, targetType: 'comment' })}
                              className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 hover:underline"
                            >
                              Reveal Author
                            </button>
                          )}
                          {commentTarget && c.authorType !== 'management' && (
                            <button
                              type="button"
                              onClick={() => setModResident(commentTarget)}
                              className="text-[11px] text-[#5B6B7D] hover:underline"
                            >
                              Warn/Mute
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void moderateComment({ commentId: c.id, hiddenByMod: !c.hiddenByMod })}
                            className="text-[11px] font-medium text-[#0D8A6D] dark:text-[#35D6B0] hover:underline"
                          >
                            {c.hiddenByMod ? 'Restore' : 'Hide'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteComment(c.id)}
                            className="text-[11px] text-rose-600 dark:text-rose-400 hover:underline"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={replyDrafts[post.id] || ''}
                      onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                      placeholder="Reply officially as Residence Management…"
                      className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2 text-xs outline-none focus:border-[#35D6B0] min-h-[38px]"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const text = (replyDrafts[post.id] || '').trim();
                        if (!text) return;
                        await addComment({ postId: post.id, body: text, asManagement: true });
                        setReplyDrafts((prev) => ({ ...prev, [post.id]: '' }));
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-3.5 py-2 text-xs font-semibold text-white dark:text-[#101B2B] min-h-[38px]"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Reply as Management
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Reveal Anonymous Identity Modal */}
      {inspectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4">
            <h3 className="font-display text-lg font-bold">Reveal Protected Anonymous Author</h3>
            <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA] leading-relaxed">
              This action reveals the underlying resident identity solely for moderation or safety resolution and creates an immutable audit log entry.
            </p>
            <div>
              <label className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                Moderation Reason
              </label>
              <input
                type="text"
                value={inspectReason}
                onChange={(e) => setInspectReason(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInspectTarget(null)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmReveal()}
                className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white"
              >
                {busy ? 'Revealing…' : 'Confirm & Log Reveal'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Direct to FixIt Modal */}
      {fixItModalPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4">
            <h3 className="font-display text-lg font-bold">Direct Thread to FixIt</h3>
            <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
              Add a note guiding residents to submit &ldquo;{fixItModalPost.title}&rdquo; as a FixIt maintenance ticket.
            </p>
            <textarea
              rows={3}
              value={fixItNote}
              onChange={(e) => setFixItNote(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFixItModalPost(null)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await directPostToFixIt({ postId: fixItModalPost.id, note: fixItNote });
                  setFixItModalPost(null);
                  setBusy(false);
                  setFeedback('Thread directed to FixIt and author notified.');
                }}
                className="rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-4 py-2 text-xs font-semibold text-white dark:text-[#101B2B]"
              >
                Direct to FixIt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Warn / Mute Resident Modal */}
      {modResident && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleApplyModeration}
            className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4"
          >
            <h3 className="font-display text-lg font-bold">Warn or Mute {modResident.name}</h3>
            <div>
              <label className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                Action Scope
              </label>
              <select
                value={muteDuration}
                onChange={(e) => setMuteDuration(e.target.value as 'warn' | '24h' | '72h' | 'permanent')}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 text-sm"
              >
                <option value="warn">Formal Warning Only</option>
                <option value="24h">Warning + Mute for 24 Hours</option>
                <option value="72h">Warning + Mute for 72 Hours</option>
                <option value="permanent">Mute Community Posting Until Restored</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                Notice Sent to Resident
              </label>
              <textarea
                rows={3}
                required
                value={warningNote}
                onChange={(e) => setWarningNote(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModResident(null)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white"
              >
                {busy ? 'Applying…' : 'Apply Moderation'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
