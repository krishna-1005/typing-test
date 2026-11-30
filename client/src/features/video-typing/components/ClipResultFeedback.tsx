/**
 * VocaLearn — ClipResultFeedback Component
 * Post-submission feedback interface displaying:
 * - Correct/Incorrect status badge
 * - Correct transcript
 * - User typed text
 * - Missing and extra words breakdown
 * - Speed, Accuracy, and Error diagnostics
 * - Strict vs Relaxed navigation
 */

import React from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Volume2,
  ArrowRight,
  RotateCcw,
  Check,
  X,
  Gauge,
  Target,
  Clock,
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
}) => {
  const diff = computeWordDiff(targetSentence, typedSentence);
  const isCorrect = diff.isExactMatch;
  const canProceed = isCorrect || mode === 'relaxed';

  return (
    <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-lg space-y-6 animate-fadeIn">
      {/* Status Banner */}
      <div
        className={`p-4 rounded-xl flex items-center justify-between gap-4 border ${
          isCorrect
            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100'
            : mode === 'strict'
            ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-100'
            : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-900 dark:amber-100'
        }`}
      >
        <div className="flex items-center gap-3">
          {isCorrect ? (
            <div className="w-10 h-10 rounded-full bg-emerald-500 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
              <Check className="w-6 h-6 stroke-[3]" />
            </div>
          ) : (
            <div
              className={`w-10 h-10 rounded-full text-white flex items-center justify-center flex-shrink-0 shadow-sm ${
                mode === 'strict' ? 'bg-rose-500' : 'bg-amber-500'
              }`}
            >
              <X className="w-6 h-6 stroke-[3]" />
            </div>
          )}

          <div>
            <h3 className="text-base font-bold">
              {isCorrect
                ? 'Exact Match! Excellent Listening!'
                : mode === 'strict'
                ? 'Strict Mode: Mistakes Detected'
                : 'Clip Completed (With Mistakes)'}
            </h3>
            <p className="text-xs opacity-90 mt-0.5">
              {isCorrect
                ? 'You heard and typed every word accurately.'
                : mode === 'strict'
                ? 'Strict mode requires an exact match before proceeding. Re-listen to the audio clip and correct mistakes!'
                : 'Relaxed mode allows proceeding with mistakes recorded in final metrics.'}
            </p>
          </div>
        </div>

        {/* Quick Diagnostics Badges */}
        <div className="hidden sm:flex items-center gap-3 text-xs font-mono">
          <span className="px-2.5 py-1 rounded-lg bg-black/10 dark:bg-white/10 font-bold">
            {formatAccuracy(metrics.accuracy)}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-black/10 dark:bg-white/10 font-bold">
            {formatWpm(metrics.netWpm)}
          </span>
        </div>
      </div>

      {/* Spoken Audio Transcript vs User Submission */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Correct Transcript */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">
            <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Correct Spoken Transcript</span>
            </span>
            <button
              type="button"
              onClick={onReplayAudio}
              className="inline-flex items-center gap-1 text-[11px] text-brand-600 dark:text-brand-400 hover:underline capitalize"
            >
              <Volume2 className="w-3 h-3" />
              <span>Listen again</span>
            </button>
          </div>
          <p className="font-mono text-sm sm:text-base text-slate-900 dark:text-slate-100 font-medium leading-relaxed">
            {targetSentence}
          </p>
        </div>

        {/* User Typed Text */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">
            <span>Your Typed Input</span>
            <span className="text-[11px] font-mono text-slate-400">
              {metrics.unresolvedErrors} {metrics.unresolvedErrors === 1 ? 'error' : 'errors'}
            </span>
          </div>
          <p className="font-mono text-sm sm:text-base leading-relaxed">
            {typedSentence.trim().length > 0 ? (
              typedSentence
            ) : (
              <span className="text-slate-400 italic">No text typed</span>
            )}
          </p>
        </div>
      </div>

      {/* Missing & Extra Words Diagnostics (if not exact match) */}
      {!isCorrect && (
        <div className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-900/30 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Word-by-Word Analysis
          </div>

          <div className="flex flex-wrap gap-4 text-xs">
            {/* Missing Words */}
            {diff.missingWords.length > 0 && (
              <div className="space-y-1">
                <span className="text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1">
                  <span>Missing words ({diff.missingWords.length}):</span>
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {diff.missingWords.map((word, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-mono text-xs border border-amber-300 dark:border-amber-800"
                    >
                      {word}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Extra or Misheard Words */}
            {diff.extraWords.length > 0 && (
              <div className="space-y-1">
                <span className="text-rose-600 dark:text-rose-400 font-semibold flex items-center gap-1">
                  <span>Extra / Misheard words ({diff.extraWords.length}):</span>
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {diff.extraWords.map((word, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 font-mono text-xs line-through border border-rose-300 dark:border-rose-800"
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

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-center">
          <div className="text-[11px] font-semibold text-slate-400 flex items-center justify-center gap-1">
            <Gauge className="w-3 h-3 text-brand-500" />
            <span>NET WPM</span>
          </div>
          <div className="text-lg font-bold font-mono text-slate-800 dark:text-slate-100 mt-0.5">
            {formatWpm(metrics.netWpm)}
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-center">
          <div className="text-[11px] font-semibold text-slate-400 flex items-center justify-center gap-1">
            <Target className="w-3 h-3 text-emerald-500" />
            <span>ACCURACY</span>
          </div>
          <div className="text-lg font-bold font-mono text-slate-800 dark:text-slate-100 mt-0.5">
            {formatAccuracy(metrics.accuracy)}
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-center">
          <div className="text-[11px] font-semibold text-slate-400 flex items-center justify-center gap-1">
            <AlertCircle className="w-3 h-3 text-rose-500" />
            <span>ERRORS</span>
          </div>
          <div className="text-lg font-bold font-mono text-slate-800 dark:text-slate-100 mt-0.5">
            {metrics.unresolvedErrors}
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-center">
          <div className="text-[11px] font-semibold text-slate-400 flex items-center justify-center gap-1">
            <Clock className="w-3 h-3 text-purple-500" />
            <span>TIME</span>
          </div>
          <div className="text-lg font-bold font-mono text-slate-800 dark:text-slate-100 mt-0.5">
            {formatTime(metrics.elapsedSeconds)}
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
        <button
          type="button"
          onClick={onRetryClip}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Retry This Clip</span>
        </button>

        {canProceed ? (
          <button
            type="button"
            onClick={onProceedNext}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold bg-brand-600 hover:bg-brand-500 text-white shadow-md transition-all active:scale-95"
          >
            <span>{isLastClip ? 'View Session Results' : 'Proceed to Next Clip'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onRetryClip}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white shadow-md transition-all active:scale-95"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Listen & Correct Mistakes</span>
          </button>
        )}
      </div>
    </div>
  );
};
