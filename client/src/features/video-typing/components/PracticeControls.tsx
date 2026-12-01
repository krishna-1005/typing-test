/**
 * VocaLearn — PracticeControls Component
 * Compact transport bar with Replay, Prev, Pause/Resume, Next, and Reset controls.
 */

import React from 'react';
import { RotateCcw, SkipBack, Pause, Play, SkipForward, RefreshCw } from 'lucide-react';

export interface PracticeControlsProps {
  onReplay: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onPauseResume: () => void;
  onReset: () => void;
  isPaused: boolean;
  canGoPrevious: boolean;
  canGoNext: boolean;
  sessionStatus: 'idle' | 'active' | 'paused' | 'completed';
}

export const PracticeControls: React.FC<PracticeControlsProps> = ({
  onReplay,
  onPrevious,
  onNext,
  onPauseResume,
  onReset,
  isPaused,
  canGoPrevious,
  canGoNext,
  sessionStatus,
}) => {
  const isCompleted = sessionStatus === 'completed';

  return (
    <div className="bg-white dark:bg-[#121218] rounded-xl px-3 py-2 border border-zinc-200/85 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
        <button
          onClick={onReplay}
          type="button"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-50 hover:bg-zinc-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] text-zinc-800 dark:text-zinc-200 border border-zinc-200/80 dark:border-white/[0.07] transition-colors"
          title="Replay this sentence (Ctrl+R)"
        >
          <RotateCcw className="w-3.5 h-3.5 text-brand-500" />
          <span>Replay</span>
          <kbd className="hidden md:inline-block px-1 py-0.5 text-[10px] font-mono rounded bg-white dark:bg-white/[0.06] text-zinc-500 dark:text-zinc-400 border border-zinc-200/70 dark:border-white/[0.08]">
            Ctrl+R
          </kbd>
        </button>

        <button
          onClick={onPrevious}
          disabled={!canGoPrevious}
          type="button"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-50 hover:bg-zinc-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] text-zinc-800 dark:text-zinc-200 border border-zinc-200/80 dark:border-white/[0.07] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          title="Previous sentence (Ctrl+Left)"
        >
          <SkipBack className="w-3.5 h-3.5" />
          <span>Prev</span>
        </button>

        <button
          onClick={onPauseResume}
          disabled={isCompleted || sessionStatus === 'idle'}
          type="button"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-50 hover:bg-zinc-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] text-zinc-800 dark:text-zinc-200 border border-zinc-200/80 dark:border-white/[0.07] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          title="Pause or resume practice timer (Ctrl+P)"
        >
          {isPaused ? (
            <>
              <Play className="w-3.5 h-3.5 text-emerald-500" />
              <span>Resume</span>
            </>
          ) : (
            <>
              <Pause className="w-3.5 h-3.5 text-amber-500" />
              <span>Pause</span>
            </>
          )}
        </button>

        <button
          onClick={onNext}
          disabled={!canGoNext}
          type="button"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-50 hover:bg-zinc-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] text-zinc-800 dark:text-zinc-200 border border-zinc-200/80 dark:border-white/[0.07] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          title="Next sentence (Ctrl+Right)"
        >
          <span>Next</span>
          <SkipForward className="w-3.5 h-3.5" />
        </button>
      </div>

      <button
        onClick={onReset}
        type="button"
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors"
        title="Reset input for current sentence"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        <span>Reset</span>
      </button>
    </div>
  );
};
