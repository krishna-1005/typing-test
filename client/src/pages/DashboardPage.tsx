import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Flame,
  Award,
  Zap,
  Target,
  Clock,
  BookOpen,
  ArrowRight,
  Server,
  Activity,
  Play,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  Video,
  Headphones,
} from 'lucide-react';
import { StatCard } from '../components/common/StatCard';
import { Badge } from '../components/common/Badge';
import { healthService } from '../services/healthService';
import type { ApiHealthResponse, ApiStatusResponse } from '../types';
import { useGuide } from '../context/GuideContext';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

const mockWeeklyProgress = [
  { day: 'Mon', wpm: 42, accuracy: 94, minutes: 20 },
  { day: 'Tue', wpm: 45, accuracy: 95, minutes: 25 },
  { day: 'Wed', wpm: 44, accuracy: 93, minutes: 15 },
  { day: 'Thu', wpm: 48, accuracy: 96, minutes: 30 },
  { day: 'Fri', wpm: 52, accuracy: 97, minutes: 35 },
  { day: 'Sat', wpm: 55, accuracy: 98, minutes: 40 },
  { day: 'Sun', wpm: 58, accuracy: 98, minutes: 45 },
];

export const DashboardPage: React.FC = () => {
  const { completeStep } = useGuide();
  const [health, setHealth] = useState<ApiHealthResponse | null>(null);
  const [status, setStatus] = useState<ApiStatusResponse | null>(null);
  const [latency, setLatency] = useState<number | null>(null);
  const [isPinging, setIsPinging] = useState(false);
  const [pingError, setPingError] = useState<string | null>(null);

  const testApiConnection = async () => {
    setIsPinging(true);
    setPingError(null);
    const start = performance.now();
    try {
      const [healthData, statusData] = await Promise.all([
        healthService.getHealth(),
        healthService.getStatus(),
      ]);
      const end = performance.now();
      setLatency(Math.round(end - start));
      setHealth(healthData);
      setStatus(statusData);
      completeStep('verify-api');
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to reach API server';
      setPingError(errorMsg);
      setLatency(null);
    } finally {
      setIsPinging(false);
    }
  };

  useEffect(() => {
    testApiConnection();
  }, []);

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Welcome SaaS Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-brand-900 via-indigo-900 to-slate-900 text-white p-6 sm:p-8 lg:p-10 shadow-xl border border-brand-800/40">
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-brand-500/20 text-brand-200 border border-brand-400/30 backdrop-blur-sm flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-brand-400" />
              SaaS Learning Operating System
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
              Phase 1 Verified
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight">
            Learn English. Listen Better. Type Faster.
          </h1>
          <p className="text-sm sm:text-base text-slate-300 font-normal leading-relaxed">
            Welcome to VocaLearn — combining video listening, real-time typing speed, vocabulary building, and comprehension into a unified mastery platform.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <Link
              to="/practice/video"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-semibold text-sm shadow-lg shadow-brand-600/30 transition-all hover:scale-102"
            >
              <Play className="w-4 h-4 fill-white" />
              Launch Module 1: Video Typing
            </Link>
            <Link
              to="/features"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-medium backdrop-blur-sm transition-all"
            >
              Explore All Modules
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Decorative background glow */}
        <div className="absolute right-0 top-0 -mr-16 -mt-16 w-80 h-80 rounded-full bg-brand-500/10 blur-3xl pointer-events-none" />
        <div className="absolute right-20 bottom-0 -mb-20 w-60 h-60 rounded-full bg-cyan-500/10 blur-2xl pointer-events-none" />
      </div>

      {/* Real-time Full-Stack API Diagnostic Card */}
      <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                Full-Stack Bridge Status
                <Badge variant={health?.status === 'healthy' ? 'success' : 'warning'}>
                  {health?.status === 'healthy' ? 'Operational' : 'Degraded'}
                </Badge>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Live verification of Express TypeScript backend API communication
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={testApiConnection}
              disabled={isPinging}
              type="button"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isPinging ? 'animate-spin' : ''}`} />
              {isPinging ? 'Testing...' : 'Ping Backend API'}
            </button>
          </div>
        </div>

        {/* Diagnostics metrics row */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Roundtrip Latency
            </span>
            <span className="text-lg font-bold font-mono text-slate-900 dark:text-white flex items-center gap-1">
              <Activity className="w-4 h-4 text-brand-500" />
              {latency !== null ? `${latency} ms` : '—'}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Backend Service
            </span>
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate block">
              {health?.service || 'Connecting...'}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Environment & Uptime
            </span>
            <span className="text-xs font-mono font-medium text-slate-700 dark:text-slate-300 block">
              {health ? `${health.environment} • ${Math.round(health.uptime)}s` : '—'}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Phase 3 Readiness
            </span>
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {status?.modules.videoTypingEngine.status === 'ready_for_phase3'
                ? 'Ready for Module 1'
                : 'Standby'}
            </span>
          </div>
        </div>

        {pingError && (
          <div className="mt-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
            <span className="font-bold">Error:</span> {pingError}. Make sure the backend server is running on port 5000.
          </div>
        )}
      </div>

      {/* User Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard
          label="Daily Streak"
          value="5 Days"
          change="+1 Day"
          isPositive={true}
          icon={Flame}
          iconColor="text-amber-500"
          iconBg="bg-amber-50 dark:bg-amber-950/60"
        />
        <StatCard
          label="Total XP"
          value="1,420"
          change="+150"
          isPositive={true}
          icon={Zap}
          iconColor="text-brand-500"
          iconBg="bg-brand-50 dark:bg-brand-950/60"
        />
        <StatCard
          label="User Level"
          value="Lvl 4"
          subtext="Scholar Tier"
          icon={Award}
          iconColor="text-purple-500"
          iconBg="bg-purple-50 dark:bg-purple-950/60"
        />
        <StatCard
          label="Avg Speed"
          value="58 WPM"
          change="+6 WPM"
          isPositive={true}
          icon={Zap}
          iconColor="text-emerald-500"
          iconBg="bg-emerald-50 dark:bg-emerald-950/60"
        />
        <StatCard
          label="Accuracy"
          value="98.2%"
          change="+1.2%"
          isPositive={true}
          icon={Target}
          iconColor="text-cyan-500"
          iconBg="bg-cyan-50 dark:bg-cyan-950/60"
        />
        <StatCard
          label="Practice Time"
          value="4.5 hrs"
          subtext="This week"
          icon={Clock}
          iconColor="text-indigo-500"
          iconBg="bg-indigo-50 dark:bg-indigo-950/60"
        />
      </div>

      {/* Progress Chart & Next Activity Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Weekly Typing Progress Recharts */}
        <div className="lg:col-span-2 bg-white dark:bg-surface-cardDark rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Typing Speed Progression
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Weekly average WPM and accuracy metrics
                </p>
              </div>
              <Badge variant="brand">Last 7 Days</Badge>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={mockWeeklyProgress}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="colorWpm" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.15} />
                  <XAxis
                    dataKey="day"
                    stroke="#94a3b8"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#94a3b8"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    domain={[30, 70]}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1e293b',
                      borderRadius: '0.75rem',
                      border: '1px solid #334155',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="wpm"
                    stroke="#6366f1"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#colorWpm)"
                    name="Words Per Minute"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <span>Peak: 58 WPM (Sunday)</span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              Steady improvement: +38% this month
            </span>
          </div>
        </div>

        {/* Module 1 Launch Card */}
        <div className="bg-gradient-to-br from-indigo-900 to-brand-950 text-white rounded-2xl p-6 border border-brand-800 shadow-md flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider bg-brand-500/30 text-brand-200 border border-brand-400/30">
                Core Feature
              </span>
              <Video className="w-5 h-5 text-brand-300" />
            </div>

            <div>
              <h3 className="text-xl font-bold">Video-Based Typing</h3>
              <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                Watch curated English clips, listen carefully to spoken English, and type subtitle transcripts in real-time with responsive character verification.
              </p>
            </div>

            <div className="space-y-2 pt-2 text-xs text-slate-300">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Synchronized video player & transcript engine</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Deterministic real-time WPM & accuracy stats</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Sentence replay, repeat & speed adjustments</span>
              </div>
            </div>
          </div>

          <div className="pt-6">
            <Link
              to="/practice/video"
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-brand-500 hover:bg-brand-400 text-white font-semibold text-sm transition-all shadow-md shadow-brand-500/40"
            >
              <span>Inspect Module 1</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* Roadmap Modules Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              VocaLearn Modular Roadmap
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Structured rollout phases aligned with master product architecture
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            to="/practice/video"
            className="p-5 rounded-2xl bg-white dark:bg-surface-cardDark border-2 border-brand-500/50 hover:border-brand-500 transition-all shadow-sm group"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="p-2.5 rounded-xl bg-brand-50 dark:bg-brand-950 text-brand-600 dark:text-brand-400">
                <Video className="w-5 h-5" />
              </div>
              <Badge variant="brand">Next: Module 1</Badge>
            </div>
            <h4 className="font-bold text-slate-900 dark:text-white group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">
              Video-Based Typing
            </h4>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Listen to native speakers and transcribe in real-time with granular character matching and playback controls.
            </p>
          </Link>

          <Link
            to="/practice/listening"
            className="p-5 rounded-2xl bg-white dark:bg-surface-cardDark border border-slate-200 dark:border-slate-800 hover:border-brand-500/50 transition-all shadow-sm group"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="p-2.5 rounded-xl bg-cyan-50 dark:bg-cyan-950 text-cyan-600 dark:text-cyan-400">
                <Headphones className="w-5 h-5" />
              </div>
              <Badge variant="info">Phase 7</Badge>
            </div>
            <h4 className="font-bold text-slate-900 dark:text-white group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">
              Listening Comprehension
            </h4>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Multi-accent audio exercises, comprehension quizzes, and fill-in-the-blank listening challenges.
            </p>
          </Link>

          <Link
            to="/vocabulary"
            className="p-5 rounded-2xl bg-white dark:bg-surface-cardDark border border-slate-200 dark:border-slate-800 hover:border-brand-500/50 transition-all shadow-sm group"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="p-2.5 rounded-xl bg-purple-50 dark:bg-purple-950 text-purple-600 dark:text-purple-400">
                <BookOpen className="w-5 h-5" />
              </div>
              <Badge variant="neutral">Phase 8</Badge>
            </div>
            <h4 className="font-bold text-slate-900 dark:text-white group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">
              Vocabulary Builder
            </h4>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Spaced repetition flashcards, contextual definitions, synonyms, antonyms, and personal word vaults.
            </p>
          </Link>
        </div>
      </div>
    </div>
  );
};
