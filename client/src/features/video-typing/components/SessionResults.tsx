/**
 * VocaLearn — SessionResults Component
 * Comprehensive post-session performance diagnostic, XP reward breakdown, and sentence analysis.
 */

import React from 'react';
import { Trophy, RotateCcw, ArrowLeft, Star, Clock, CheckCircle } from 'lucide-react';
import type { LessonSessionReport } from '../types';
import { formatAccuracy } from '../utils/typingMetrics';

export interface SessionResultsProps {
  report: LessonSessionReport;
  onRetry: () => void;
  onBackToDashboard: () => void;
}

function formatElapsed(seconds: number): string {
  const rounded = Math.floor(seconds);
  const m = Math.floor(rounded / 60);
  const s = rounded % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export const SessionResults: React.FC<SessionResultsProps> = ({
  report,
  onRetry,
  onBackToDashboard,
}) => {
  const { overallMetrics, sentenceResults, xpEarned, lessonTitle, difficulty, practiceMode } =
    report;

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fadeIn">
      {/* Celebration Header Card */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-brand-700 to-indigo-900 text-white p-8 sm:p-10 shadow-xl">
        <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center sm:text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-semibold uppercase tracking-wider">
              <Trophy className="w-3.5 h-3.5 text-amber-300" />
              <span>Session Completed</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Great Job! Lesson Finished
            </h1>
            <p className="text-brand-100 text-sm max-w-lg">
              {lessonTitle} · <span className="capitalize">{difficulty}</span> ·{' '}
              <span className="capitalize">{practiceMode} Mode</span>
            </p>
          </div>

          {/* XP Badge */}
          <div className="flex flex-col items-center justify-center p-4 sm:p-6 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 min-w-36 text-center">
            <Star className="w-8 h-8 text-amber-300 fill-amber-300 mb-1" />
            <span className="text-3xl font-extrabold font-mono tracking-tight">
              +{xpEarned}
            </span>
            <span className="text-xs uppercase tracking-wider text-brand-200 font-semibold">
              XP Earned
            </span>
          </div>
        </div>
      </div>

      {/* Primary Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* Net WPM */}
        <div className="bg-white dark:bg-surface-cardDark p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm text-center">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Net Speed
          </span>
          <div className="mt-2 text-4xl font-extrabold font-mono text-brand-600 dark:text-brand-400">
            {overallMetrics.netWpm}
          </div>
          <span className="text-xs text-slate-400">Words Per Minute</span>
        </div>

        {/* Accuracy */}
        <div className="bg-white dark:bg-surface-cardDark p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm text-center">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Accuracy
          </span>
          <div className="mt-2 text-4xl font-extrabold font-mono text-emerald-600 dark:text-emerald-400">
            {formatAccuracy(overallMetrics.accuracy)}
          </div>
          <span className="text-xs text-slate-400">
            {overallMetrics.correctCharacters}/{overallMetrics.totalKeystrokes} Keystrokes
          </span>
        </div>

        {/* Practice Time */}
        <div className="bg-white dark:bg-surface-cardDark p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm text-center">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Active Time
          </span>
          <div className="mt-2 text-4xl font-extrabold font-mono text-purple-600 dark:text-purple-400">
            {formatElapsed(overallMetrics.elapsedSeconds)}
          </div>
          <span className="text-xs text-slate-400">Minutes : Seconds</span>
        </div>

        {/* Keystrokes & Errors */}
        <div className="bg-white dark:bg-surface-cardDark p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm text-center">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Mistakes Corrected
          </span>
          <div className="mt-2 text-4xl font-extrabold font-mono text-amber-500">
            {overallMetrics.correctedErrors}
          </div>
          <span className="text-xs text-slate-400">
            of {overallMetrics.rawErrors} Raw Errors
          </span>
        </div>
      </div>

      {/* Sentence Breakdown Table */}
      <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-brand-500" />
            <span>Sentence Analysis</span>
          </h2>
          <span className="text-xs text-slate-400">
            {sentenceResults.length} Sentences Practiced
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                <th className="pb-3 pl-2">#</th>
                <th className="pb-3">Sentence Text</th>
                <th className="pb-3 text-right">Net WPM</th>
                <th className="pb-3 text-right">Accuracy</th>
                <th className="pb-3 text-right">Time</th>
                <th className="pb-3 text-right pr-2">Errors</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {sentenceResults.map((item, idx) => (
                <tr
                  key={item.segmentId + idx}
                  className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-3 pl-2 font-mono text-xs text-slate-400">
                    {idx + 1}
                  </td>
                  <td className="py-3 font-medium text-slate-800 dark:text-slate-200 max-w-xs md:max-w-md truncate">
                    {item.targetText}
                  </td>
                  <td className="py-3 text-right font-mono font-semibold text-brand-600 dark:text-brand-400">
                    {item.metrics.netWpm}
                  </td>
                  <td className="py-3 text-right font-mono text-emerald-600 dark:text-emerald-400">
                    {formatAccuracy(item.metrics.accuracy)}
                  </td>
                  <td className="py-3 text-right font-mono text-slate-500 dark:text-slate-400 text-xs">
                    <span className="inline-flex items-center gap-1 justify-end">
                      <Clock className="w-3 h-3" />
                      {formatElapsed(item.metrics.elapsedSeconds)}
                    </span>
                  </td>
                  <td className="py-3 text-right pr-2 font-mono text-xs">
                    {item.metrics.unresolvedErrors > 0 ? (
                      <span className="text-rose-500 font-semibold">
                        {item.metrics.unresolvedErrors}
                      </span>
                    ) : (
                      <span className="text-emerald-500">0</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Navigation & Action Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
        <button
          onClick={onRetry}
          type="button"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-semibold bg-brand-600 hover:bg-brand-700 text-white shadow-md hover:shadow-lg transition-all"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Practice Again</span>
        </button>

        <button
          onClick={onBackToDashboard}
          type="button"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-semibold bg-white dark:bg-surface-cardDark hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-sm transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Dashboard</span>
        </button>
      </div>
    </div>
  );
};

