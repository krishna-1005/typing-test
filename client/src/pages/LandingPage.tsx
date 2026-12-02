import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Play,
  Pause,
  ArrowRight,
  Video,
  Check,
  Sparkles,
  SlidersHorizontal,
  Volume2,
  BarChart3,
  Clock,
  ChevronRight,
  Layers,
} from 'lucide-react';
import { VocaLearnLogo } from '../components/common/VocaLearnLogo';
import { ThemeToggle } from '../components/common/ThemeToggle';
import { AudioWaveform } from '../components/common/AudioWaveform';
import { useAuth } from '../context/AuthContext';

type PreviewMode = 'smart-sentence' | 'continuous';

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated, isAdmin } = useAuth();
  const [previewPlaying, setPreviewPlaying] = useState(true);
  const [previewMode, setPreviewMode] = useState<PreviewMode>('smart-sentence');

  return (
    <div className="min-h-screen bg-surface-light dark:bg-surface-darker text-zinc-950 dark:text-zinc-100 flex flex-col transition-colors">
      {/* Editorial Top Header */}
      <header className="sticky top-0 z-40 h-16 border-b border-zinc-200/80 dark:border-white/[0.07] bg-white/85 dark:bg-surface-darker/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <Link to="/" className="focus:outline-none">
            <VocaLearnLogo size="md" />
          </Link>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-8 text-[13px] font-medium text-zinc-600 dark:text-zinc-400"
          >
            <a
              href="#workflow"
              className="hover:text-zinc-950 dark:hover:text-white transition-colors"
            >
              Architecture
            </a>
            <a
              href="#modes"
              className="hover:text-zinc-950 dark:hover:text-white transition-colors"
            >
              Practice Modes
            </a>
            <a
              href="#precision"
              className="hover:text-zinc-950 dark:hover:text-white transition-colors"
            >
              Analytics
            </a>
            <Link
              to="/dashboard"
              className="hover:text-zinc-950 dark:hover:text-white transition-colors"
            >
              Dashboard
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />

            {isAuthenticated && user ? (
              <>
                {isAdmin && (
                  <Link
                    to="/admin"
                    className="hidden sm:inline-flex items-center px-3 py-2 rounded-xl text-xs font-semibold border border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300 hover:bg-violet-500/20 transition-colors"
                  >
                    Admin
                  </Link>
                )}
                <Link
                  to="/dashboard"
                  className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] hover:border-zinc-300 dark:hover:border-white/20 transition-colors"
                >
                  {user.name}
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden sm:inline-flex items-center px-3.5 py-2 rounded-xl text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="hidden sm:inline-flex items-center px-3.5 py-2 rounded-xl text-xs font-semibold border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] hover:border-zinc-300 dark:hover:border-white/20 text-zinc-800 dark:text-zinc-200 transition-colors"
                >
                  Get Started
                </Link>
              </>
            )}

            <Link
              to="/practice/video"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-brand-600 hover:bg-brand-700 text-white shadow-sm transition-all"
            >
              <span>Open Studio</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-zinc-200/80 dark:border-white/[0.06] studio-grid-bg">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-gradient-to-b from-brand-500/[0.07] via-transparent to-transparent dark:from-brand-500/[0.12]"
          />

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-16 sm:pt-20 sm:pb-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
              {/* Left Editorial Copy */}
              <div className="lg:col-span-6 space-y-7 animate-fadeSlideUp">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/90 dark:bg-white/[0.04] border border-zinc-200/90 dark:border-white/[0.09] text-xs font-medium text-zinc-700 dark:text-zinc-300 shadow-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-500" />
                  <span>Gemini Speech Recognition + Acoustic Alignment</span>
                </div>

                <h1 className="text-4xl sm:text-5xl xl:text-[56px] font-bold tracking-tight leading-[1.06] text-zinc-950 dark:text-white">
                  Train your ears.{' '}
                  <span className="editorial-serif italic font-normal text-brand-600 dark:text-brand-400 text-[1.06em]">
                    Find your rhythm.
                  </span>{' '}
                  Master English.
                </h1>

                <p className="text-base sm:text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-xl">
                  Turn real conversations into focused listening and typing practice. Every dialogue segment aligns cleanly to real speech boundaries so you type exactly what you hear.
                </p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                  <Link
                    to="/practice/video"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold shadow-sm hover:shadow-accent-glow transition-all"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Start Practising</span>
                  </Link>

                  <a
                    href="#modes"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl border border-zinc-300 dark:border-white/[0.12] bg-white dark:bg-white/[0.03] hover:bg-zinc-50 dark:hover:bg-white/[0.07] text-zinc-900 dark:text-zinc-100 text-sm font-semibold transition-all"
                  >
                    <span>Explore Modes</span>
                    <ChevronRight className="w-4 h-4 text-zinc-400" />
                  </a>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    Optional capitalization & punctuation
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    Click-to-seek phrase timeline
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    Upload MP4, WebM, or YouTube links
                  </span>
                </div>
              </div>

              {/* Right Interactive Acoustic Practice Preview */}
              <div className="lg:col-span-6">
                <div className="rounded-2xl bg-white dark:bg-surface-cardDark border border-zinc-200/90 dark:border-white/[0.09] shadow-studio dark:shadow-studio-dark overflow-hidden">
                  {/* Window Chrome */}
                  <div className="px-4 py-3 border-b border-zinc-200/80 dark:border-white/[0.07] bg-zinc-50/80 dark:bg-white/[0.02] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-zinc-300 dark:bg-white/15" />
                      <span className="w-2.5 h-2.5 rounded-full bg-zinc-300 dark:bg-white/15" />
                      <span className="w-2.5 h-2.5 rounded-full bg-zinc-300 dark:bg-white/15" />
                      <span className="ml-2 text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                        studio / active-segment
                      </span>
                    </div>

                    {/* Interactive Mode Switcher inside preview */}
                    <div className="inline-flex p-0.5 rounded-lg bg-zinc-200/70 dark:bg-white/[0.05] text-[11px] font-medium">
                      <button
                        type="button"
                        onClick={() => setPreviewMode('smart-sentence')}
                        className={`px-2.5 py-1 rounded-md transition-all ${
                          previewMode === 'smart-sentence'
                            ? 'bg-white dark:bg-surface-elevatedDark text-zinc-950 dark:text-white shadow-sm'
                            : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        Smart Sentence
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewMode('continuous')}
                        className={`px-2.5 py-1 rounded-md transition-all ${
                          previewMode === 'continuous'
                            ? 'bg-white dark:bg-surface-elevatedDark text-zinc-950 dark:text-white shadow-sm'
                            : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        Continuous
                      </button>
                    </div>
                  </div>

                  {/* Studio Preview Body */}
                  <div className="p-5 sm:p-6 space-y-5">
                    {/* Audio Acoustic Bar */}
                    <div className="rounded-xl bg-zinc-950 text-white p-4 border border-white/[0.08] space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => setPreviewPlaying((p) => !p)}
                            aria-label={previewPlaying ? 'Pause soundwave preview' : 'Play soundwave preview'}
                            className="w-9 h-9 rounded-lg bg-brand-600 hover:bg-brand-500 text-white flex items-center justify-center shrink-0 transition-colors"
                          >
                            {previewPlaying ? (
                              <Pause className="w-4 h-4 fill-current" />
                            ) : (
                              <Play className="w-4 h-4 fill-current ml-0.5" />
                            )}
                          </button>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">
                              {previewMode === 'smart-sentence'
                                ? 'Segment #01 · Acoustic Boundary Isolated'
                                : 'Range #01–03 · Continuous Listening Flow'}
                            </p>
                            <p className="text-[11px] font-mono text-zinc-400 tabular-nums mt-0.5">
                              {previewMode === 'smart-sentence' ? '00:08.10 — 00:11.65' : '00:08.10 — 00:22.40'}
                            </p>
                          </div>
                        </div>

                        <AudioWaveform active={previewPlaying} bars={14} className="h-7 shrink-0" />
                      </div>

                      {/* Acoustic Progress Track */}
                      <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden flex items-center">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-400 transition-all duration-300 ${
                            previewMode === 'smart-sentence' ? 'w-2/5' : 'w-4/5'
                          }`}
                        />
                      </div>
                    </div>

                    {/* Timeline Slice Preview */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                        <span>Audio Clip Timeline</span>
                        <span>Hidden until typed</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="p-3 rounded-xl border border-brand-500/40 bg-brand-500/[0.06] flex items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-mono font-semibold text-brand-700 dark:text-brand-300 tabular-nums">
                              00:08 – 00:11
                            </div>
                            <div className="text-[11px] text-zinc-600 dark:text-zinc-300 mt-0.5">
                              Listening active
                            </div>
                          </div>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-brand-600 text-white">
                            Clip #1
                          </span>
                        </div>

                        <div
                          className={`p-3 rounded-xl border transition-colors flex items-center justify-between gap-2 ${
                            previewMode === 'continuous'
                              ? 'border-brand-500/40 bg-brand-500/[0.06]'
                              : 'border-zinc-200 dark:border-white/[0.08] bg-zinc-50/70 dark:bg-white/[0.02]'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-mono font-medium text-zinc-700 dark:text-zinc-300 tabular-nums">
                              00:11 – 00:15
                            </div>
                            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                              {previewMode === 'continuous' ? 'Included in range' : 'Up next'}
                            </div>
                          </div>
                          <span className="text-[10px] font-mono text-zinc-400">Clip #2</span>
                        </div>
                      </div>
                    </div>

                    {/* Dictation Flexibility Preview */}
                    <div className="p-4 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-zinc-50/80 dark:bg-surface-dark space-y-2.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                          Flexible Dictation Check
                        </span>
                        <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                          100% Match
                        </span>
                      </div>

                      <div className="font-mono text-sm text-zinc-900 dark:text-zinc-100">
                        hey how are you doing today
                        <span className="inline-block w-0.5 h-4 bg-brand-500 align-middle ml-0.5 animate-pulse" />
                      </div>

                      <div className="pt-2 border-t border-zinc-200/70 dark:border-white/[0.06] flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
                        <span>Target preserves: &ldquo;Hey! How are you doing today?&rdquo;</span>
                        <span className="font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                          64 WPM
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Architecture & Listening Pipeline Section */}
        <section id="workflow" className="py-16 sm:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-3 mb-12">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-600 dark:text-brand-400">
              Adaptive Listening Architecture
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-zinc-950 dark:text-white">
              Audio-first precision from raw video to clean phrase boundaries.
            </h2>
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Subtitle timestamps often drift past spoken endings. VocaLearn pairs speech recognition with acoustic pause analysis so every practice clip finishes cleanly on the final word.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                step: '01',
                title: 'Extract & Inspect Audio',
                body: 'FFmpeg extracts clean waveform stems from local uploads and detects natural silence gaps across rapid spoken dialogue.',
                icon: Volume2,
              },
              {
                step: '02',
                title: 'Align Phrase Boundaries',
                body: 'Gemini transcripts are matched against real speech pauses—splitting multi-phrase sentences only at true acoustic boundaries.',
                icon: SlidersHorizontal,
              },
              {
                step: '03',
                title: 'Type Without Friction',
                body: 'Strict word and spelling accuracy without penalizing skipped punctuation or uppercase shifts, preserving the original transcript after submission.',
                icon: Sparkles,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="p-6 rounded-2xl bg-white dark:bg-surface-cardDark border border-zinc-200/80 dark:border-white/[0.08] shadow-studio dark:shadow-studio-dark space-y-4 transition-colors hover:border-zinc-300 dark:hover:border-white/[0.15]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-zinc-400 dark:text-zinc-500">
                      STEP {item.step}
                    </span>
                    <div className="p-2 rounded-lg bg-brand-500/10 text-brand-600 dark:text-brand-400">
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                  <h3 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {item.body}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Practice Modes Showcase */}
        <section
          id="modes"
          className="py-16 sm:py-24 border-y border-zinc-200/80 dark:border-white/[0.07] bg-zinc-50/70 dark:bg-surface-dark/60"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
              <div className="max-w-xl space-y-3">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-600 dark:text-brand-400">
                  Focused Practice Modes
                </p>
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-zinc-950 dark:text-white">
                  Built for both isolated ear training and continuous flow.
                </h2>
              </div>
              <Link
                to="/practice/video"
                className="inline-flex items-center gap-2 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300"
              >
                <span>Open Video Practice Studio</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Primary Card: Smart Sentence */}
              <div className="lg:col-span-7 p-7 rounded-2xl bg-white dark:bg-surface-cardDark border border-zinc-200/90 dark:border-white/[0.09] shadow-studio dark:shadow-studio-dark flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 text-xs font-semibold text-brand-700 dark:text-brand-300 bg-brand-500/10 px-3 py-1 rounded-full border border-brand-500/20">
                      Smart Sentence Mode · Default
                    </span>
                    <Clock className="w-4 h-4 text-zinc-400" />
                  </div>
                  <h3 className="text-2xl font-bold tracking-tight text-zinc-950 dark:text-white">
                    Click any timestamp. Hear the complete spoken phrase.
                  </h3>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Every phrase stays hidden until you type it, with single-click timeline seeking, speed controls (0.75x–1.5x), replay hotkey feedback, and `Check Timing` indicators when acoustic alignment detects tight boundaries.
                  </p>
                </div>

                <div className="pt-4 border-t border-zinc-200/70 dark:border-white/[0.06] grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <div className="font-mono font-semibold text-zinc-950 dark:text-white">Auto-Pause</div>
                    <div className="text-zinc-500 dark:text-zinc-400 mt-0.5">Stops at phrase end</div>
                  </div>
                  <div>
                    <div className="font-mono font-semibold text-zinc-950 dark:text-white">Word Diff</div>
                    <div className="text-zinc-500 dark:text-zinc-400 mt-0.5">Missed & extra words</div>
                  </div>
                  <div>
                    <div className="font-mono font-semibold text-zinc-950 dark:text-white">0.75x – 1.5x</div>
                    <div className="text-zinc-500 dark:text-zinc-400 mt-0.5">Adaptive speed control</div>
                  </div>
                </div>
              </div>

              {/* Right Column: Continuous Listening + Future Custom Practice */}
              <div className="lg:col-span-5 flex flex-col gap-6">
                <div className="flex-1 p-6 rounded-2xl bg-white dark:bg-surface-cardDark border border-zinc-200/90 dark:border-white/[0.09] shadow-studio dark:shadow-studio-dark space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                      Continuous Listening Mode
                    </span>
                    <Layers className="w-4 h-4 text-brand-500" />
                  </div>
                  <h3 className="text-lg font-bold text-zinc-950 dark:text-white">
                    Practice uninterrupted multi-phrase dialogue ranges
                  </h3>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Select any start and end phrase on the timeline to hear unbroken conversation flow before typing the entire passage at once.
                  </p>
                </div>

                <div className="p-6 rounded-2xl bg-white/60 dark:bg-white/[0.02] border border-dashed border-zinc-300 dark:border-white/[0.12] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                      Custom Practice
                    </span>
                    <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-zinc-200/80 dark:bg-white/[0.08] text-zinc-600 dark:text-zinc-300">
                      Architecture Ready
                    </span>
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Mode-agnostic `PlaybackRange` timeline primitives already support arbitrary start/end custom ranges without rebuilding the engine.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Precision Metrics Showcase */}
        <section id="precision" className="py-16 sm:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-brand-600 dark:text-brand-400">
                <BarChart3 className="w-4 h-4" />
                <span>Real Diagnostic Feedback</span>
              </div>
              <h2 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
                Honest metrics recorded from your real sessions.
              </h2>
              <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Every completed Smart Sentence or Continuous range records deterministic Gross WPM, Net WPM, word-level diffs, practice duration, and XP locally—building your real performance trend over time.
              </p>
              <div className="pt-2">
                <Link
                  to={isAuthenticated ? '/settings' : '/register'}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                >
                  Set your daily listening goal
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              {[
                { label: 'Speed', metric: 'Gross / Net WPM', detail: '5-char standard word math' },
                { label: 'Tolerance', metric: 'Case & Punct.', detail: 'Normalized comparison only' },
                { label: 'Diff Engine', metric: 'LCS Word Align', detail: 'Flags missed & extra words' },
                { label: 'Storage', metric: 'Local History', detail: 'Zero invented analytics' },
              ].map((card) => (
                <div
                  key={card.label}
                  className="p-4 rounded-2xl bg-white dark:bg-surface-cardDark border border-zinc-200/80 dark:border-white/[0.08] space-y-2"
                >
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    {card.label}
                  </div>
                  <div className="text-sm font-bold text-zinc-950 dark:text-white font-mono">
                    {card.metric}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
                    {card.detail}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Closing Studio CTA */}
        <section className="pb-20 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
          <div className="rounded-3xl bg-zinc-950 dark:bg-surface-cardDark border border-zinc-800 dark:border-white/[0.1] p-8 sm:p-12 text-center space-y-6 relative overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 -top-24 h-48 bg-gradient-to-b from-brand-600/20 to-transparent blur-2xl"
            />
            <div className="relative z-10 space-y-3 max-w-2xl mx-auto">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-400">
                VocaLearn Studio
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Learn English. Listen Better.{' '}
                <span className="editorial-serif italic font-normal text-brand-400">
                  Type Faster.
                </span>
              </h2>
              <p className="text-sm text-zinc-400 max-w-lg mx-auto leading-relaxed">
                Open a curated movie scene, upload your own video clip, or start with a 30-second dialogue segment right now.
              </p>
            </div>
            <div className="relative z-10 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/practice/video')}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-sm font-semibold shadow-sm transition-all"
              >
                <Video className="w-4 h-4" />
                <span>Start Video Practice</span>
              </button>
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-white/15 text-zinc-200 hover:bg-white/[0.06] text-sm font-semibold transition-colors"
              >
                <span>View Dashboard</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Public Footer */}
      <footer className="border-t border-zinc-200/80 dark:border-white/[0.07] py-7 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
          <div className="flex items-center gap-3">
            <VocaLearnLogo size="sm" />
            <span className="text-zinc-300 dark:text-white/15">|</span>
            <span>Learn English. Listen Better. Type Faster.</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/practice/video" className="hover:text-zinc-900 dark:hover:text-white">
              Video Studio
            </Link>
            <Link to="/dashboard" className="hover:text-zinc-900 dark:hover:text-white">
              Dashboard
            </Link>
            <Link to="/analytics" className="hover:text-zinc-900 dark:hover:text-white">
              Analytics
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
