import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Eye,
  EyeOff,
  Megaphone,
  MessageCircle,
  Phone,
  Pin,
  Shield,
  Wifi,
  Wrench,
} from 'lucide-react';
import { usePortalData } from '../../context/PortalDataContext';

export const ManagementStudentPreview: React.FC = () => {
  const { mode, activeResidence, announcements, communityPosts, comments, settings, activeResidenceRole } =
    usePortalData();
  const [tab, setTab] = useState<'overview' | 'community' | 'services'>('overview');

  const backHref = mode === 'demo' ? '/demo/management' : '/management';
  const visiblePosts = communityPosts.filter((p) => !p.hiddenByMod);

  return (
    <div className="space-y-6">
      {/* Explicit Read-Only Preview Banner */}
      <div className="rounded-2xl border-2 border-[#35D6B0]/60 bg-[#101B2B] text-[#F4F6F8] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#35D6B0]/20 text-[#35D6B0] shrink-0">
            <Eye className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#35D6B0] uppercase tracking-wider">
              Management Student Preview (Read-Only)
            </p>
            <h1 className="font-display text-lg font-bold">
              {activeResidence?.name || 'Residence'} — Student Experience Inspection
            </h1>
            <p className="mt-0.5 text-xs text-slate-300">
              Viewing as {activeResidenceRole.replace('_', ' ')}. Resident private PII, anonymous author identities, and student write actions remain protected in preview mode.
            </p>
          </div>
        </div>
        <Link
          to={backHref}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#35D6B0] px-4 py-2.5 text-xs font-semibold text-[#101B2B] hover:opacity-90 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Return to Management Portal</span>
        </Link>
      </div>

      {/* Preview Tabs */}
      <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 dark:bg-[#101B2B] p-1 w-fit">
        {[
          { key: 'overview', label: 'Notices & Home View' },
          { key: 'community', label: `Community Feed (${visiblePosts.length})` },
          { key: 'services', label: 'Wi-Fi, Contacts & Rules' },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key as 'overview' | 'community' | 'services')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap ${
              tab === item.key
                ? 'bg-white dark:bg-[#162336] text-[#101B2B] dark:text-[#F4F6F8] shadow-xs'
                : 'text-[#5B6B7D] dark:text-[#8B9AAA]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6">
            <p className="text-xs font-medium text-[#0D8A6D] dark:text-[#35D6B0]">
              {activeResidence?.name} · Student Home Layout Preview
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold">Welcome, Student Resident</h2>
            <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
              Residents see quick shortcuts for FixIt maintenance, parcels, Wi-Fi details, and the residence community.
            </p>
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {['Report Issue (FixIt)', 'Check Parcels', 'Wi-Fi Details', 'Community'].map((label) => (
                <div
                  key={label}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-3 text-xs font-semibold text-[#5B6B7D] dark:text-[#8B9AAA]"
                >
                  {label} (Preview)
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0]" />
              <h2 className="font-display text-lg font-bold">Official Residence Notices</h2>
            </div>
            {announcements.length === 0 ? (
              <p className="text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">No announcements published yet.</p>
            ) : (
              announcements.map((ann) => (
                <article
                  key={ann.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F6F8] dark:bg-[#0B131F] p-4"
                >
                  <div className="flex items-center gap-2 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                    {ann.pinned && (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#0D8A6D] dark:text-[#35D6B0]">
                        <Pin className="h-3 w-3" />
                        Pinned
                      </span>
                    )}
                    <span>{ann.category}</span>
                    <span>·</span>
                    <span>{ann.authorName}</span>
                  </div>
                  <h3 className="mt-1 font-display text-base font-bold">{ann.title}</h3>
                  <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">{ann.body}</p>
                </article>
              ))
            )}
          </section>
        </div>
      )}

      {tab === 'community' && (
        <div className="space-y-4">
          {visiblePosts.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-8 text-center">
              <MessageCircle className="h-8 w-8 mx-auto text-[#8B9AAA]" />
              <p className="mt-2 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
                No visible community posts for residents.
              </p>
            </div>
          ) : (
            visiblePosts.map((post) => {
              const postComments = comments.filter((c) => c.postId === post.id && !c.hiddenByMod);
              return (
                <article
                  key={post.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                    <span className="font-semibold text-[#101B2B] dark:text-[#F4F6F8]">{post.category}</span>
                    <span>·</span>
                    {post.authorType === 'management' ? (
                      <span className="inline-flex items-center gap-1 text-[#0D8A6D] dark:text-[#35D6B0] font-semibold">
                        <Building2 className="h-3 w-3" />
                        Residence Management
                      </span>
                    ) : post.isAnonymous ? (
                      <span className="inline-flex items-center gap-1">
                        <EyeOff className="h-3 w-3" />
                        Anonymous Member
                      </span>
                    ) : (
                      <span>
                        {post.authorName}
                        {post.authorRoom ? ` (Room ${post.authorRoom})` : ''}
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-base font-bold">{post.title}</h3>
                  <p className="text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">{post.body}</p>
                  {post.directedToFixIt && (
                    <div className="rounded-xl border border-[#35D6B0]/40 bg-[#35D6B0]/10 p-3 text-xs flex items-center gap-2">
                      <Wrench className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0]" />
                      <span>{post.fixItNote || 'Residents see a "Report via FixIt" prompt here.'}</span>
                    </div>
                  )}
                  {postComments.length > 0 && (
                    <div className="space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-3">
                      {postComments.map((c) => (
                        <div key={c.id} className="rounded-lg bg-[#F4F6F8] dark:bg-[#0B131F] p-2.5 text-xs">
                          <span className="font-semibold">
                            {c.authorType === 'management'
                              ? 'Residence Management'
                              : c.isAnonymous
                              ? 'Anonymous Member'
                              : c.authorName}
                            :{' '}
                          </span>
                          <span className="text-[#5B6B7D] dark:text-[#8B9AAA]">{c.body}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {tab === 'services' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-3">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Wifi className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0]" />
              Student Wi-Fi Card
            </h2>
            <p className="font-mono text-sm font-semibold">{settings?.wifiSsid || 'Not configured'}</p>
            <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
              {settings?.wifiPasswordHint || 'No Wi-Fi hint configured.'}
            </p>
            <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">{settings?.wifiScheduleNote}</p>
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-3">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Phone className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0]" />
              Caretaker &amp; Security Contacts
            </h2>
            <p className="text-xs">
              Caretaker: <strong>{settings?.caretakerName || 'Not set'}</strong> ({settings?.caretakerPhone || '—'})
            </p>
            <p className="text-xs">
              Gate Security: <strong className="font-mono">{settings?.securityPhone || '—'}</strong>
            </p>
            <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
              Office Hours: {settings?.officeHours || '—'}
            </p>
          </section>

          <section className="md:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-3">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Shield className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0]" />
              Published Rules &amp; Facilities
            </h2>
            <ul className="list-disc pl-5 space-y-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
              {(settings?.rules || ['No rules listed yet.']).map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
};
