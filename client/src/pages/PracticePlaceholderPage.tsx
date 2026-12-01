import React, { useMemo, useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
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
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { StatCard } from '../components/common/StatCard';
import { ThemeToggle } from '../components/common/ThemeToggle';
import {
  clearSessionHistory,
  getDashboardAnalytics,
} from '../services/sessionHistoryService';
import {
  loadLearnerProfile,
  saveLearnerProfile,
} from '../services/userProfileService';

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
  const path = location.pathname;

  const [profile, setProfile] = useState(() => loadLearnerProfile());
  const [nameInput, setNameInput] = useState(profile.name);
  const [emailInput, setEmailInput] = useState(profile.email);
  const [goalInput, setGoalInput] = useState(profile.dailyGoalMinutes);
  const [targetWpmInput, setTargetWpmInput] = useState(profile.targetWpm);
  const [savedToast, setSavedToast] = useState(false);
  const [historyVersion, setHistoryVersion] = useState(0);

  const analytics = useMemo(() => {
    void historyVersion;
    return getDashboardAnalytics(profile.dailyGoalMinutes);
  }, [profile.dailyGoalMinutes, historyVersion]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = saveLearnerProfile({
      name: nameInput.trim() || 'Learner',
      email: emailInput.trim(),
      dailyGoalMinutes: Number(goalInput) || 15,
      targetWpm: Number(targetWpmInput) || 60,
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
              Every completed lesson is stored locally with deterministic Gross/Net WPM and word accuracy.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {hasSessions && (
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
            <Badge variant="neutral" size="sm" className="mb-2">
              Local Workspace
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
              Manage your local workspace preferences, daily listening target, and interface appearance.
            </p>
          </div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Dashboard
          </Link>
        </div>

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
                  Email (Optional)
                </label>
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-zinc-50 dark:bg-surface-dark border border-zinc-200 dark:border-white/[0.1] text-zinc-950 dark:text-white focus:border-brand-500 focus:outline-none"
                />
              </div>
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

            <div className="pt-2 flex items-center justify-between gap-4">
              {savedToast ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <Check className="w-4 h-4" /> Preferences saved locally
                </span>
              ) : (
                <span className="text-xs text-zinc-400">Stored in browser localStorage</span>
              )}

              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition-colors"
              >
                Save Preferences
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
