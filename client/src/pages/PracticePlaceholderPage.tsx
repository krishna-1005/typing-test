import React, { useMemo, useState } from 'react';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  Headphones,
  BookOpen,
  Award,
  Trophy,
  BarChart3,
  Bot,
  Mic,
  Settings as SettingsIcon,
  User,
  Trash2,
  Check,
  Video,
  ArrowLeft,
  Clock,
  Target,
  Zap,
  Shield,
  LogOut,
  Loader2,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { StatCard } from '../components/common/StatCard';
import { ThemeToggle } from '../components/common/ThemeToggle';
import {
  clearSessionHistory,
  computeDashboardAnalyticsFromSessions,
  getDashboardAnalytics,
  serverSessionsToStored,
} from '../services/sessionHistoryService';
import {
  loadLearnerProfile,
  saveLearnerProfile,
} from '../services/userProfileService';
import { useAuth } from '../context/AuthContext';

interface FutureModuleInfo {
  title: string;
  subtitle: string;
  phase: string;
  icon: React.ElementType;
  description: string;
  highlights: string[];
}

const UPCOMING_MODULES: Record<string, FutureModuleInfo> = {
  '/practice/listening': {
    title: 'Listening Comprehension',
    subtitle: 'Accent & Dialogue Training',
    phase: 'Upcoming Module',
    icon: Headphones,
    description:
      'Focused aural comprehension exercises spanning varied regional accents, fill-in-the-blank audio passages, and blind dictation.',
    highlights: [
      'Multi-accent conversational prompts',
      'Gap-fill listening drills synced with waveform replay',
      'Adaptive playback pace without pitch distortion',
    ],
  },
  '/vocabulary': {
    title: 'Vocabulary Vault',
    subtitle: 'Contextual Spaced Repetition',
    phase: 'Upcoming Module',
    icon: BookOpen,
    description:
      'Bookmark challenging words flagged directly from your video practice diffs and review them with spaced repetition.',
    highlights: [
      'Direct capture from missed transcript words',
      'Context sentences linked back to exact video timestamps',
      'Spaced recall intervals grounded in actual error history',
    ],
  },
  '/challenges': {
    title: 'Focused Challenges',
    subtitle: 'Timed Dictation Sprints',
    phase: 'Upcoming Module',
    icon: Award,
    description:
      'Structured short-clip listening milestones calibrated to test speed under strict word precision.',
    highlights: [
      'Single-pass listening challenges',
      'Speed progression ladders (40 -> 80+ WPM)',
      'Zero inflated badge clutter',
    ],
  },
  '/leaderboard': {
    title: 'Peer Benchmarks',
    subtitle: 'Cohort Practice Standings',
    phase: 'Upcoming Module',
    icon: Trophy,
    description:
      'Optional community benchmarks comparing verified listening typing speed across curated English lessons.',
    highlights: [
      'Accuracy-weighted WPM rankings',
      'Private study groups & classrooms',
      'Verified lesson completion hashes',
    ],
  },
  '/tutor': {
    title: 'AI Pronunciation & Grammar Notes',
    subtitle: 'Context Breakdown Assistant',
    phase: 'Upcoming Module',
    icon: Bot,
    description:
      'Ask questions about idioms, connected speech reductions, or phrasing differences right from a paused video timestamp.',
    highlights: [
      'Inspect colloquial reductions (e.g. gonna / wanna)',
      'Phrase-by-phrase grammar explanations',
      'Strict separation from objective WPM calculations',
    ],
  },
  '/speaking': {
    title: 'Shadowing Studio',
    subtitle: 'Listen-and-Repeat Practice',
    phase: 'Upcoming Module',
    icon: Mic,
    description:
      'Mirror native pacing immediately after each Smart Sentence clip using phrase-loop audio timing.',
    highlights: [
      'Side-by-side cadence matching',
      'Automatic phrase looping intervals',
      'Built on the same PlaybackRange audio timeline',
    ],
  },
};

