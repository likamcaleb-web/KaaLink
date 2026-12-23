import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ScrollText,
  Search,
  ShieldCheck,
  UserCheck,
  UserX,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePlatformAdminData } from '../../components/PlatformAdminShell';
import {
  toggleUserAccountStatus,
  upsertPlatformAdminGrant,
} from '../../lib/platformAdminService';

export const PlatformAdminAccess: React.FC = () => {
  const { user, profile } = useAuth();
  const { snapshot, refreshGovernance } = usePlatformAdminData();

  const [userSearch, setUserSearch] = useState('');
  const [logSearch, setLogSearch] = useState('');
  const [adminUid, setAdminUid] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminName, setAdminName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return snapshot.users.filter(
      (u) =>
        !q ||
        u.displayName.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q) ||
        (u.activeResidenceName || '').toLowerCase().includes(q)
    );
  }, [snapshot.users, userSearch]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return snapshot.auditLogs.filter(
      (l) =>
        !q ||
        l.action.toLowerCase().includes(q) ||
        l.summary.toLowerCase().includes(q) ||
        l.actorName.toLowerCase().includes(q) ||
        l.residenceId.toLowerCase().includes(q)
    );
  }, [snapshot.auditLogs, logSearch]);

  const handleGrantPlatformAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      await upsertPlatformAdminGrant({
        adminUser: user,
        adminName: profile?.displayName || user.displayName || 'Platform Admin',
        targetUid: adminUid,
        targetEmail: adminEmail,
        targetDisplayName: adminName,
        active: true,
      });
      setAdminUid('');
      setAdminEmail('');
      setAdminName('');
      await refreshGovernance();
      setSuccessMsg('Platform Administrator access granted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to grant Platform Administrator access.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAdmin = async (targetUid: string, email: string, active: boolean) => {
    if (!user) return;
    setError(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      await upsertPlatformAdminGrant({
        adminUser: user,
        adminName: profile?.displayName || user.displayName || 'Platform Admin',
        targetUid,
        targetEmail: email,
        active,
      });
      await refreshGovernance();
      setSuccessMsg(`${active ? 'Reactivated' : 'Revoked'} Platform Admin access for ${email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update Platform Admin status.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleUserStatus = async (targetUid: string, nextStatus: 'active' | 'suspended') => {
    if (!user) return;
    const targetUser = snapshot.users.find((u) => u.uid === targetUid);
    if (!targetUser) return;
    setError(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      await toggleUserAccountStatus({
        adminUser: user,
        adminName: profile?.displayName || user.displayName || 'Platform Admin',
        targetUser,
        nextStatus,
      });
      await refreshGovernance();
      setSuccessMsg(`Account for ${targetUser.displayName} is now ${nextStatus}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update user status.');
    } finally {
      setBusy(false);
    }
  };

  const exportAuditCsv = () => {
    const header = ['createdAt', 'residenceId', 'actorName', 'action', 'targetCollection', 'targetId', 'summary'];
    const rows = filteredLogs.map((l) =>
      [l.createdAt, l.residenceId, l.actorName, l.action, l.targetCollection, l.targetId, l.summary]
        .map((val) => `"${String(val).replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kaalink_platform_audit_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
          Users, Platform Admins &amp; Audit Logs
        </h1>
        <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
          Manage platform-level administrators, suspend or restore user accounts, and inspect immutable governance audit trails.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#35D6B0]/40 bg-[#35D6B0]/10 p-3.5 text-xs text-[#0D8A6D] dark:text-[#35D6B0]">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Platform Admin Governance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleGrantPlatformAdmin}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0]" />
            <h2 className="font-display text-lg font-bold">Grant Platform Admin</h2>
          </div>
          <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
            Only explicit Platform Administrators can review residence registrations and govern platform access. Residence owners do not receive platform admin access.
          </p>
          <div>
            <label htmlFor="pa-uid" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Firebase User UID *
            </label>
            <input
              id="pa-uid"
              type="text"
              required
              value={adminUid}
              onChange={(e) => setAdminUid(e.target.value)}
              placeholder="Verified Firebase UID"
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2 font-mono text-xs outline-none focus:border-[#35D6B0]"
            />
          </div>
          <div>
            <label htmlFor="pa-email" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Verified Email Address *
            </label>
            <input
              id="pa-email"
              type="email"
              required
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              placeholder="admin@kaalink.app"
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2 text-xs outline-none focus:border-[#35D6B0]"
            />
          </div>
          <div>
            <label htmlFor="pa-name" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
              Display Name
            </label>
            <input
              id="pa-name"
              type="text"
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              placeholder="Operations Reviewer"
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2 text-xs outline-none focus:border-[#35D6B0]"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] py-2.5 text-xs font-semibold text-white dark:text-[#101B2B] hover:opacity-90 disabled:opacity-50"
          >
            {busy ? 'Saving…' : 'Authorize Platform Administrator'}
          </button>
        </form>

        {/* Active Platform Admins + User Directory */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-bold">Platform Administrators</h2>
            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {snapshot.platformAdmins.length === 0 ? (
                <p className="py-3 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                  Bootstrap platform administrator is active via verified identity.
                </p>
              ) : (
                snapshot.platformAdmins.map((admin) => {
                  const isActive = admin.active !== false;
                  return (
                    <div key={admin.uid} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold truncate">
                          {admin.displayName || admin.email}
                        </p>
                        <p className="text-[#5B6B7D] dark:text-[#8B9AAA] truncate">
                          {admin.email} · <span className="font-mono">{admin.uid}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busy || admin.uid === user?.uid}
                        onClick={() => void handleToggleAdmin(admin.uid, admin.email, !isActive)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-semibold disabled:opacity-40"
                      >
                        {admin.uid === user?.uid ? 'Current Session' : isActive ? 'Revoke' : 'Restore'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800 pt-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <h2 className="font-display text-lg font-bold">Registered Users ({snapshot.users.length})</h2>
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-1.5">
                <Search className="h-3.5 w-3.5 text-[#8B9AAA]" />
                <input
                  type="search"
                  aria-label="Search registered users"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Name, UID, residence…"
                  className="bg-transparent text-xs outline-none w-40"
                />
              </div>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
              {filteredUsers.map((u) => {
                const isDeleted = u.accountStatus === 'deleted';
                const isSuspended = u.accountStatus === 'suspended';
                return (
                  <div key={u.uid} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold truncate flex items-center gap-2">
                        <span>{u.displayName}</span>
                        {isDeleted && (
                          <span className="rounded bg-slate-200 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-[#5B6B7D] dark:text-[#8B9AAA]">
                            Deleted Account
                          </span>
                        )}
                      </p>
                      <p className="text-[#5B6B7D] dark:text-[#8B9AAA] truncate">
                        {u.activeResidenceName || 'Unassigned'} · Status: {u.accountStatus || u.membershipStatus} ·{' '}
                        <span className="font-mono">{u.uid.slice(0, 12)}…</span>
                      </p>
                    </div>
                    {isDeleted ? (
                      <span className="text-[11px] font-medium text-[#8B9AAA] shrink-0">Deleted</span>
                    ) : (
                      <button
                        type="button"
                        disabled={busy || u.uid === user?.uid}
                        onClick={() => void handleToggleUserStatus(u.uid, isSuspended ? 'active' : 'suspended')}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-semibold shrink-0 disabled:opacity-40 ${
                          isSuspended
                            ? 'border-[#35D6B0] text-[#0D8A6D] dark:text-[#35D6B0]'
                            : 'border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {isSuspended ? <UserCheck className="h-3.5 w-3.5" /> : <UserX className="h-3.5 w-3.5" />}
                        <span>{isSuspended ? 'Reactivate' : 'Suspend'}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Immutable Audit Logs */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ScrollText className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0]" />
            <h2 className="font-display text-lg font-bold">Immutable Audit Trail ({filteredLogs.length})</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3 py-1.5">
              <Search className="h-3.5 w-3.5 text-[#8B9AAA]" />
              <input
                type="search"
                aria-label="Filter audit logs"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Action, actor, residence…"
                className="bg-transparent text-xs outline-none w-44"
              />
            </div>
            <button
              type="button"
              onClick={exportAuditCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[#5B6B7D] dark:text-[#8B9AAA]">
                <th className="py-2.5 pr-4 font-semibold">Timestamp</th>
                <th className="py-2.5 pr-4 font-semibold">Action</th>
                <th className="py-2.5 pr-4 font-semibold">Actor</th>
                <th className="py-2.5 pr-4 font-semibold">Scope</th>
                <th className="py-2.5 font-semibold">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredLogs.slice(0, 60).map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 pr-4 whitespace-nowrap tabular-nums text-[#5B6B7D] dark:text-[#8B9AAA]">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-4 font-mono font-semibold whitespace-nowrap">{log.action}</td>
                  <td className="py-2.5 pr-4 whitespace-nowrap">{log.actorName}</td>
                  <td className="py-2.5 pr-4 font-mono whitespace-nowrap">{log.residenceId}</td>
                  <td className="py-2.5">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
