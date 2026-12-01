/**
 * VocaLearn — ClipResultFeedback Component
 * Post-submission feedback interface displaying:
 * - Correct/Incorrect status badge
 * - Original preserved transcript vs user typed text
 * - Missing and extra words breakdown
 * - Compact Speed, Accuracy, Error, and Duration strip
 */

import React from 'react';
import {
  CheckCircle2,
  Volume2,
  ArrowRight,
  RotateCcw,
  Check,
  X,
} from 'lucide-react';
import type { PracticeMode, TypingMetrics } from '../types';
import { computeWordDiff } from '../utils/wordDiff';
import { formatWpm, formatAccuracy, formatTime } from '../utils/typingMetrics';

export interface ClipResultFeedbackProps {
  targetSentence: string;
  typedSentence: string;
  mode: PracticeMode;
  metrics: TypingMetrics;
  onProceedNext: () => void;
  onRetryClip: () => void;
  onReplayAudio: () => void;
  isLastClip: boolean;
  proceedLabel?: string;
}

export const ClipResultFeedback: React.FC<ClipResultFeedbackProps> = ({
  targetSentence,
  typedSentence,
  mode,
  metrics,
  onProceedNext,
  onRetryClip,
  onReplayAudio,
  isLastClip,
  proceedLabel,
}) => {
  const diff = computeWordDiff(targetSentence, typedSentence);
  const isCorrect = diff.isExactMatch;

  return (
    <div className="bg-white dark:bg-[#121218] rounded-xl p-4 sm:p-5 border border-zinc-200/85 dark:border-white/[0.08] space-y-3.5 animate-fadeSlideUp">
      {/* Compact Status Banner */}
      <div
        className={`px-3.5 py-3 rounded-xl flex items-center justify-between gap-3 border ${
          isCorrect
            ? 'bg-emerald-500/[0.08] border-emerald-500/25 text-emerald-950 dark:text-emerald-100'
            : mode === 'strict'
              ? 'bg-rose-500/[0.08] border-rose-500/25 text-rose-950 dark:text-rose-100'
              : 'bg-amber-500/[0.08] border-amber-500/25 text-amber-950 dark:text-amber-100'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          {isCorrect ? (
            <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
              <Check className="w-4 h-4 stroke-[2.75]" />
            </div>
          ) : (
            <div
              className={`w-8 h-8 rounded-full text-white flex items-center justify-center flex-shrink-0 shadow-sm ${
                mode === 'strict' ? 'bg-rose-500' : 'bg-amber-500'
              }`}
            >
              <X className="w-4 h-4 stroke-[2.75]" />
            </div>
          )}

          <div className="min-w-0">
            <h3 className="text-sm font-bold tracking-tight">
              {isCorrect
                ? 'Exact Match — Clear Listening'
                : mode === 'strict'
                  ? 'Strict Review: Mistakes Detected'
                  : 'Clip Reviewed (With Mistakes)'}
            </h3>
            <p className="text-xs opacity-85 mt-0.5 leading-snug">
              {isCorrect
                ? 'You heard and spelled every word accurately.'
                : 'Review any missing, extra, or misspelled words below, retry this clip, or continue to the next sentence.'}
            </p>
          </div>
        </div>

        {/* Non-wrapping Quick Diagnostics */}
        <div className="hidden sm:flex items-center gap-1.5 text-xs font-mono tabular-nums shrink-0">
          <span className="px-2 py-1 rounded-md bg-black/5 dark:bg-white/[0.08] font-semibold whitespace-nowrap">
            {formatAccuracy(metrics.accuracy)}
          </span>
          <span className="px-2 py-1 rounded-md bg-black/5 dark:bg-white/[0.08] font-semibold whitespace-nowrap">
            {formatWpm(metrics.netWpm)}
          </span>
        </div>
      </div>

      {/* Spoken Transcript vs User Submission */}
      <div className="grid grid-cols-1 gap-2.5">
        <div className="px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-surface-dark border border-zinc-200/80 dark:border-white/[0.08] space-y-1">
          <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Correct Spoken Transcript</span>
            </span>
            <button
              type="button"
              onClick={onReplayAudio}
              className="inline-flex items-center gap-1 text-[11px] text-brand-600 dark:text-brand-400 hover:underline capitalize font-semibold whitespace-nowrap"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Listen again</span>
            </button>
          </div>
          <p className="font-mono text-sm text-zinc-950 dark:text-zinc-100 font-medium leading-relaxed">
            {targetSentence}
          </p>
        </div>

        <div className="px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-surface-dark border border-zinc-200/80 dark:border-white/[0.08] space-y-1">
          <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            <span>Your Typed Input</span>
            <span className="font-mono text-zinc-400 tabular-nums whitespace-nowrap">
              {metrics.unresolvedErrors} {metrics.unresolvedErrors === 1 ? 'error' : 'errors'}
            </span>
          </div>
          <p className="font-mono text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed">
            {typedSentence.trim().length > 0 ? (
              typedSentence
            ) : (
              <span className="text-zinc-400 italic">No text typed</span>
            )}
          </p>
        </div>
      </div>

      {/* Word Diff Breakdown */}
      {!isCorrect && (
        <div className="px-3.5 py-2.5 rounded-xl bg-zinc-50/70 dark:bg-white/[0.02] border border-zinc-200/80 dark:border-white/[0.07] space-y-2">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Word-by-Word Comparison
          </div>

          <div className="flex flex-wrap gap-4 text-xs">
            {diff.missingWords.length > 0 && (
              <div className="space-y-1">
                <span className="text-amber-600 dark:text-amber-400 font-semibold block">
                  Missing words ({diff.missingWords.length}):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {diff.missingWords.map((word, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded bg-amber-500/12 text-amber-800 dark:text-amber-300 font-mono text-xs border border-amber-500/25"
                    >
                      {word}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {diff.extraWords.length > 0 && (
              <div className="space-y-1">
                <span className="text-rose-600 dark:text-rose-400 font-semibold block">
                  Extra / Misheard words ({diff.extraWords.length}):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {diff.extraWords.map((word, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded bg-rose-500/12 text-rose-800 dark:text-rose-300 font-mono text-xs line-through border border-rose-500/25"
                    >
                      {word}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Compact Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/70 dark:divide-white/[0.07] rounded-xl bg-zinc-50 dark:bg-surface-dark border border-zinc-200/70 dark:border-white/[0.07] overflow-hidden">
        <div className="px-3 py-2 text-center">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Net WPM
          </div>
          <div className="text-sm font-bold font-mono tabular-nums text-zinc-900 dark:text-white mt-0.5 whitespace-nowrap">
            {formatWpm(metrics.netWpm)}
          </div>
        </div>

        <div className="px-3 py-2 text-center">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Accuracy
          </div>
          <div className="text-sm font-bold font-mono tabular-nums text-zinc-900 dark:text-white mt-0.5 whitespace-nowrap">
            {formatAccuracy(metrics.accuracy)}
          </div>
        </div>

        <div className="px-3 py-2 text-center">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Errors
          </div>
          <div className="text-sm font-bold font-mono tabular-nums text-zinc-900 dark:text-white mt-0.5 whitespace-nowrap">
            {metrics.unresolvedErrors}
          </div>
        </div>

        <div className="px-3 py-2 text-center">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Time
          </div>
          <div className="text-sm font-bold font-mono tabular-nums text-zinc-900 dark:text-white mt-0.5 whitespace-nowrap">
            {formatTime(metrics.elapsedSeconds)}
          </div>
        </div>
      </div>

      {/* Actions: Never trap user; Retry and Proceed remain accessible regardless of correctness */}
      <div className="flex flex-col sm:flex-row items-center justify-end gap-2.5 pt-2 border-t border-zinc-200/70 dark:border-white/[0.07]">
        <button
          type="button"
          onClick={onRetryClip}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold border border-zinc-200 dark:border-white/[0.1] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Retry This Clip</span>
        </button>

        <button
          type="button"
          onClick={onProceedNext}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg text-xs font-semibold bg-brand-600 hover:bg-brand-500 text-white shadow-sm transition-all active:scale-[0.98]"
        >
          <span>{proceedLabel || (isLastClip ? 'View Session Results' : 'Proceed to Next Clip')}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
