import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Megaphone,
  MessageSquare,
  Package,
  Pin,
  Wifi,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePortalData } from '../../context/PortalDataContext';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export const StudentHome: React.FC = () => {
  const { user, profile, activeMembership } = useAuth();
  const {
    mode,
    loading,
    activeResidence,
    announcements,
    maintenanceRequests,
    deliveries,
    communityPosts,
    settings,
    confirmDeliveryCollected,
    demoActor,
  } = usePortalData();

  const basePath = mode === 'demo' ? '/demo/student' : '/student';
  const myUid = mode === 'demo' ? demoActor.uid : user?.uid || '';
  const displayName =
    mode === 'demo'
      ? demoActor.displayName
      : profile?.displayName || user?.displayName || 'Resident';
  const firstName = displayName.split(' ')[0];
  const roomNumber =
    mode === 'demo'
      ? demoActor.roomNumber
      : activeMembership?.roomNumber || profile?.activeRoomNumber || 'Pending';
  const residenceName =
    activeResidence?.name ||
    (mode === 'demo' ? demoActor.residenceName : profile?.activeResidenceName || 'Your Residence');

  const openRequests = maintenanceRequests.filter(
    (r) => r.uid === myUid && r.status !== 'Resolved' && r.status !== 'Withdrawn'
  );
  const pendingDeliveries = deliveries.filter(
    (d) => d.residentUid === myUid && d.status === 'Awaiting Collection'
  );
  const pinnedAnnouncements = announcements.filter((a) => a.pinned);
  const topAnnouncements = (pinnedAnnouncements.length > 0 ? pinnedAnnouncements : announcements).slice(0, 2);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-32 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-44 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
          <div className="h-44 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Greeting & Residence Card */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#0D8A6D] dark:text-[#35D6B0]">
              {residenceName} · Room {roomNumber}
            </p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {getGreeting()}, {firstName}
            </h1>
            <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
              {mode === 'demo'
                ? `${demoActor.course} · Demonstration Mode`
                : `${profile?.course || 'Student Resident'} · Live Firestore Record`}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:w-auto">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F6F8] dark:bg-[#0B131F] px-4 py-3">
              <p className="text-[11px] text-[#5B6B7D] dark:text-[#8B9AAA]">Open FixIt</p>
              <p className="mt-0.5 font-display text-xl font-bold tabular-nums">{openRequests.length}</p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F6F8] dark:bg-[#0B131F] px-4 py-3">
              <p className="text-[11px] text-[#5B6B7D] dark:text-[#8B9AAA]">Parcels Ready</p>
              <p className="mt-0.5 font-display text-xl font-bold tabular-nums">{pendingDeliveries.length}</p>
            </div>
          </div>
        </div>

        {/* Quick Action Shortcuts */}
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <Link
            to={`${basePath}/fixit`}
            className="flex items-center gap-2.5 rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-3.5 py-3 text-xs sm:text-sm font-semibold text-white dark:text-[#101B2B] hover:opacity-90 transition min-h-[44px]"
          >
            <Wrench className="h-4 w-4 shrink-0" />
            <span className="truncate">Report Issue</span>
          </Link>
          <Link
            to={`${basePath}/services`}
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-3 text-xs sm:text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition min-h-[44px]"
          >
            <Package className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0] shrink-0" />
            <span className="truncate">Check Parcels</span>
          </Link>
          <Link
            to={`${basePath}/services`}
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-3 text-xs sm:text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition min-h-[44px]"
          >
            <Wifi className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0] shrink-0" />
            <span className="truncate">{settings?.wifiSsid ? 'Wi-Fi Details' : 'Residence Info'}</span>
          </Link>
          <Link
            to={`${basePath}/community`}
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-3 text-xs sm:text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition min-h-[44px]"
          >
            <MessageSquare className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0] shrink-0" />
            <span className="truncate">Community</span>
          </Link>
        </div>
      </section>

      {/* Official Announcements */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Megaphone className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0]" />
            <h2 className="font-display text-lg font-bold">Official Residence Notices</h2>
          </div>
          <Link
            to={`${basePath}/community`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D8A6D] dark:text-[#35D6B0] hover:underline whitespace-nowrap"
          >
            <span>All Notices</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
          {topAnnouncements.length === 0 ? (
            <p className="py-6 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
              No official residence notices published yet.
            </p>
          ) : (
            topAnnouncements.map((ann) => (
              <article key={ann.id} className="py-4 first:pt-2 last:pb-0">
                <div className="flex items-center gap-2 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                  {ann.pinned && (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#0D8A6D] dark:text-[#35D6B0]">
                      <Pin className="h-3 w-3" />
                      Pinned
                    </span>
                  )}
                  {ann.pinned && <span aria-hidden="true">·</span>}
                  <span>{ann.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>Management ({ann.authorName})</span>
                </div>
                <h3 className="mt-1.5 font-display text-base font-bold text-[#101B2B] dark:text-[#F4F6F8]">
                  {ann.title}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[#5B6B7D] dark:text-[#8B9AAA]">
                  {ann.body}
                </p>
              </article>
            ))
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Open Maintenance Requests */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-lg font-bold">Your Open FixIt Requests</h2>
            <Link
              to={`${basePath}/fixit`}
              className="text-xs font-semibold text-[#0D8A6D] dark:text-[#35D6B0] hover:underline whitespace-nowrap"
            >
              Manage FixIt
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {openRequests.length === 0 ? (
              <div className="rounded-xl bg-[#F4F6F8] dark:bg-[#0B131F] p-5 text-center">
                <p className="text-sm font-medium">No open maintenance issues</p>
                <p className="mt-1 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                  Everything in Room {roomNumber} looks clear.
                </p>
              </div>
            ) : (
              openRequests.slice(0, 3).map((req) => (
                <div
                  key={req.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F6F8] dark:bg-[#0B131F] p-4"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                    <span>{req.category}</span>
                    <span className="font-semibold text-[#0D8A6D] dark:text-[#35D6B0]">{req.status}</span>
                  </div>
                  <p className="mt-1 text-sm font-semibold">{req.title}</p>
                  {req.publicResponse && (
                    <p className="mt-1.5 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                      Update: {req.publicResponse}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        {/* Deliveries & Recent Community */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-lg font-bold">Deliveries &amp; Recent Activity</h2>
            <Link
              to={`${basePath}/services`}
              className="text-xs font-semibold text-[#0D8A6D] dark:text-[#35D6B0] hover:underline whitespace-nowrap"
            >
              View All
            </Link>
          </div>

          <div className="mt-4 space-y-3">
            {pendingDeliveries.map((del) => (
              <div
                key={del.id}
                className="rounded-xl border border-[#35D6B0]/40 bg-[#35D6B0]/10 p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0D8A6D] dark:text-[#35D6B0]">
                    Awaiting Collection · {del.courier}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold truncate">{del.description}</p>
                  {del.trackingRef && (
                    <p className="text-xs font-mono text-[#5B6B7D] dark:text-[#8B9AAA]">Ref: {del.trackingRef}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void confirmDeliveryCollected(del.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-3 py-2 text-xs font-semibold text-white dark:text-[#101B2B] whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Collected
                </button>
              </div>
            ))}

            {communityPosts.slice(0, 2).map((post) => (
              <Link
                key={post.id}
                to={`${basePath}/community`}
                className="block rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F6F8] dark:bg-[#0B131F] p-4 hover:border-[#35D6B0]/60 transition"
              >
                <div className="flex items-center gap-2 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                  <span>{post.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{post.authorName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{post.commentsCount === 1 ? '1 reply' : `${post.commentsCount} replies`}</span>
                </div>
                <p className="mt-1 text-sm font-semibold truncate">{post.title}</p>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
