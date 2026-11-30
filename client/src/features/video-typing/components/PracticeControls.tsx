/**
 * VocaLearn — PracticeControls Component
 * Quick navigation and session control buttons with keyboard shortcut badges.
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
    <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 flex-wrap">
        {/* Replay Sentence */}
        <button
          onClick={onReplay}
          type="button"
          className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
          title="Replay this sentence (Ctrl+R)"
        >
          <RotateCcw className="w-4 h-4 text-brand-500" />
          <span>Replay</span>
          <kbd className="hidden md:inline-block px-1.5 py-0.5 text-[10px] rounded bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400">
            Ctrl+R
          </kbd>
        </button>

        {/* Previous Sentence */}
        <button
          onClick={onPrevious}
          disabled={!canGoPrevious}
          type="button"
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          title="Previous sentence"
        >
          <SkipBack className="w-4 h-4" />
          <span>Prev</span>
        </button>

        {/* Pause / Resume Practice */}
        <button
          onClick={onPauseResume}
          disabled={isCompleted || sessionStatus === 'idle'}
          type="button"
          className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          title="Pause or resume practice timer"
        >
          {isPaused ? (
            <>
              <Play className="w-4 h-4 text-emerald-500" />
              <span>Resume</span>
            </>
          ) : (
            <>
              <Pause className="w-4 h-4 text-amber-500" />
              <span>Pause</span>
            </>
          )}
        </button>

        {/* Next Sentence */}
        <button
          onClick={onNext}
          disabled={!canGoNext}
          type="button"
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          title="Next sentence"
        >
          <span>Next</span>
          <SkipForward className="w-4 h-4" />
        </button>
      </div>

      {/* Reset Current Sentence */}
      <button
        onClick={onReset}
        type="button"
        className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        title="Reset input for current sentence"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        <span>Reset</span>
      </button>
    </div>
  );
};

