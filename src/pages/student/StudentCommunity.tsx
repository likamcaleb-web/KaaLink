import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  Edit3,
  EyeOff,
  Flag,
  Heart,
  Megaphone,
  MessageCircle,
  Pin,
  Plus,
  Reply,
  Send,
  ShieldCheck,
  Trash2,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePortalData } from '../../context/PortalDataContext';
import type { CommunityCategory, CommunityPostRecord } from '../../types/kaalink';

const POST_CATEGORIES: CommunityCategory[] = [
  'Discussion',
  'Study Group',
  'Marketplace',
  'Lost & Found',
  'Question',
];

export const StudentCommunity: React.FC = () => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const {
    mode,
    announcements,
    communityPosts,
    comments,
    myAnonymousTargetIds,
    myCommunityModerationState,
    reactions,
    createCommunityPost,
    editCommunityPost,
    deleteCommunityPost,
    addComment,
    editComment,
    deleteComment,
    toggleReaction,
    reportCommunityPost,
    reportComment,
    demoActor,
  } = usePortalData();

  const myUid = mode === 'demo' ? demoActor.uid : user?.uid || '';
  const basePath = mode === 'demo' ? '/demo/student' : '/student';

  const [categoryFilter, setCategoryFilter] = useState<'All' | CommunityCategory>('All');
  const [showComposer, setShowComposer] = useState(searchParams.get('compose') === '1');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<CommunityCategory>('Discussion');
  const [postAnonymously, setPostAnonymously] = useState(false);

  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editPostTitle, setEditPostTitle] = useState('');
  const [editPostBody, setEditPostBody] = useState('');
  const [editPostCategory, setEditPostCategory] = useState<CommunityCategory>('Discussion');

  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editCommentBody, setEditCommentBody] = useState('');

  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyAnonymous, setReplyAnonymous] = useState<Record<string, boolean>>({});
  const [replyTarget, setReplyTarget] = useState<Record<string, string | undefined>>({});
  const [expandedPost, setExpandedPost] = useState<string | null>(null);
  const [reportedIds, setReportedIds] = useState<Record<string, boolean>>({});
  const [reportedCommentIds, setReportedCommentIds] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isCurrentlyMuted = Boolean(
    myCommunityModerationState?.isMutedPermanently ||
      (myCommunityModerationState?.restrictedUntil &&
        new Date(myCommunityModerationState.restrictedUntil).getTime() > Date.now())
  );

  const visiblePosts = communityPosts
    .filter((p) => !p.hiddenByMod)
    .filter((p) => (categoryFilter === 'All' ? true : p.category === categoryFilter));

  const isOwnPost = (post: CommunityPostRecord) =>
    post.authorUid === myUid || (Boolean(post.isAnonymous) && myAnonymousTargetIds.has(post.id));

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (title.trim().length < 3 || body.trim().length < 3) return;
    setBusy(true);
    try {
      await createCommunityPost({
        title,
        body,
        category,
        isAnonymous: postAnonymously,
      });
      setTitle('');
      setBody('');
      setPostAnonymously(false);
      setShowComposer(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish post.');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePostEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPostId) return;
    setError(null);
    setBusy(true);
    try {
      await editCommunityPost({
        postId: editingPostId,
        title: editPostTitle,
        body: editPostBody,
        category: editPostCategory,
      });
      setEditingPostId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update post.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendComment = async (postId: string) => {
    const text = (replyDrafts[postId] || '').trim();
    if (!text) return;
    setError(null);
    try {
      await addComment({
        postId,
        body: text,
        parentCommentId: replyTarget[postId],
        isAnonymous: Boolean(replyAnonymous[postId]),
      });
      setReplyDrafts((prev) => ({ ...prev, [postId]: '' }));
      setReplyTarget((prev) => ({ ...prev, [postId]: undefined }));
      setReplyAnonymous((prev) => ({ ...prev, [postId]: false }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to post reply.');
    }
  };

  const handleSaveCommentEdit = async (commentId: string) => {
    setError(null);
    try {
      await editComment({ commentId, body: editCommentBody });
      setEditingCommentId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to edit comment.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Residence Community</h1>
          <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
            Official management announcements and verified resident discussions. Room maintenance faults belong in FixIt.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link
            to={`${basePath}/fixit`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101B2B] px-3.5 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[44px] whitespace-nowrap"
          >
            <Wrench className="h-3.5 w-3.5 text-[#0D8A6D] dark:text-[#35D6B0]" />
            <span>Open FixIt</span>
          </Link>
          <button
            type="button"
            disabled={isCurrentlyMuted}
            onClick={() => setShowComposer((s) => !s)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-4 py-2.5 text-sm font-semibold text-white dark:text-[#101B2B] hover:opacity-90 disabled:opacity-50 min-h-[44px] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>{showComposer ? 'Close Composer' : 'New Discussion Post'}</span>
          </button>
        </div>
      </div>

      {/* Moderation warning / restriction notice */}
      {myCommunityModerationState && (myCommunityModerationState.warningCount > 0 || isCurrentlyMuted) && (
        <div className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">
              {myCommunityModerationState.isMutedPermanently
                ? 'Community Posting Muted by Residence Management'
                : isCurrentlyMuted
                ? `Community Posting Restricted Until ${new Date(myCommunityModerationState.restrictedUntil!).toLocaleString()}`
                : `Community Moderation Notice (${myCommunityModerationState.warningCount} warning${myCommunityModerationState.warningCount === 1 ? '' : 's'})`}
            </p>
            {myCommunityModerationState.lastWarningNote && (
              <p className="mt-1">{myCommunityModerationState.lastWarningNote}</p>
            )}
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-xs text-rose-700 dark:text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Visually Distinct Official Management Announcements */}
      <section className="rounded-2xl border border-[#101B2B]/15 dark:border-[#35D6B0]/30 bg-[#101B2B] text-[#F4F6F8] p-6">
        <div className="flex items-center gap-2.5 text-[#35D6B0]">
          <ShieldCheck className="h-5 w-5" />
          <h2 className="font-display text-lg font-bold text-[#F4F6F8]">
            Official Management Announcements
          </h2>
        </div>
        <p className="mt-1 text-xs text-[#8B9AAA]">
          Verified operational notices posted directly by hostel caretakers and administrators. Separate from student discussions below.
        </p>

        <div className="mt-4 space-y-3">
          {announcements.length === 0 ? (
            <p className="text-sm text-[#8B9AAA]">No official notices at this time.</p>
          ) : (
            announcements.map((ann) => (
              <article
                key={ann.id}
                className="rounded-xl border border-white/10 bg-white/5 p-4"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#8B9AAA]">
                  {ann.pinned && (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#35D6B0]">
                      <Pin className="h-3 w-3" />
                      Pinned
                    </span>
                  )}
                  {ann.pinned && <span aria-hidden="true">·</span>}
                  <span>{ann.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Official · {ann.authorName} ({ann.authorRole.replace('_', ' ')})
                  </span>
                </div>
                <h3 className="mt-1.5 font-display text-base font-bold text-[#F4F6F8] flex items-center gap-2">
                  <Megaphone className="h-4 w-4 text-[#35D6B0] shrink-0" />
                  <span>{ann.title}</span>
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{ann.body}</p>
              </article>
            ))
          )}
        </div>
      </section>

      {/* Post Composer */}
      {showComposer && (
        <form
          onSubmit={handlePublishPost}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold">Start a Residence Discussion</h2>
            <span className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
              Need a room repair?{' '}
              <Link to={`${basePath}/fixit`} className="font-semibold text-[#0D8A6D] dark:text-[#35D6B0] underline">
                Submit a FixIt ticket instead
              </Link>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="post-title" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                Title
              </label>
              <input
                id="post-title"
                type="text"
                required
                minLength={3}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Study group for Engineering Maths tonight"
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
              />
            </div>
            <div>
              <label htmlFor="post-cat" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                Category
              </label>
              <select
                id="post-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as CommunityCategory)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm"
              >
                {POST_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="post-body" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Message
            </label>
            <textarea
              id="post-body"
              rows={3}
              required
              minLength={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Share details with fellow residents in your residence..."
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPostAnonymously(false)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  !postAnonymously
                    ? 'border-[#35D6B0] bg-[#35D6B0]/15 text-[#0D8A6D] dark:text-[#35D6B0]'
                    : 'border-slate-200 dark:border-slate-700 text-[#5B6B7D] dark:text-[#8B9AAA]'
                }`}
              >
                <UserCheck className="h-3.5 w-3.5" />
                <span>Post with my name</span>
              </button>
              <button
                type="button"
                onClick={() => setPostAnonymously(true)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  postAnonymously
                    ? 'border-[#35D6B0] bg-[#35D6B0]/15 text-[#0D8A6D] dark:text-[#35D6B0]'
                    : 'border-slate-200 dark:border-slate-700 text-[#5B6B7D] dark:text-[#8B9AAA]'
                }`}
              >
                <EyeOff className="h-3.5 w-3.5" />
                <span>Post anonymously</span>
              </button>
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowComposer(false)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium min-h-[42px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-5 py-2 text-sm font-semibold text-white dark:text-[#101B2B] min-h-[42px]"
              >
                {busy ? 'Publishing…' : postAnonymously ? 'Publish Anonymously' : 'Publish Post'}
              </button>
            </div>
          </div>

          {postAnonymously && (
            <p className="text-[11px] text-[#5B6B7D] dark:text-[#8B9AAA]">
              Your name and room number stay hidden from all other residents (&ldquo;Anonymous Member&rdquo;). Residence owners/admins may inspect protected records only when resolving safety or moderation reports (audit-logged).
            </p>
          )}
        </form>
      )}

      {/* Category Filter */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-200/70 dark:bg-[#101B2B] p-1">
        {(['All', ...POST_CATEGORIES] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              categoryFilter === cat
                ? 'bg-white dark:bg-[#162336] text-[#101B2B] dark:text-[#F4F6F8] shadow-xs'
                : 'text-[#5B6B7D] dark:text-[#8B9AAA] hover:text-[#101B2B] dark:hover:text-[#F4F6F8]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Student Posts */}
      <div className="space-y-4">
        {visiblePosts.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-10 text-center">
            <MessageCircle className="h-8 w-8 mx-auto text-[#8B9AAA]" />
            <p className="mt-3 font-display text-base font-bold">No resident posts yet</p>
            <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
              Start a study group, lost-and-found item, or residence discussion.
            </p>
          </div>
        ) : (
          visiblePosts.map((post) => {
            const postComments = comments.filter((c) => c.postId === post.id && !c.hiddenByMod);
            const topComments = postComments.filter((c) => !c.parentCommentId);
            const liked = reactions.some((r) => r.postId === post.id && r.uid === myUid);
            const isExpanded = expandedPost === post.id || postComments.length > 0;
            const ownPost = isOwnPost(post);
            const isManagementPost = post.authorType === 'management';
            const fixItHref = `${basePath}/fixit?fromCommunity=1&title=${encodeURIComponent(post.title)}&description=${encodeURIComponent(post.body)}`;

            return (
              <article
                key={post.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-[#101B2B] dark:text-[#F4F6F8]">{post.category}</span>
                    <span aria-hidden="true">·</span>
                    {isManagementPost ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#35D6B0]/15 px-2 py-0.5 text-[11px] font-semibold text-[#0D8A6D] dark:text-[#35D6B0]">
                        <Building2 className="h-3 w-3" />
                        Residence Management
                      </span>
                    ) : post.isAnonymous ? (
                      <span className="inline-flex items-center gap-1 font-medium">
                        <EyeOff className="h-3 w-3" />
                        Anonymous Member
                        {ownPost && (
                          <span className="ml-1 text-[11px] text-[#0D8A6D] dark:text-[#35D6B0]">
                            (You · posted anonymously)
                          </span>
                        )}
                      </span>
                    ) : (
                      <span>
                        {post.authorName}
                        {post.authorRoom ? ` (Room ${post.authorRoom})` : ''}
                      </span>
                    )}
                    {post.editedAt && <span className="text-[11px]">· Edited</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    {post.pinned && (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#0D8A6D] dark:text-[#35D6B0]">
                        <Pin className="h-3 w-3" />
                        Pinned
                      </span>
                    )}
                    {ownPost && editingPostId !== post.id && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPostId(post.id);
                            setEditPostTitle(post.title);
                            setEditPostBody(post.body);
                            setEditPostCategory(post.category);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="h-3 w-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteCommunityPost(post.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-900/60 px-2 py-1 text-[11px] text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        >
                          <Trash2 className="h-3 w-3" />
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {editingPostId === post.id ? (
                  <form onSubmit={handleSavePostEdit} className="mt-3 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        required
                        minLength={3}
                        value={editPostTitle}
                        onChange={(e) => setEditPostTitle(e.target.value)}
                        className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 text-sm"
                      />
                      <select
                        value={editPostCategory}
                        onChange={(e) => setEditPostCategory(e.target.value as CommunityCategory)}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 text-sm"
                      >
                        {POST_CATEGORIES.map((c) => (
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
                      value={editPostBody}
                      onChange={(e) => setEditPostBody(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-2 text-sm"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingPostId(null)}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={busy}
                        className="rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-4 py-1.5 text-xs font-semibold text-white dark:text-[#101B2B]"
                      >
                        Save Changes
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <h3 className="mt-2 font-display text-lg font-bold">{post.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#5B6B7D] dark:text-[#8B9AAA]">
                      {post.body}
                    </p>
                  </>
                )}

                {post.directedToFixIt && (
                  <div className="mt-3 rounded-xl border border-[#35D6B0]/40 bg-[#35D6B0]/10 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs">
                      <p className="font-semibold text-[#0D8A6D] dark:text-[#35D6B0] flex items-center gap-1.5">
                        <Wrench className="h-3.5 w-3.5" />
                        Management Directed to FixIt
                      </p>
                      <p className="mt-0.5 text-[#5B6B7D] dark:text-[#8B9AAA]">
                        {post.fixItNote || 'Please log repair or safety issues via FixIt so caretakers can track resolution.'}
                      </p>
                    </div>
                    <Link
                      to={fixItHref}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-3.5 py-2 text-xs font-semibold text-white dark:text-[#101B2B] whitespace-nowrap shrink-0"
                    >
                      <Wrench className="h-3.5 w-3.5" />
                      Report via FixIt
                    </Link>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-3">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void toggleReaction(post.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition min-h-[36px] ${
                        liked
                          ? 'bg-[#35D6B0]/15 text-[#0D8A6D] dark:text-[#35D6B0]'
                          : 'text-[#5B6B7D] dark:text-[#8B9AAA] hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-current' : ''}`} />
                      <span className="tabular-nums">{post.reactionsCount}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedPost(expandedPost === post.id ? null : post.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA] hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[36px]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span className="tabular-nums">
                        {post.commentsCount === 1 ? '1 reply' : `${post.commentsCount} replies`}
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={reportedIds[post.id]}
                    onClick={async () => {
                      setReportedIds((prev) => ({ ...prev, [post.id]: true }));
                      await reportCommunityPost(post.id);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-[#8B9AAA] hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-60 min-h-[36px]"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    <span>{reportedIds[post.id] ? 'Reported' : 'Report'}</span>
                  </button>
                </div>

                {/* Threaded Comments */}
                {isExpanded && (
                  <div className="mt-4 space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
                    {topComments.map((c) => {
                      const children = postComments.filter((sub) => sub.parentCommentId === c.id);
                      const ownComment =
                        c.authorUid === myUid || (Boolean(c.isAnonymous) && myAnonymousTargetIds.has(c.id));

                      return (
                        <div key={c.id} className="space-y-2">
                          <div className="rounded-xl bg-[#F4F6F8] dark:bg-[#0B131F] p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="font-semibold flex items-center gap-1.5">
                                {c.authorType === 'management' ? (
                                  <span className="inline-flex items-center gap-1 rounded bg-[#35D6B0]/15 px-1.5 py-0.5 text-[11px] font-semibold text-[#0D8A6D] dark:text-[#35D6B0]">
                                    <Building2 className="h-3 w-3" />
                                    Residence Management
                                  </span>
                                ) : c.isAnonymous ? (
                                  <>
                                    <span>Anonymous Member</span>
                                    {ownComment && (
                                      <span className="text-[11px] font-normal text-[#0D8A6D] dark:text-[#35D6B0]">
                                        (You)
                                      </span>
                                    )}
                                  </>
                                ) : (
                                  <span>{c.authorName}</span>
                                )}
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReplyTarget((prev) => ({ ...prev, [post.id]: c.id }))
                                  }
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0D8A6D] dark:text-[#35D6B0] hover:underline"
                                >
                                  <Reply className="h-3 w-3" />
                                  Reply
                                </button>
                                {ownComment && editingCommentId !== c.id && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingCommentId(c.id);
                                        setEditCommentBody(c.body);
                                      }}
                                      className="text-[11px] text-[#5B6B7D] hover:underline"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void deleteComment(c.id)}
                                      className="text-[11px] text-rose-600 dark:text-rose-400 hover:underline"
                                    >
                                      Delete
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  disabled={reportedCommentIds[c.id]}
                                  onClick={async () => {
                                    setReportedCommentIds((prev) => ({ ...prev, [c.id]: true }));
                                    await reportComment(c.id);
                                  }}
                                  className="text-[11px] text-[#8B9AAA] hover:text-rose-600 disabled:opacity-50"
                                >
                                  {reportedCommentIds[c.id] ? 'Reported' : 'Report'}
                                </button>
                              </div>
                            </div>
                            {editingCommentId === c.id ? (
                              <div className="mt-2 flex items-center gap-2">
                                <input
                                  type="text"
                                  value={editCommentBody}
                                  onChange={(e) => setEditCommentBody(e.target.value)}
                                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101B2B] px-2.5 py-1.5 text-xs"
                                />
                                <button
                                  type="button"
                                  onClick={() => void handleSaveCommentEdit(c.id)}
                                  className="rounded-lg bg-[#101B2B] dark:bg-[#35D6B0] px-2.5 py-1.5 text-xs font-semibold text-white dark:text-[#101B2B]"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingCommentId(null)}
                                  className="text-xs text-[#8B9AAA]"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <p className="mt-1 text-xs leading-relaxed text-[#5B6B7D] dark:text-[#8B9AAA]">
                                {c.body}
                              </p>
                            )}
                          </div>

                          {children.map((sub) => {
                            const ownSub =
                              sub.authorUid === myUid ||
                              (Boolean(sub.isAnonymous) && myAnonymousTargetIds.has(sub.id));
                            return (
                              <div
                                key={sub.id}
                                className="ml-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-3"
                              >
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <span className="font-semibold">
                                    {sub.authorType === 'management'
                                      ? 'Residence Management'
                                      : sub.isAnonymous
                                      ? `Anonymous Member${ownSub ? ' (You)' : ''}`
                                      : sub.authorName}
                                  </span>
                                  <div className="flex items-center gap-2">
                                    {ownSub && (
                                      <button
                                        type="button"
                                        onClick={() => void deleteComment(sub.id)}
                                        className="text-[11px] text-rose-600 dark:text-rose-400 hover:underline"
                                      >
                                        Delete
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      disabled={reportedCommentIds[sub.id]}
                                      onClick={async () => {
                                        setReportedCommentIds((prev) => ({ ...prev, [sub.id]: true }));
                                        await reportComment(sub.id);
                                      }}
                                      className="text-[11px] text-[#8B9AAA] hover:text-rose-600 disabled:opacity-50"
                                    >
                                      {reportedCommentIds[sub.id] ? 'Reported' : 'Report'}
                                    </button>
                                  </div>
                                </div>
                                <p className="mt-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                                  {sub.body}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}

                    <div className="space-y-2 pt-1">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          disabled={isCurrentlyMuted}
                          aria-label={`Reply to ${post.title}`}
                          value={replyDrafts[post.id] || ''}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          placeholder={
                            isCurrentlyMuted
                              ? 'Posting is restricted for your account.'
                              : replyTarget[post.id]
                              ? 'Write a threaded reply…'
                              : 'Add a comment…'
                          }
                          className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2 text-xs outline-none focus:border-[#35D6B0] min-h-[40px] disabled:opacity-50"
                        />
                        <button
                          type="button"
                          disabled={isCurrentlyMuted}
                          aria-label="Send reply"
                          onClick={() => void handleSendComment(post.id)}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] text-white dark:text-[#101B2B] shrink-0 disabled:opacity-50"
                        >
                          <Send className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[#5B6B7D] dark:text-[#8B9AAA]">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(replyAnonymous[post.id])}
                            onChange={(e) =>
                              setReplyAnonymous((prev) => ({ ...prev, [post.id]: e.target.checked }))
                            }
                            className="accent-[#35D6B0]"
                          />
                          <span>Reply anonymously (as Anonymous Member)</span>
                        </label>
                        {replyTarget[post.id] && (
                          <button
                            type="button"
                            onClick={() => setReplyTarget((prev) => ({ ...prev, [post.id]: undefined }))}
                            className="underline"
                          >
                            Cancel threaded reply
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
};
