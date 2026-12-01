/**
 * VocaLearn — Compact TypingStats Strip
 * Telemetry bar displaying Net WPM, Accuracy, Errors, Sentences, Time, and Completion
 * in a clean architectural strip without heavy multi-card clutter.
 */

import React from 'react';
import type { TypingMetrics } from '../types';
import { formatAccuracy } from '../utils/typingMetrics';
import { AnimatedCounter } from '../../../components/common/AnimatedCounter';

export interface TypingStatsProps {
  metrics: TypingMetrics;
  sessionStatus: 'idle' | 'active' | 'paused' | 'completed';
  completedSentences: number;
  totalSentences: number;
  progressLabel?: string;
}

function formatElapsed(seconds: number): string {
  const rounded = Math.floor(seconds);
  const m = Math.floor(rounded / 60);
  const s = rounded % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export const TypingStats: React.FC<TypingStatsProps> = ({
  metrics,
  sessionStatus,
  completedSentences,
  totalSentences,
  progressLabel = 'Sentences',
}) => {
  const isBeforePractice = sessionStatus === 'idle' && metrics.totalKeystrokes === 0;
  const accuracyStr = isBeforePractice ? 'N/A' : formatAccuracy(metrics.accuracy);

  return (
    <div
      role="region"
      aria-label="Live typing telemetry"
      className="bg-white dark:bg-[#121218] rounded-xl border border-zinc-200/85 dark:border-white/[0.08] overflow-hidden shrink-0"
    >
      <div className="grid grid-cols-3 md:grid-cols-3 xl:grid-cols-6 divide-y sm:divide-y xl:divide-y-0 sm:divide-x divide-zinc-200/70 dark:divide-white/[0.06]">
        {/* Net WPM */}
        <div className="px-3 py-2 flex flex-col justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-500 dark:text-zinc-400">
            Net WPM
          </span>
          <div className="mt-0.5 flex items-baseline gap-1 font-mono tabular-nums">
            {isBeforePractice ? (
              <span className="text-sm sm:text-base font-semibold text-zinc-400 dark:text-zinc-500">
                N/A
              </span>
            ) : (
              <>
                <span className="text-sm sm:text-base font-bold text-brand-600 dark:text-brand-400">
                  <AnimatedCounter
                    value={metrics.netWpm}
                    durationMs={220}
                    startFromZero={false}
                  />
                </span>
                <span className="text-[10px] text-zinc-400">wpm</span>
              </>
            )}
          </div>
        </div>

        {/* Accuracy */}
        <div className="px-3 py-2 flex flex-col justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-500 dark:text-zinc-400">
            Accuracy
          </span>
          <div className="mt-0.5 font-mono tabular-nums">
            <span
              className={`text-sm sm:text-base font-bold ${
                isBeforePractice || metrics.accuracy === null
                  ? 'text-zinc-400 dark:text-zinc-500 font-semibold'
                  : metrics.accuracy >= 95
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : metrics.accuracy >= 85
                      ? 'text-amber-500'
                      : 'text-rose-500'
              }`}
            >
              {accuracyStr}
            </span>
          </div>
        </div>

        {/* Errors */}
        <div className="px-3 py-2 flex flex-col justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-500 dark:text-zinc-400">
            Errors
          </span>
          <div className="mt-0.5 flex items-baseline gap-1 font-mono tabular-nums">
            {isBeforePractice ? (
              <span className="text-sm sm:text-base font-semibold text-zinc-400 dark:text-zinc-500">
                N/A
              </span>
            ) : (
              <>
                <span
                  className={`text-sm sm:text-base font-bold ${
                    metrics.unresolvedErrors > 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-zinc-900 dark:text-zinc-100'
                  }`}
                >
                  <AnimatedCounter
                    value={metrics.unresolvedErrors}
                    durationMs={180}
                    startFromZero={false}
                  />
                </span>
                {metrics.correctedErrors > 0 && (
                  <span className="text-[10px] text-zinc-400">
                    ({metrics.correctedErrors})
                  </span>
                )}
              </>
            )}
          </div>
        </div>

        {/* Sentences */}
        <div className="px-3 py-2 flex flex-col justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-500 dark:text-zinc-400">
            {progressLabel}
          </span>
          <div className="mt-0.5 flex items-baseline gap-1 font-mono tabular-nums">
            <span className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
              {completedSentences}
            </span>
            <span className="text-[11px] text-zinc-400">/ {totalSentences}</span>
          </div>
        </div>

        {/* Time */}
        <div className="px-3 py-2 flex flex-col justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-500 dark:text-zinc-400">
            Time
          </span>
          <div className="mt-0.5 font-mono tabular-nums">
            <span
              className={`text-sm sm:text-base font-bold ${
                isBeforePractice
                  ? 'text-zinc-400 dark:text-zinc-500 font-semibold'
                  : 'text-zinc-900 dark:text-zinc-100'
              }`}
            >
              {isBeforePractice ? '00:00' : formatElapsed(metrics.elapsedSeconds)}
            </span>
          </div>
        </div>

        {/* Completion */}
        <div className="px-3 py-2 flex flex-col justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-500 dark:text-zinc-400">
            Completion
          </span>
          <div className="mt-0.5 font-mono tabular-nums">
            <span className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
              <AnimatedCounter
                value={metrics.completionPercentage}
                durationMs={220}
                suffix="%"
                startFromZero={false}
              />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
