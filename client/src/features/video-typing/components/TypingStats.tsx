/**
 * VocaLearn — TypingStats Component
 * Real-time metric counters (Net WPM, Accuracy, Unresolved Errors, Completion, Time).
 */

import React from 'react';
import { Zap, Target, AlertCircle, BarChart3, Clock, CheckCircle2 } from 'lucide-react';
import type { TypingMetrics } from '../types';
import { formatAccuracy } from '../utils/typingMetrics';

export interface TypingStatsProps {
  metrics: TypingMetrics;
  sessionStatus: 'idle' | 'active' | 'paused' | 'completed';
  completedSentences: number;
  totalSentences: number;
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
}) => {
  const accuracyStr = formatAccuracy(metrics.accuracy);
  const isIdle = sessionStatus === 'idle';

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      {/* Net WPM */}
      <div className="bg-white dark:bg-surface-cardDark p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
          <span className="text-xs font-semibold uppercase tracking-wider">Net WPM</span>
          <Zap className="w-4 h-4 text-brand-500" />
        </div>
        <div className="mt-2 flex items-baseline gap-1">
          <span className="text-2xl font-bold font-mono text-brand-600 dark:text-brand-400">
            {isIdle ? '--' : metrics.netWpm}
          </span>
          <span className="text-xs text-slate-400">wpm</span>
        </div>
      </div>

      {/* Accuracy */}
      <div className="bg-white dark:bg-surface-cardDark p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
          <span className="text-xs font-semibold uppercase tracking-wider">Accuracy</span>
          <Target className="w-4 h-4 text-emerald-500" />
        </div>
        <div className="mt-2 flex items-baseline gap-1">
          <span
            className={`text-2xl font-bold font-mono ${
              metrics.accuracy === null
                ? 'text-slate-400'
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

      {/* Unresolved Errors */}
      <div className="bg-white dark:bg-surface-cardDark p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
          <span className="text-xs font-semibold uppercase tracking-wider">Errors</span>
          <AlertCircle
            className={`w-4 h-4 ${
              metrics.unresolvedErrors > 0 ? 'text-rose-500' : 'text-slate-400'
            }`}
          />
        </div>
        <div className="mt-2 flex items-baseline gap-1">
          <span
            className={`text-2xl font-bold font-mono ${
              metrics.unresolvedErrors > 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            {metrics.unresolvedErrors}
          </span>
          {metrics.correctedErrors > 0 && (
            <span className="text-xs text-slate-400">
              ({metrics.correctedErrors} fixed)
            </span>
          )}
        </div>
      </div>

      {/* Progress */}
      <div className="bg-white dark:bg-surface-cardDark p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
          <span className="text-xs font-semibold uppercase tracking-wider">Sentences</span>
          <BarChart3 className="w-4 h-4 text-blue-500" />
        </div>
        <div className="mt-2 flex items-baseline gap-1">
          <span className="text-2xl font-bold font-mono text-slate-800 dark:text-slate-100">
            {completedSentences}
          </span>
          <span className="text-xs text-slate-400">/ {totalSentences}</span>
        </div>
      </div>

      {/* Time */}
      <div className="bg-white dark:bg-surface-cardDark p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
          <span className="text-xs font-semibold uppercase tracking-wider">Time</span>
          <Clock className="w-4 h-4 text-purple-500" />
        </div>
        <div className="mt-2 flex items-baseline gap-1">
          <span className="text-2xl font-bold font-mono text-slate-800 dark:text-slate-100">
            {isIdle ? '00:00' : formatElapsed(metrics.elapsedSeconds)}
          </span>
        </div>
      </div>

      {/* Completion */}
      <div className="bg-white dark:bg-surface-cardDark p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
          <span className="text-xs font-semibold uppercase tracking-wider">Completion</span>
          <CheckCircle2 className="w-4 h-4 text-teal-500" />
        </div>
        <div className="mt-2 flex items-baseline gap-1">
          <span className="text-2xl font-bold font-mono text-slate-800 dark:text-slate-100">
            {metrics.completionPercentage}%
          </span>
        </div>
      </div>
    </div>
  );
};