export const PracticePlaceholderPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const path = location.pathname;
  const {
    user,
    isAuthenticated,
    isAdmin,
    learningData,
    sessions: serverSessions,
    updateProfile,
    logout,
  } = useAuth();

  const [profile, setProfile] = useState(() => loadLearnerProfile());
  const [nameDraft, setNameDraft] = useState<string | undefined>(undefined);
  const [emailDraft, setEmailDraft] = useState<string | undefined>(undefined);
  const [avatarDraft, setAvatarDraft] = useState<string | undefined>(undefined);
  const [goalDraft, setGoalDraft] = useState<number | undefined>(undefined);
  const [targetWpmDraft, setTargetWpmDraft] = useState<number | undefined>(undefined);

  const nameInput = nameDraft ?? (isAuthenticated && user ? user.name : profile.name);
  const emailInput = emailDraft ?? (isAuthenticated && user ? user.email : profile.email);
  const avatarInput = avatarDraft ?? (isAuthenticated && user ? user.avatar || '' : '');
  const goalInput =
    goalDraft ?? (isAuthenticated && learningData ? learningData.preferences.dailyGoalMinutes : profile.dailyGoalMinutes);
  const targetWpmInput =
    targetWpmDraft ?? (isAuthenticated && learningData ? learningData.preferences.targetWpm : profile.targetWpm);

  const setNameInput = setNameDraft;
  const setEmailInput = setEmailDraft;
  const setAvatarInput = setAvatarDraft;
  const setGoalInput = setGoalDraft;
  const setTargetWpmInput = setTargetWpmDraft;

  const [savedToast, setSavedToast] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [historyVersion, setHistoryVersion] = useState(0);

  const analytics = useMemo(() => {
    void historyVersion;
    if (isAuthenticated && learningData) {
      const base = computeDashboardAnalyticsFromSessions(
        serverSessionsToStored(serverSessions),
        learningData.preferences.dailyGoalMinutes || 15
      );
      return {
        ...base,
        totalSessions: Math.max(base.totalSessions, learningData.totalPracticeSessions),
        totalSentencesCompleted: Math.max(
          base.totalSentencesCompleted,
          learningData.totalSentencesCompleted
        ),
        averageWpm:
          learningData.totalPracticeSessions > 0 ? learningData.averageWpm : base.averageWpm,
        bestWpm: learningData.totalPracticeSessions > 0 ? learningData.bestWpm : base.bestWpm,
        averageAccuracy:
          learningData.averageAccuracy !== null
            ? learningData.averageAccuracy
            : base.averageAccuracy,
      };
    }
    return getDashboardAnalytics(profile.dailyGoalMinutes);
  }, [isAuthenticated, learningData, serverSessions, profile.dailyGoalMinutes, historyVersion]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = nameInput.trim();
    if (trimmedName.length < 2) {
      setFormError('Display name must be at least 2 characters.');
      return;
    }

    const parsedGoal = Number(goalInput);
    if (!Number.isFinite(parsedGoal) || parsedGoal < 5 || parsedGoal > 180) {
      setFormError('Daily goal must be between 5 and 180 minutes.');
      return;
    }
    const parsedWpm = Number(targetWpmInput);
    if (!Number.isFinite(parsedWpm) || parsedWpm < 20 || parsedWpm > 180) {
      setFormError('Target speed must be between 20 and 180 WPM.');
      return;
    }

    const trimmedAvatar = avatarInput.trim();
    if (trimmedAvatar && !/^https?:\/\//i.test(trimmedAvatar)) {
      setFormError('Avatar URL must start with http:// or https://');
      return;
    }

    if (isAuthenticated && user) {
      setFormError(null);
      setSavingProfile(true);
      try {
        await updateProfile({
          name: trimmedName,
          avatar: trimmedAvatar || undefined,
          preferences: {
            dailyGoalMinutes: Math.round(parsedGoal),
            targetWpm: Math.round(parsedWpm),
          },
        });
        setSavedToast(true);
        setTimeout(() => setSavedToast(false), 2500);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Unable to update account settings.');
      } finally {
        setSavingProfile(false);
      }
      return;
    }

    const trimmedEmail = emailInput.trim();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError('Please enter a valid email address or leave it empty.');
      return;
    }

    setFormError(null);
    const updated = saveLearnerProfile({
      name: trimmedName || 'Learner',
      email: trimmedEmail,
      dailyGoalMinutes: Math.round(parsedGoal),
      targetWpm: Math.round(parsedWpm),
      isSignedIn: true,
    });
    setProfile(updated);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  const handleClearHistory = () => {
    clearSessionHistory();
    setHistoryVersion((v) => v + 1);
  };

  // Dedicated Live Analytics Page (/analytics)
  if (path === '/analytics') {
    const hasSessions = analytics.totalSessions > 0;
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <Badge variant="brand" size="sm" className="mb-2">
              Performance Analytics
            </Badge>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
              Session History & Metrics
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              {isAuthenticated
                ? 'Stored locally in this browser for your signed-in account with deterministic Gross/Net WPM and word accuracy.'
                : 'Every completed lesson is stored locally with deterministic Gross/Net WPM and word accuracy.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {hasSessions && !isAuthenticated && (
              <button
                type="button"
                onClick={handleClearHistory}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-white/[0.1] text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:border-rose-500/40 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Reset History
              </button>
            )}
            <Link
              to="/practice/video"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition-colors"
            >
              <Video className="w-3.5 h-3.5" />
              Practice Studio
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label="Completed Sessions"
            value={analytics.totalSessions}
            icon={BarChart3}
            subtext={`${analytics.totalSentencesCompleted} phrases typed`}
          />
          <StatCard
            label="Average Speed"
            value={analytics.averageWpm !== null ? `${analytics.averageWpm} WPM` : '—'}
            icon={Zap}
            subtext={analytics.bestWpm !== null ? `Peak: ${analytics.bestWpm} WPM` : 'No runs yet'}
          />
          <StatCard
            label="Average Accuracy"
            value={analytics.averageAccuracy !== null ? `${analytics.averageAccuracy}%` : '—'}
            icon={Target}
            iconColor="text-emerald-600 dark:text-emerald-400"
            iconBg="bg-emerald-500/10"
            subtext="Strict word precision"
          />
        </div>

        {hasSessions ? (
          <>
            <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-6 border border-zinc-200/80 dark:border-white/[0.08]">
              <h2 className="text-base font-bold text-zinc-950 dark:text-white mb-4">
                Daily Speed & Accuracy Breakdown
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.dailyChart} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(161,161,170,0.16)" vertical={false} />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#71717a' }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#71717a' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#16161e',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: '12px',
                        color: '#f4f4f5',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="wpm" name="Average WPM" fill="#7c3aed" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="accuracy" name="Accuracy %" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-6 border border-zinc-200/80 dark:border-white/[0.08]">
              <h2 className="text-base font-bold text-zinc-950 dark:text-white mb-4">
                Session Log
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200/80 dark:border-white/[0.07] text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      <th className="py-2.5 pr-4">Lesson</th>
                      <th className="py-2.5 px-3">Mode</th>
                      <th className="py-2.5 px-3 text-right">WPM</th>
                      <th className="py-2.5 px-3 text-right">Accuracy</th>
                      <th className="py-2.5 px-3 text-right">Duration</th>
                      <th className="py-2.5 pl-3 text-right">XP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/60 dark:divide-white/[0.05]">
                    {analytics.recentSessions.map((s) => (
                      <tr key={s.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.02]">
                        <td className="py-3 pr-4 font-medium text-zinc-900 dark:text-zinc-100">
                          {s.lessonTitle}
                        </td>
                        <td className="py-3 px-3 text-xs text-zinc-500 dark:text-zinc-400 capitalize">
                          {s.listeningMode === 'continuous' ? 'Continuous' : 'Smart Sentence'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums">
                          {Math.round(s.overallMetrics.wpm)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {s.overallMetrics.accuracy !== null
                            ? `${s.overallMetrics.accuracy.toFixed(1)}%`
                            : '—'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-zinc-500 tabular-nums">
                          {Math.round(s.overallMetrics.elapsedSeconds)}s
                        </td>
                        <td className="py-3 pl-3 text-right font-mono text-brand-600 dark:text-brand-400 tabular-nums">
                          +{s.xpEarned}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : (
          <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-white/[0.1] bg-white/60 dark:bg-surface-cardDark/60 p-12 text-center space-y-3">
            <Clock className="w-8 h-8 text-zinc-400 mx-auto" />
            <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
              No analytics recorded yet
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
              Finish any video listening lesson to populate real daily speed charts, accuracy breakdowns, and personal bests.
            </p>
            <Link
              to="/practice/video"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition-colors"
            >
              Launch Video Typing Studio
            </Link>
          </div>
        )}
      </div>
    );
  }

  // Dedicated Profile & Settings Page (/profile or /settings)
  if (path === '/profile' || path === '/settings') {
    const isSettings = path === '/settings';
    return (
      <div className="max-w-3xl space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <Badge variant={isAuthenticated ? 'brand' : 'neutral'} size="sm" className="mb-2">
              {isAuthenticated ? 'Authenticated Account' : 'Local Guest Workspace'}
            </Badge>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white flex items-center gap-2.5">
              {isSettings ? (
                <SettingsIcon className="w-6 h-6 text-brand-500" />
              ) : (
                <User className="w-6 h-6 text-brand-500" />
              )}
              <span>{isSettings ? 'Workspace Settings' : 'Learner Profile'}</span>
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              {isAuthenticated
                ? 'Manage your VocaLearn profile details, daily listening target, and interface appearance.'
                : 'Manage your local workspace preferences, daily listening target, and interface appearance.'}
            </p>
          </div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Dashboard
          </Link>
        </div>

        {isAuthenticated && user ? (
          <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-5 border border-zinc-200/80 dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-2xl object-cover border border-zinc-200 dark:border-white/10"
                />
              ) : (
                <div className="w-12 h-12 rounded-2xl bg-brand-600/15 text-brand-700 dark:text-brand-300 flex items-center justify-center font-bold text-lg uppercase">
                  {user.name.slice(0, 1)}
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-zinc-950 dark:text-white">{user.name}</span>
                  <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded-full bg-brand-500/10 text-brand-700 dark:text-brand-300">
                    {user.role}
                  </span>
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{user.email}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isAdmin && (
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-violet-500/30 bg-violet-500/10 text-xs font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-500/20"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>Admin Panel</span>
                </Link>
              )}
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  navigate('/', { replace: true });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-violet-50 dark:bg-violet-500/10 rounded-2xl p-4 border border-violet-200 dark:border-violet-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-violet-900 dark:text-violet-200">
              Sign in or register via Firebase Authentication to track per-account demo stats and activity in this browser.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                to="/login"
                className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-violet-300 dark:border-violet-500/30 text-xs font-semibold text-violet-700 dark:text-violet-300"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="px-3.5 py-1.5 rounded-xl bg-violet-600 text-white text-xs font-semibold hover:bg-violet-500"
              >
                Get Started
              </Link>
            </div>
          </div>
        )}

        <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-6 border border-zinc-200/80 dark:border-white/[0.08] space-y-6">
          <div className="flex items-center justify-between pb-5 border-b border-zinc-200/70 dark:border-white/[0.07]">
            <div>
              <h2 className="text-sm font-bold text-zinc-950 dark:text-white">Theme Appearance</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Switch seamlessly between Obsidian Dark and Studio Ivory Light themes.
              </p>
            </div>
            <ThemeToggle />
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Display Name
                </label>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-zinc-50 dark:bg-surface-dark border border-zinc-200 dark:border-white/[0.1] text-zinc-950 dark:text-white focus:border-brand-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  {isAuthenticated ? 'Account Email' : 'Email (Optional)'}
                </label>
                <input
                  type="email"
                  value={emailInput}
                  disabled={isAuthenticated}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-zinc-50 dark:bg-surface-dark border border-zinc-200 dark:border-white/[0.1] text-zinc-950 dark:text-white disabled:opacity-60 focus:border-brand-500 focus:outline-none"
                />
              </div>
              {isAuthenticated && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Avatar Image URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={avatarInput}
                    onChange={(e) => setAvatarInput(e.target.value)}
                    placeholder="https://example.com/avatar.png"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-zinc-50 dark:bg-surface-dark border border-zinc-200 dark:border-white/[0.1] text-zinc-950 dark:text-white focus:border-brand-500 focus:outline-none"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Daily Goal (Minutes)
                </label>
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={goalInput}
                  onChange={(e) => setGoalInput(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl bg-zinc-50 dark:bg-surface-dark border border-zinc-200 dark:border-white/[0.1] text-zinc-950 dark:text-white focus:border-brand-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Target Speed (WPM)
                </label>
                <input
                  type="number"
                  min={20}
                  max={180}
                  value={targetWpmInput}
                  onChange={(e) => setTargetWpmInput(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl bg-zinc-50 dark:bg-surface-dark border border-zinc-200 dark:border-white/[0.1] text-zinc-950 dark:text-white focus:border-brand-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
              {formError ? (
                <span role="alert" className="text-xs font-medium text-rose-500">
                  {formError}
                </span>
              ) : savedToast ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <Check className="w-4 h-4" />
                  {isAuthenticated
                    ? 'Account preferences saved locally'
                    : 'Preferences saved locally'}
                </span>
              ) : (
                <span className="text-xs text-zinc-400">
                  {isAuthenticated
                    ? 'Saved in this browser for your Firebase account'
                    : 'Stored in browser localStorage'}
                </span>
              )}

              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors"
              >
                {savingProfile && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save Preferences</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // Roadmap / Upcoming Modules View
  const moduleConfig = UPCOMING_MODULES[path] || UPCOMING_MODULES['/practice/listening'];
  const Icon = moduleConfig.icon;

  return (
    <div className="max-w-3xl space-y-6">
      <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-6 sm:p-8 border border-zinc-200/80 dark:border-white/[0.08] shadow-studio dark:shadow-studio-dark space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-zinc-200/70 dark:border-white/[0.07]">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-2xl bg-brand-500/10 border border-brand-500/20 text-brand-600 dark:text-brand-400">
              <Icon className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-400">
                  {moduleConfig.subtitle}
                </span>
                <Badge variant="neutral" size="sm">
                  {moduleConfig.phase}
                </Badge>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-zinc-950 dark:text-white mt-0.5">
                {moduleConfig.title}
              </h1>
            </div>
          </div>

          <Link
            to="/practice/video"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition-colors shrink-0"
          >
            <Video className="w-3.5 h-3.5" />
            Open Active Studio
          </Link>
        </div>

        <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
          {moduleConfig.description}
        </p>

        <div className="space-y-2.5 pt-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Planned Architecture Scope
          </h2>
          <ul className="space-y-2">
            {moduleConfig.highlights.map((item) => (
              <li
                key={item}
                className="flex items-center gap-2.5 text-sm text-zinc-700 dark:text-zinc-300"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-brand-500 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
