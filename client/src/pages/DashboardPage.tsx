import React, { useEffect, useState, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  Flame,
  Zap,
  Target,
  Clock,
  ArrowRight,
  Video,
  Upload,
  CheckCircle2,
  Server,
  ChevronDown,
  ChevronUp,
  Play,
  BarChart3,
  BookOpen,
  ShieldAlert,
  Award,
  Sparkles,
  X,
} from 'lucide-react';
import { StatCard } from '../components/common/StatCard';
import { Badge } from '../components/common/Badge';
import { healthService } from '../services/healthService';
import type { ApiHealthResponse } from '../types';
import {
  computeDashboardAnalyticsFromSessions,
  getDashboardAnalytics,
  serverSessionsToStored,
} from '../services/sessionHistoryService';
import { loadLearnerProfile } from '../services/userProfileService';
import { useAuth } from '../context/AuthContext';
import { defaultLessons } from '../features/video-typing/data/lessonRegistry';

function readCompletedLessonIds(): string[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem('vocalearn_completed_video_lessons');
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function formatPracticeTime(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0m';
  const totalMinutes = Math.round(totalSeconds / 60);
  if (totalMinutes < 60) return `${Math.max(1, totalMinutes)}m`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recent';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export const DashboardPage: React.FC = () => {
  const {
    user,
    isAuthenticated,
    learningData,
    sessions: serverSessions,
    migrationNotice,
    dismissMigrationNotice,
  } = useAuth();
  const location = useLocation();
  const accessDeniedNotice = (location.state as { accessDeniedNotice?: string } | null)
    ?.accessDeniedNotice;

  const [health, setHealth] = useState<ApiHealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [loadingHealth, setLoadingHealth] = useState<boolean>(true);
  const [showDiagnostics, setShowDiagnostics] = useState(false);

  const profile = useMemo(() => loadLearnerProfile(), []);
  const analytics = useMemo(() => {
    if (isAuthenticated && learningData) {
      const stored = serverSessionsToStored(serverSessions);
      const base = computeDashboardAnalyticsFromSessions(
        stored,
        learningData.preferences.dailyGoalMinutes || 15
      );
      return {
        ...base,
        totalSessions: Math.max(base.totalSessions, learningData.totalPracticeSessions),
        totalSentencesCompleted: Math.max(
          base.totalSentencesCompleted,
          learningData.totalSentencesCompleted
        ),
        totalPracticeSeconds: Math.max(
          base.totalPracticeSeconds,
          learningData.totalPracticeSeconds
        ),
        averageWpm:
          learningData.totalPracticeSessions > 0 ? learningData.averageWpm : base.averageWpm,
        bestWpm: learningData.totalPracticeSessions > 0 ? learningData.bestWpm : base.bestWpm,
        averageAccuracy:
          learningData.averageAccuracy !== null
            ? learningData.averageAccuracy
            : base.averageAccuracy,
        totalXp: Math.max(base.totalXp, learningData.totalXp),
        streakDays: Math.max(base.streakDays, learningData.currentStreak),
      };
    }
    return getDashboardAnalytics(profile.dailyGoalMinutes);
  }, [isAuthenticated, learningData, serverSessions, profile.dailyGoalMinutes]);

  const completedIds = useMemo(
    () =>
      isAuthenticated && learningData
        ? learningData.completedLessonIds
        : readCompletedLessonIds(),
    [isAuthenticated, learningData]
  );
  const recommendedLesson = useMemo(() => {
    const nextUnfinished = defaultLessons.find((l) => !completedIds.includes(l.id));
    return nextUnfinished || defaultLessons[0];
  }, [completedIds]);

  const fetchHealth = async () => {
    setLoadingHealth(true);
    setHealthError(null);
    try {
      const data = await healthService.getHealth();
      setHealth(data);
    } catch {
      setHealthError('Backend engine unreachable');
    } finally {
      setLoadingHealth(false);
    }
  };

  useEffect(() => {
    fetchHealth();
  }, []);

  const hasSessions = analytics.totalSessions > 0;
  const dailyGoalPct = Math.min(
    100,
    Math.round((analytics.todayMinutes / Math.max(1, analytics.dailyGoalMinutes)) * 100)
  );

  const wpmChangeLabel =
    analytics.wpmDeltaVsPrevious !== null && analytics.wpmDeltaVsPrevious !== 0
      ? `${analytics.wpmDeltaVsPrevious > 0 ? '+' : ''}${analytics.wpmDeltaVsPrevious} WPM`
      : undefined;

  const accuracyChangeLabel =
    analytics.accuracyDeltaVsPrevious !== null && analytics.accuracyDeltaVsPrevious !== 0
      ? `${analytics.accuracyDeltaVsPrevious > 0 ? '+' : ''}${analytics.accuracyDeltaVsPrevious}%`
      : undefined;

  return (
    <div className="space-y-8">
      {accessDeniedNotice && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 flex items-center gap-3 text-sm text-amber-800 dark:text-amber-300"
        >
          <ShieldAlert className="w-5 h-5 shrink-0" />
          <span>{accessDeniedNotice}</span>
        </div>
      )}

      {migrationNotice && (
        <div className="p-4 rounded-2xl bg-violet-50 dark:bg-violet-500/10 border border-violet-200 dark:border-violet-500/30 flex items-center justify-between gap-3 text-sm text-violet-800 dark:text-violet-300">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{migrationNotice}</span>
          </div>
          <button
            type="button"
            onClick={dismissMigrationNotice}
            aria-label="Dismiss sync notice"
            className="p-1 hover:opacity-75"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Studio Welcome Header & Daily Listening Goal */}
      <section className="rounded-2xl bg-white dark:bg-surface-cardDark border border-zinc-200/80 dark:border-white/[0.08] p-6 sm:p-8 shadow-studio dark:shadow-studio-dark">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2.5">
              <Badge variant="brand" size="sm">
                {isAuthenticated ? 'Firebase Demo Account' : 'Guest Practice Workspace'}
              </Badge>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                {completedIds.length} of {defaultLessons.length} curated lessons completed
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
              {isAuthenticated && user
                ? `Welcome back, ${user.name}`
                : profile.isSignedIn
                  ? `Welcome back, ${profile.name}`
                  : 'Your Listening & Typing Studio'}
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {hasSessions
                ? 'Review your real listening dictation velocity, streak consistency, and jump into your next curated phrase lesson.'
                : 'Complete your first Smart Sentence or Continuous Listening lesson to begin recording real speed, accuracy, and streak analytics.'}
            </p>
          </div>

          {/* Daily Goal Progress Ring / Meter + Primary CTA */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 shrink-0">
            <div className="px-4 py-3 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/[0.08] min-w-[200px]">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-semibold text-zinc-600 dark:text-zinc-300">
                  Daily Listening Goal
                </span>
                <span className="font-mono font-semibold text-brand-600 dark:text-brand-400 tabular-nums">
                  {analytics.todayMinutes}/{analytics.dailyGoalMinutes}m
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full rounded-full bg-brand-600 dark:bg-brand-500 transition-all duration-300"
                  style={{ width: `${dailyGoalPct}%` }}
                />
              </div>
            </div>

            <Link
              to="/practice/video"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold shadow-sm transition-all"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{hasSessions ? 'Continue Practice' : 'Start First Lesson'}</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Real KPI Metric Row */}
      <section aria-label="Performance metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Average Speed"
          value={analytics.averageWpm !== null ? `${analytics.averageWpm} WPM` : '—'}
          change={wpmChangeLabel}
          isPositive={(analytics.wpmDeltaVsPrevious ?? 0) >= 0}
          icon={Zap}
          subtext={
            analytics.bestWpm !== null
              ? `Personal best: ${analytics.bestWpm} WPM`
              : 'Measured on completed sessions'
          }
        />

        <StatCard
          label="Average Accuracy"
          value={analytics.averageAccuracy !== null ? `${analytics.averageAccuracy}%` : '—'}
          change={accuracyChangeLabel}
          isPositive={(analytics.accuracyDeltaVsPrevious ?? 0) >= 0}
          icon={Target}
          iconColor="text-emerald-600 dark:text-emerald-400"
          iconBg="bg-emerald-500/10"
          subtext={
            hasSessions
              ? `${analytics.totalSentencesCompleted} phrases verified`
              : 'Spelling precision after normalization'
          }
        />

        <StatCard
          label="Practice Time"
          value={formatPracticeTime(analytics.totalPracticeSeconds)}
          icon={Clock}
          iconColor="text-sky-600 dark:text-sky-400"
          iconBg="bg-sky-500/10"
          subtext={`${analytics.totalSessions} completed ${analytics.totalSessions === 1 ? 'session' : 'sessions'}`}
        />

        <StatCard
          label="Active Streak"
          value={`${analytics.streakDays} ${analytics.streakDays === 1 ? 'Day' : 'Days'}`}
          icon={Flame}
          iconColor="text-amber-600 dark:text-amber-400"
          iconBg="bg-amber-500/10"
          subtext={`${analytics.totalXp.toLocaleString()} XP total earned`}
        />
      </section>

      {/* Main Content Split: Velocity Chart / Empty State + Recommended Next */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Real Trend Chart or Honest Empty State */}
        <section className="lg:col-span-8 bg-white dark:bg-surface-cardDark rounded-2xl p-6 border border-zinc-200/80 dark:border-white/[0.08] shadow-studio dark:shadow-studio-dark flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="text-base font-bold tracking-tight text-zinc-950 dark:text-white">
                Dictation Velocity Trend
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {hasSessions
                  ? 'Recorded daily WPM averages from your completed listening sessions'
                  : 'Appears automatically once you finish your first video typing session'}
              </p>
            </div>
            {hasSessions && (
              <Link
                to="/analytics"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
              >
                Full analytics <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          {hasSessions ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={analytics.dailyChart}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="vlWpmGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(161, 161, 170, 0.16)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#71717a' }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#71717a' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#16161e',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '12px',
                      color: '#f4f4f5',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="wpm"
                    name="WPM"
                    stroke="#8b5cf6"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#vlWpmGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 rounded-xl border border-dashed border-zinc-200 dark:border-white/[0.1] bg-zinc-50/70 dark:bg-white/[0.015] flex flex-col items-center justify-center text-center px-6">
              <div className="w-11 h-11 rounded-2xl bg-brand-500/10 border border-brand-500/20 flex items-center justify-center text-brand-600 dark:text-brand-400 mb-3">
                <BarChart3 className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                No recorded sessions yet
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mt-1 leading-relaxed">
                Complete a lesson in Smart Sentence or Continuous Listening mode to unlock real WPM progression and accuracy trends.
              </p>
              <Link
                to="/practice/video"
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition-colors"
              >
                <Video className="w-3.5 h-3.5" />
                Open Video Practice
              </Link>
            </div>
          )}
        </section>

        {/* Right: Recommended Next Activity + Quick Actions */}
        <aside className="lg:col-span-4 flex flex-col gap-5">
          {recommendedLesson && (
            <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-6 border border-zinc-200/80 dark:border-white/[0.08] shadow-studio dark:shadow-studio-dark space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-brand-600 dark:text-brand-400">
                  Recommended Next
                </span>
                <span className="text-[11px] font-mono text-zinc-400 capitalize">
                  {recommendedLesson.difficulty}
                </span>
              </div>

              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-zinc-950 dark:text-white leading-snug">
                  {recommendedLesson.title}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                  {recommendedLesson.description}
                </p>
              </div>

              <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 pt-1">
                <span className="font-mono tabular-nums">
                  {recommendedLesson.segments.length} phrase clips
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Aligned
                </span>
              </div>

              <Link
                to="/practice/video"
                className="w-full py-2.5 px-4 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Practice Lesson Library
              </Link>
            </div>
          )}

          {/* Quick Studio Actions */}
          <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-5 border border-zinc-200/80 dark:border-white/[0.08] space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-zinc-500 dark:text-zinc-400 mb-3">
              Quick Actions
            </h3>

            <Link
              to="/practice/video?tab=upload"
              className="flex items-center justify-between p-3 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] hover:border-brand-500/40 hover:bg-zinc-50 dark:hover:bg-white/[0.03] transition-colors group"
            >
              <span className="flex items-center gap-3">
                <span className="p-2 rounded-lg bg-brand-500/10 text-brand-600 dark:text-brand-400">
                  <Upload className="w-4 h-4" />
                </span>
                <span>
                  <span className="block text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Upload Video Clip
                  </span>
                  <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
                    Transcribe with Gemini + FFmpeg
                  </span>
                </span>
              </span>
              <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-brand-500 transition-colors" />
            </Link>

            <Link
              to="/analytics"
              className="flex items-center justify-between p-3 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] hover:border-brand-500/40 hover:bg-zinc-50 dark:hover:bg-white/[0.03] transition-colors group"
            >
              <span className="flex items-center gap-3">
                <span className="p-2 rounded-lg bg-zinc-100 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300">
                  <BookOpen className="w-4 h-4" />
                </span>
                <span>
                  <span className="block text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Session Log & Review
                  </span>
                  <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
                    Inspect past WPM & accuracy runs
                  </span>
                </span>
              </span>
              <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-brand-500 transition-colors" />
            </Link>
          </div>

          {isAuthenticated && learningData && (
            <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-5 border border-zinc-200/80 dark:border-white/[0.08] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-brand-500" />
                  <span>Milestones & Badges</span>
                </h3>
                <span className="text-[11px] font-mono text-zinc-400">
                  Best streak: {learningData.longestStreak}d
                </span>
              </div>

              {learningData.achievements.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {learningData.achievements.map((ach) => (
                    <span
                      key={ach.id}
                      title={ach.description}
                      className="px-2.5 py-1 rounded-lg bg-brand-500/10 border border-brand-500/20 text-[11px] font-semibold text-brand-700 dark:text-brand-300"
                    >
                      {ach.title}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Complete lessons and hit accuracy targets to unlock account badges.
                </p>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Recent Practice Sessions (Only displayed when real sessions exist) */}
      {hasSessions && (
        <section className="bg-white dark:bg-surface-cardDark rounded-2xl p-6 border border-zinc-200/80 dark:border-white/[0.08] shadow-studio dark:shadow-studio-dark">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                Recent Practice Sessions
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {isAuthenticated
                  ? 'Saved locally in this browser for your signed-in Firebase account'
                  : 'Stored locally in your browser from finished video lessons'}
              </p>
            </div>
            <Link
              to="/analytics"
              className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
            >
              View all
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200/80 dark:border-white/[0.07] text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  <th className="py-2.5 pr-4">Lesson</th>
                  <th className="py-2.5 px-3">Mode</th>
                  <th className="py-2.5 px-3 text-right">Speed</th>
                  <th className="py-2.5 px-3 text-right">Accuracy</th>
                  <th className="py-2.5 pl-3 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/60 dark:divide-white/[0.05] text-sm">
                {analytics.recentSessions.map((session) => (
                  <tr
                    key={session.id}
                    className="hover:bg-zinc-50 dark:hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3 pr-4 font-medium text-zinc-900 dark:text-zinc-100 max-w-[260px] truncate">
                      {session.lessonTitle}
                    </td>
                    <td className="py-3 px-3">
                      <span className="text-xs px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 capitalize">
                        {session.listeningMode === 'continuous' ? 'Continuous' : 'Smart Sentence'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-zinc-900 dark:text-white tabular-nums">
                      {Math.round(session.overallMetrics.wpm)} WPM
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {session.overallMetrics.accuracy !== null
                        ? `${session.overallMetrics.accuracy.toFixed(1)}%`
                        : '—'}
                    </td>
                    <td className="py-3 pl-3 text-right text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {formatRelativeDate(session.completedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Compact Collapsible ASR Engine Diagnostics Footer Card */}
      <section className="bg-white/70 dark:bg-surface-cardDark/70 rounded-2xl border border-zinc-200/80 dark:border-white/[0.07] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowDiagnostics((prev) => !prev)}
          className="w-full px-5 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-zinc-50 dark:hover:bg-white/[0.02] transition-colors"
        >
          <div className="flex items-center gap-3">
            <Server className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
            <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              ASR & Audio Alignment Backend
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full ${
                health?.status === 'ok'
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : loadingHealth
                    ? 'bg-zinc-100 text-zinc-500 dark:bg-white/[0.06] dark:text-zinc-400'
                    : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  health?.status === 'ok' ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
              />
              {loadingHealth
                ? 'Checking...'
                : healthError
                  ? 'Disconnected'
                  : 'Connected'}
            </span>
          </div>
          {showDiagnostics ? (
            <ChevronUp className="w-4 h-4 text-zinc-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-zinc-400" />
          )}
        </button>

        {showDiagnostics && (
          <div className="px-5 pb-4 pt-1 border-t border-zinc-200/60 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
            <div className="flex flex-wrap gap-6 font-mono">
              <span>Service: {health?.service || 'vocalearn-server'}</span>
              <span>Uptime: {health ? `${Math.round(health.uptime)}s` : '—'}</span>
              <span>Env: {health?.environment || 'local'}</span>
            </div>
            <button
              type="button"
              onClick={fetchHealth}
              className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
            >
              Refresh health
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
