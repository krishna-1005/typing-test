import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  FileVideo,
  FolderLock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { VocaLearnLogo } from '../common/VocaLearnLogo';
import { AudioWaveform } from '../common/AudioWaveform';
import type { PendingUploadRecord } from '../../features/video-typing/services/pendingUploadService';

export interface AuthPageShellProps {
  mode: 'login' | 'register';
  title: string;
  subtitle: string;
  pendingUpload: PendingUploadRecord | null;
  locationState?: unknown;
  children: React.ReactNode;
}

const STUDIO_HIGHLIGHTS = [
  {
    icon: FolderLock,
    title: 'Private Clip Library',
    description: 'Uploaded videos and transcripts remain isolated to your signed-in account.',
  },
  {
    icon: BarChart3,
    title: 'Precision Typing Metrics',
    description: 'Track net WPM, accuracy percentages, and sentence replay counts over time.',
  },
  {
    icon: Sparkles,
    title: 'Instant Workflow Continuity',
    description: 'Pick up uploaded clips and practice history seamlessly across browser sessions.',
  },
] as const;

/**
 * Shared split-column VocaLearn Studio layout for Login and Register routes.
 * Renders cleanly in dark and light themes without modal overlays.
 */
export const AuthPageShell: React.FC<AuthPageShellProps> = ({
  mode,
  title,
  subtitle,
  pendingUpload,
  locationState,
  children,
}) => {
  const durationSeconds = pendingUpload
    ? Math.max(1, Math.round((pendingUpload.extracted.durationMs || 0) / 1000))
    : 0;

  return (
    <div className="min-h-screen bg-surface-light dark:bg-surface-darker text-zinc-950 dark:text-zinc-100 relative overflow-hidden flex flex-col transition-colors">
      {/* Subtle Studio Grid & Radial Ambient Glow */}
      <div className="absolute inset-0 studio-grid-bg pointer-events-none opacity-80" aria-hidden="true" />
      <div
        className="absolute -top-32 left-1/2 -translate-x-1/2 w-[46rem] h-[22rem] rounded-full bg-brand-600/[0.11] dark:bg-brand-500/[0.14] blur-3xl pointer-events-none"
        aria-hidden="true"
      />

      {/* Minimal Studio Header */}
      <header className="relative z-10 h-16 border-b border-zinc-200/80 dark:border-white/[0.07] bg-white/80 dark:bg-surface-darker/80 backdrop-blur-xl">
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <Link to="/" className="focus:outline-none">
            <VocaLearnLogo size="md" showTagline />
          </Link>

          <Link
            to="/practice/video"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-zinc-200/90 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-zinc-700 dark:text-zinc-200 hover:border-brand-500/40 hover:text-brand-700 dark:hover:text-white transition-colors shadow-sm"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Studio</span>
          </Link>
        </div>
      </header>

      {/* Main Split Container */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 py-8 sm:py-12">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Left Studio Context Panel */}
          <aside className="hidden lg:flex lg:col-span-5 rounded-3xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/85 dark:bg-surface-cardDark/90 backdrop-blur-xl p-8 flex-col justify-between shadow-studio dark:shadow-studio-dark relative overflow-hidden">
            <div
              className="absolute -bottom-20 -right-16 w-56 h-56 rounded-full bg-brand-600/10 blur-2xl pointer-events-none"
              aria-hidden="true"
            />

            <div className="space-y-6 relative z-10">
              <div className="flex items-center justify-between gap-3">
                <span
                  className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-semibold border ${
                    pendingUpload
                      ? 'bg-emerald-500/10 text-emerald-700 border-emerald-500/25 dark:text-emerald-300'
                      : 'bg-brand-500/10 text-brand-700 border-brand-500/25 dark:text-brand-300'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      pendingUpload ? 'bg-emerald-500' : 'bg-brand-500'
                    }`}
                  />
                  <span>{pendingUpload ? 'Video Ready · Step 2 of 2' : 'Interactive Listening Studio'}</span>
                </span>
                <AudioWaveform active organic centered className="h-5" />
              </div>

              <div>
                <h2 className="font-display text-3xl xl:text-[34px] leading-[1.15] text-zinc-950 dark:text-white tracking-tight">
                  {pendingUpload ? (
                    <>
                      Your clip is ready.{' '}
                      <span className="italic text-brand-600 dark:text-brand-400">
                        Sign in to transcribe.
                      </span>
                    </>
                  ) : mode === 'login' ? (
                    <>
                      Train your ears.{' '}
                      <span className="italic text-brand-600 dark:text-brand-400">
                        Pick up your flow.
                      </span>
                    </>
                  ) : (
                    <>
                      Turn dialogue into{' '}
                      <span className="italic text-brand-600 dark:text-brand-400">
                        lasting fluency.
                      </span>
                    </>
                  )}
                </h2>
                <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {pendingUpload
                    ? 'Audio extraction already finished. Once authenticated, transcription starts immediately without re-uploading your video.'
                    : 'Practice real-world English speed with clip-synced typing, acoustic speech segmentation, and detailed accuracy feedback.'}
                </p>
              </div>

              {pendingUpload ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-zinc-50/90 dark:bg-white/[0.03] flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-brand-600/15 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0">
                      <FileVideo className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                        {pendingUpload.extracted.title || pendingUpload.fileName}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate tabular-nums">
                        {pendingUpload.fileName} · {durationSeconds}s audio extracted
                      </p>
                    </div>
                  </div>

                  <ol className="space-y-2.5 text-xs">
                    <li className="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-300 font-medium">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>1. Video uploaded & audio extracted</span>
                    </li>
                    <li className="flex items-center gap-2.5 text-zinc-900 dark:text-white font-semibold">
                      <span className="w-4 h-4 rounded-full bg-brand-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                        2
                      </span>
                      <span>
                        2. {mode === 'login' ? 'Sign in to your account' : 'Create your free account'}
                      </span>
                    </li>
                    <li className="flex items-center gap-2.5 text-zinc-500 dark:text-zinc-400">
                      <span className="w-4 h-4 rounded-full border border-zinc-300 dark:border-white/20 text-[10px] font-semibold flex items-center justify-center shrink-0">
                        3
                      </span>
                      <span>3. Automatic AI transcript & typing practice</span>
                    </li>
                  </ol>
                </div>
              ) : (
                <ul className="space-y-4">
                  {STUDIO_HIGHLIGHTS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <li key={item.title} className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-xl bg-brand-500/10 border border-brand-500/20 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0 mt-0.5">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-zinc-900 dark:text-white">
                            {item.title}
                          </p>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                            {item.description}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="relative z-10 pt-5 mt-6 border-t border-zinc-200/80 dark:border-white/[0.07] flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Firebase Authentication · Local browser workspace isolation</span>
            </div>
          </aside>

          {/* Right Form Card */}
          <section className="lg:col-span-7 rounded-3xl border border-zinc-200/90 dark:border-white/[0.08] bg-white dark:bg-surface-cardDark p-6 sm:p-9 shadow-studio dark:shadow-studio-dark flex flex-col justify-center">
            {/* Mode Switcher */}
            <nav
              aria-label="Authentication mode"
              className="grid grid-cols-2 p-1 rounded-2xl bg-zinc-100 dark:bg-surface-dark border border-zinc-200/80 dark:border-white/[0.06] mb-6"
            >
              <Link
                to="/login"
                state={locationState}
                aria-current={mode === 'login' ? 'page' : undefined}
                className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold text-center transition-all ${
                  mode === 'login'
                    ? 'bg-white dark:bg-surface-elevatedDark text-zinc-950 dark:text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                Sign In
              </Link>
              <Link
                to="/register"
                state={locationState}
                aria-current={mode === 'register' ? 'page' : undefined}
                className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold text-center transition-all ${
                  mode === 'register'
                    ? 'bg-white dark:bg-surface-elevatedDark text-zinc-950 dark:text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                Create Account
              </Link>
            </nav>

            <div className="mb-6">
              <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-zinc-950 dark:text-white">
                {title}
              </h1>
              <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">{subtitle}</p>
            </div>

            {pendingUpload && (
              <div className="mb-5 p-3.5 rounded-2xl bg-brand-50/80 dark:bg-brand-500/[0.1] border border-brand-200 dark:border-brand-500/30 flex items-start gap-3 text-xs text-brand-900 dark:text-brand-200">
                <Sparkles className="w-4 h-4 mt-0.5 shrink-0 text-brand-600 dark:text-brand-400" />
                <span>
                  {mode === 'login' ? (
                    <>
                      Your uploaded video (<strong>{pendingUpload.fileName}</strong>) is ready —
                      sign in to continue transcription automatically.
                    </>
                  ) : (
                    <>
                      Your uploaded video (<strong>{pendingUpload.fileName}</strong>) is waiting —
                      create your free account to transcribe and start practicing automatically.
                    </>
                  )}
                </span>
              </div>
            )}

            {children}
          </section>
        </div>
      </main>
    </div>
  );
};

