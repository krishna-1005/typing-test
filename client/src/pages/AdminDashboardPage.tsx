import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  RefreshCw,
  Search,
  Shield,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  getPresenceBadgeMeta,
  type AdminActivityEventDTO,
  type AdminOverviewDTO,
  type AdminUserListItem,
} from '../services/authService';
import { getLocalAdminSnapshot } from '../services/demoActivityStore';

function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return 'Never';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return date.toLocaleDateString();
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unknown';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatEventDescription(ev: AdminActivityEventDTO): string {
  if (ev.type === 'USER_REGISTERED') return 'Registered via Firebase Auth';
  if (ev.type === 'USER_LOGGED_IN') return 'Signed in';
  if (ev.type === 'PRACTICE_COMPLETED') {
    const title = typeof ev.metadata?.lessonTitle === 'string' ? ev.metadata.lessonTitle : '';
    const wpm = typeof ev.metadata?.wpm === 'number' ? `${Math.round(ev.metadata.wpm)} WPM` : '';
    const suffix = [title, wpm].filter(Boolean).join(' • ');
    return suffix ? `Completed practice (${suffix})` : 'Completed practice session';
  }
  return ev.type;
}

export const AdminDashboardPage: React.FC = () => {
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [refreshTick, setRefreshTick] = useState(0);

  const snapshot = React.useMemo(() => {
    void refreshTick;
    return getLocalAdminSnapshot({
      search: appliedSearch,
      page,
      limit: 12,
    });
  }, [appliedSearch, page, refreshTick]);

  const overview: AdminOverviewDTO = snapshot.overview;
  const users: AdminUserListItem[] = snapshot.users;
  const pagination = snapshot.pagination;
  const recentActivity: AdminActivityEventDTO[] = snapshot.recentActivity;

  const triggerRefresh = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  // Poll every 30s while tab is visible so Online / Offline presence stays accurate
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        triggerRefresh();
      }
    }, 30_000);
    return () => window.clearInterval(id);
  }, [triggerRefresh]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setAppliedSearch('');
    setPage(1);
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-700 dark:text-violet-300 text-xs font-semibold mb-2">
            <Shield className="w-3.5 h-3.5" />
            <span>Development Demo Admin View</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Admin Dashboard
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Inspect user accounts, login history, last active timestamps, and completed practice sessions recorded in this browser.
          </p>
        </div>

        <button
          type="button"
          onClick={triggerRefresh}
          className="inline-flex items-center gap-2 self-start sm:self-auto px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-200 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Honest Local-Only & Dev-Admin Security Notice */}
      <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 flex items-start gap-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
        <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
        <div className="space-y-1 leading-relaxed">
          <p className="font-bold">
            Local Browser Scope &amp; Development-Only Admin Access Notice
          </p>
          <p className="opacity-90">
            Because this portfolio demo uses client-only Firebase Authentication without a backend
            database, this table displays only demo accounts and activity recorded in{' '}
            <strong>this browser&apos;s localStorage</strong>—it does not represent users on other
            browsers or devices. Admin access is controlled by development configuration (
            <code className="font-mono">VITE_DEV_ADMIN_EMAIL</code>) and is{' '}
            <strong>not secure for a publicly deployed multi-user admin dashboard</strong> without
            server-verified Firebase Custom Claims and a backend database.
          </p>
        </div>
      </div>

      {/* 5 Overview KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <span>Local Users</span>
            <Users className="w-4 h-4 text-violet-500" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums">
            {overview.totalUsers}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Recorded in this browser
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <span>Online Users</span>
            <Wifi className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {overview.onlineUsers}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Heartbeat within 2 min
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <span>Offline Users</span>
            <WifiOff className="w-4 h-4 text-slate-400" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-700 dark:text-slate-300 tabular-nums">
            {overview.offlineUsers}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Heartbeat &gt; 2 min ago
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <span>New Today</span>
            <UserPlus className="w-4 h-4 text-amber-500" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums">
            {overview.newRegistrationsToday}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <span>Sessions</span>
            <Activity className="w-4 h-4 text-cyan-500" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums">
            {overview.totalCompletedSessions}
          </p>
        </div>
      </div>

      {/* Locally Recorded User Metadata Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Local Registered Users ({pagination.total})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Non-sensitive account metadata &amp; login history recorded in this browser.
            </p>
          </div>

          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search name or email..."
                aria-label="Search users"
                className="w-full pl-10 pr-8 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
              {(searchInput || appliedSearch) && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-violet-600 text-white text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              Search
            </button>
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-5 font-semibold">Name</th>
                <th className="py-3.5 px-4 font-semibold">Email</th>
                <th className="py-3.5 px-4 font-semibold">Registered</th>
                <th className="py-3.5 px-4 font-semibold">Login History</th>
                <th className="py-3.5 px-4 font-semibold">Last Active</th>
                <th className="py-3.5 px-4 font-semibold">Sessions</th>
                <th className="py-3.5 px-5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    No registered users recorded in this browser yet.
                  </td>
                </tr>
              ) : (
                users.map((item) => {
                  const presenceMeta = getPresenceBadgeMeta(item.presence);
                  const loginCount = item.loginHistory?.length ?? (item.lastLoginAt ? 1 : 0);

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-5 font-semibold text-slate-900 dark:text-white">
                        {item.name}
                      </td>

                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                        {item.email}
                      </td>

                      <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400">
                        <div className="inline-flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>{formatDate(item.createdAt)}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400">
                        <div className="font-medium text-slate-700 dark:text-slate-300">
                          {formatRelativeTime(item.lastLoginAt)}
                        </div>
                        <div className="text-[11px] opacity-80">
                          {loginCount} login{loginCount === 1 ? '' : 's'}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400">
                        <div className="inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{formatRelativeTime(item.lastActiveAt)}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-xs font-mono font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                        {item.learningSummary.totalPracticeSessions}
                      </td>

                      <td className="py-3.5 px-5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${presenceMeta.pillClass}`}
                        >
                          <span className={`w-2 h-2 rounded-full ${presenceMeta.dotClass}`} />
                          <span>{presenceMeta.label}</span>
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Simple Pagination */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
          <span>
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <div className="inline-flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
              aria-label="Previous users page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
              aria-label="Next users page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Recent Local Activity */}
      <div className="rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Recent Browser Activity
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Latest registrations, logins, and completed sessions stored locally in this browser.
          </p>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {recentActivity.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No local activity recorded yet.
            </div>
          ) : (
            recentActivity.map((ev) => (
              <div
                key={ev.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {ev.user.name}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    ({ev.user.email})
                  </span>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                    {formatEventDescription(ev)}
                  </span>
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {formatRelativeTime(ev.timestamp)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
