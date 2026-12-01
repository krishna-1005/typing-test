/**
 * VocaLearn — SessionResults Component
 * Consolidated post-session performance diagnostic shown after completing the final sentence:
 * - Overall Net/Gross WPM, Accuracy, Total Errors, Sentences Completed %, Total Time & Word Precision
 * - Sentence-by-sentence velocity & accuracy chart
 * - Areas That Need Improvement based on genuine missed/extra/skipped words
 * - Full sentence-by-sentence transcript vs typed answer and word-by-word error analysis
 */

import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  Trophy,
  RotateCcw,
  ArrowLeft,
  Star,
  Clock,
  CheckCircle,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  Target,
  Sparkles,
  CheckCircle2,
  SkipForward,
} from 'lucide-react';
import type { LessonSessionReport } from '../types';
import { formatAccuracy } from '../utils/typingMetrics';
import { computeWordDiff } from '../utils/wordDiff';
import {
  analyzeSessionImprovements,
  resolveSentenceCompletionStatus,
} from '../utils/smartSentenceSession';
import { AnimatedCounter } from '../../../components/common/AnimatedCounter';
import type { StoredPracticeSession } from '../../../services/sessionHistoryService';

export interface SessionResultsProps {
  report: LessonSessionReport;
  previousSession?: StoredPracticeSession | null;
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
  previousSession = null,
  onRetry,
  onBackToDashboard,
}) => {
  const {
    overallMetrics,
    sentenceResults,
    xpEarned,
    lessonTitle,
    difficulty,
    practiceMode,
    totalSentences,
  } = report;

  const expectedSentenceCount = Math.max(
    sentenceResults.length,
    totalSentences ?? sentenceResults.length
  );

  const sentenceBreakdowns = useMemo(() => {
    const items = sentenceResults.map((item, idx) => {
      const diff = computeWordDiff(item.targetText, item.typedText);
      const missingWords = item.missingWords ?? diff.missingWords;
      const extraWords = item.extraWords ?? diff.extraWords;
      const status =
        item.completionStatus ??
        resolveSentenceCompletionStatus(
          item.typedText,
          diff.isExactMatch,
          item.metrics.unresolvedErrors
        );

      const errorCount = Math.max(
        item.metrics.unresolvedErrors,
        missingWords.length + extraWords.length
      );

      return {
        index: idx,
        item,
        diff,
        missingWords,
        extraWords,
        status,
        errorCount,
      };
    });

    const totalTargetWords = items.reduce((sum, entry) => sum + entry.diff.targetWords.length, 0);
    const totalCorrectWords = items.reduce((sum, entry) => sum + entry.diff.correctWordsCount, 0);

    return {
      items,
      totalTargetWords,
      totalCorrectWords,
    };
  }, [sentenceResults]);

  const improvementSummary = useMemo(
    () => analyzeSessionImprovements(sentenceResults, expectedSentenceCount),
    [sentenceResults, expectedSentenceCount]
  );

  const sentenceChartData = useMemo(
    () =>
      sentenceResults.map((item, idx) => ({
        clip: `#${idx + 1}`,
        wpm: Math.round(item.metrics.netWpm),
        accuracy:
          typeof item.metrics.accuracy === 'number'
            ? Number(item.metrics.accuracy.toFixed(1))
            : 0,
      })),
    [sentenceResults]
  );

  // Genuine delta vs real prior session only when previousSession is provided
  const wpmDelta =
    previousSession !== null
      ? Math.round(overallMetrics.netWpm - previousSession.overallMetrics.netWpm)
      : null;

  const accuracyDelta =
    previousSession !== null &&
    typeof overallMetrics.accuracy === 'number' &&
    typeof previousSession.overallMetrics.accuracy === 'number'
      ? Number((overallMetrics.accuracy - previousSession.overallMetrics.accuracy).toFixed(1))
      : null;

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-fadeSlideUp">
      {/* Studio Summary Header Card */}
      <div className="relative overflow-hidden rounded-3xl bg-zinc-950 dark:bg-surface-cardDark border border-zinc-800 dark:border-white/[0.1] text-white p-7 sm:p-10 shadow-studio-dark">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-brand-600/20 blur-3xl"
        />

        <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-2.5 text-center sm:text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.08] border border-white/[0.1] text-[11px] font-semibold uppercase tracking-wider text-brand-300">
              <Trophy className="w-3.5 h-3.5 text-amber-300" />
              <span>Session Completed</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Lesson Diagnostic Summary
            </h1>
            <p className="text-zinc-400 text-sm max-w-xl">
              {lessonTitle} · <span className="capitalize text-zinc-200">{difficulty}</span> ·{' '}
              <span className="capitalize text-zinc-200">{practiceMode} Mode</span>
            </p>

            {/* Real History Comparison Pill (only rendered if real prior history exists) */}
            {previousSession && wpmDelta !== null && (
              <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs">
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-mono tabular-nums ${
                    wpmDelta >= 0
                      ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                      : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                  }`}
                >
                  {wpmDelta >= 0 ? (
                    <TrendingUp className="w-3.5 h-3.5" />
                  ) : (
                    <TrendingDown className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {wpmDelta >= 0 ? '+' : ''}
                    {wpmDelta} WPM vs previous ({Math.round(previousSession.overallMetrics.netWpm)})
                  </span>
                </span>

                {accuracyDelta !== null && (
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-mono tabular-nums ${
                      accuracyDelta >= 0
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                        : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                    }`}
                  >
                    {accuracyDelta >= 0 ? '+' : ''}
                    {accuracyDelta}% accuracy vs previous
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Session XP Card */}
          <div className="flex flex-col items-center justify-center px-7 py-5 rounded-2xl bg-white/[0.06] border border-white/[0.1] min-w-[156px] text-center">
            <Star className="w-6 h-6 text-amber-300 fill-amber-300 mb-1.5" />
            <span className="text-3xl font-bold font-mono tracking-tight">
              <AnimatedCounter value={xpEarned} prefix="+" />
            </span>
            <span className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold mt-0.5">
              Session XP
            </span>
          </div>
        </div>
      </div>

      {/* Primary Metrics Grid (Net WPM, Gross WPM, Accuracy, Total Errors, Sentences Completed, Total Time) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="bg-white dark:bg-surface-cardDark p-4 rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] text-center">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500 dark:text-zinc-400">
            Net Speed
          </span>
          <div className="mt-1.5 text-2xl font-bold font-mono text-brand-600 dark:text-brand-400 tabular-nums">
            <AnimatedCounter value={overallMetrics.netWpm} />
          </div>
          <span className="text-[11px] text-zinc-400">Net WPM</span>
        </div>

        <div className="bg-white dark:bg-surface-cardDark p-4 rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] text-center">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500 dark:text-zinc-400">
            Gross Speed
          </span>
          <div className="mt-1.5 text-2xl font-bold font-mono text-zinc-900 dark:text-white tabular-nums">
            <AnimatedCounter value={overallMetrics.wpm} />
          </div>
          <span className="text-[11px] text-zinc-400">Gross WPM</span>
        </div>

        <div className="bg-white dark:bg-surface-cardDark p-4 rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] text-center">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500 dark:text-zinc-400">
            Accuracy
          </span>
          <div className="mt-1.5 text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
            {overallMetrics.accuracy !== null ? (
              <AnimatedCounter value={overallMetrics.accuracy} decimals={1} suffix="%" />
            ) : (
              formatAccuracy(overallMetrics.accuracy)
            )}
          </div>
          <span className="text-[11px] text-zinc-400 font-mono tabular-nums">
            {overallMetrics.correctCharacters}/{overallMetrics.totalKeystrokes} keys
          </span>
        </div>

        <div className="bg-white dark:bg-surface-cardDark p-4 rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] text-center">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500 dark:text-zinc-400">
            Total Errors
          </span>
          <div
            className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${
              improvementSummary.totalErrorCount > 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {improvementSummary.totalErrorCount}
          </div>
          <span className="text-[11px] text-zinc-400 font-mono tabular-nums">
            {overallMetrics.correctedErrors} fixed
          </span>
        </div>

        <div className="bg-white dark:bg-surface-cardDark p-4 rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] text-center">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500 dark:text-zinc-400">
            Sentences
          </span>
          <div className="mt-1.5 text-2xl font-bold font-mono text-zinc-900 dark:text-white tabular-nums">
            {sentenceResults.length}
            <span className="text-sm text-zinc-400 font-normal">/{expectedSentenceCount}</span>
          </div>
          <span className="text-[11px] text-zinc-400 font-mono tabular-nums">
            {improvementSummary.completionRate}% completed
          </span>
        </div>

        <div className="bg-white dark:bg-surface-cardDark p-4 rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] text-center">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500 dark:text-zinc-400">
            Word Precision
          </span>
          <div className="mt-1.5 text-2xl font-bold font-mono text-zinc-900 dark:text-white tabular-nums">
            {sentenceBreakdowns.totalCorrectWords}
            <span className="text-sm text-zinc-400 font-normal">
              /{sentenceBreakdowns.totalTargetWords}
            </span>
          </div>
          <span className="text-[11px] text-zinc-400 font-mono tabular-nums">
            Time {formatElapsed(overallMetrics.elapsedSeconds)}
          </span>
        </div>
      </div>

      {/* Per-Sentence Chart Visualization */}
      {sentenceChartData.length > 0 && (
        <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-6 border border-zinc-200/80 dark:border-white/[0.08] shadow-studio dark:shadow-studio-dark">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                Sentence-by-Sentence Velocity & Accuracy
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Recorded Net WPM and precision across every phrase in this session
              </p>
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sentenceChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(161,161,170,0.16)" vertical={false} />
                <XAxis dataKey="clip" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#71717a' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#71717a' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#16161e',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '12px',
                    color: '#f4f4f5',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="wpm" name="Net WPM" fill="#7c3aed" radius={[6, 6, 0, 0]} />
                <Bar dataKey="accuracy" name="Accuracy %" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Areas That Need Improvement */}
      <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-6 border border-zinc-200/80 dark:border-white/[0.08] shadow-studio dark:shadow-studio-dark space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-zinc-950 dark:text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-brand-500" />
              <span>Areas That Need Improvement</span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Diagnostic summary built strictly from words missed, misspelled, or skipped during this lesson
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
              {improvementSummary.exactCount} Exact
            </span>
            {improvementSummary.withErrorsCount > 0 && (
              <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20">
                {improvementSummary.withErrorsCount} With Mistakes
              </span>
            )}
            {improvementSummary.skippedCount > 0 && (
              <span className="px-2.5 py-1 rounded-lg bg-zinc-500/10 text-zinc-600 dark:text-zinc-300 border border-zinc-500/20">
                {improvementSummary.skippedCount} Skipped
              </span>
            )}
          </div>
        </div>

        <ul className="space-y-2">
          {improvementSummary.recommendations.map((rec, i) => (
            <li
              key={i}
              className="flex items-start gap-2.5 text-sm text-zinc-700 dark:text-zinc-200 bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/70 dark:border-white/[0.06] rounded-xl px-4 py-3"
            >
              <Sparkles className="w-4 h-4 text-brand-500 shrink-0 mt-0.5" />
              <span>{rec}</span>
            </li>
          ))}
        </ul>

        {(improvementSummary.frequentMissingWords.length > 0 ||
          improvementSummary.frequentExtraWords.length > 0 ||
          improvementSummary.challengingSentenceNumbers.length > 0) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            {improvementSummary.frequentMissingWords.length > 0 && (
              <div className="p-4 rounded-xl bg-amber-500/[0.05] border border-amber-500/20 space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 block">
                  Missing / Unheard Words
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {improvementSummary.frequentMissingWords.map((entry) => (
                    <span
                      key={entry.word}
                      className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-900 dark:text-amber-200 font-mono text-xs"
                    >
                      {entry.word}
                      {entry.count > 1 ? ` ×${entry.count}` : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {improvementSummary.frequentExtraWords.length > 0 && (
              <div className="p-4 rounded-xl bg-rose-500/[0.05] border border-rose-500/20 space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300 block">
                  Misspelled / Extra Words
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {improvementSummary.frequentExtraWords.map((entry) => (
                    <span
                      key={entry.word}
                      className="px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-800 dark:text-rose-200 font-mono text-xs"
                    >
                      {entry.word}
                      {entry.count > 1 ? ` ×${entry.count}` : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Sentence-by-Sentence Performance & Word-by-Word Error Analysis */}
      <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-6 border border-zinc-200/80 dark:border-white/[0.08] shadow-studio dark:shadow-studio-dark space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-zinc-950 dark:text-white flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-brand-500" />
            <span>Sentence-by-Sentence Performance &amp; Word Analysis</span>
          </h2>
          <span className="text-xs font-mono text-zinc-400 tabular-nums">
            {sentenceResults.length} / {expectedSentenceCount} Sentences Reviewed
          </span>
        </div>

        <div className="space-y-4">
          {sentenceBreakdowns.items.map(
            ({ index, item, diff, missingWords, extraWords, status, errorCount }) => (
              <div
                key={`${item.segmentId}-${item.sentenceIndex}-${index}`}
                className="p-4 sm:p-5 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-zinc-50/70 dark:bg-white/[0.02] space-y-3"
              >
                {/* Sentence Header Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="px-2 py-0.5 rounded bg-zinc-200/70 dark:bg-white/[0.08] font-mono text-xs font-semibold text-zinc-700 dark:text-zinc-200 tabular-nums">
                      #{index + 1}
                    </span>
                    {status === 'exact' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 text-xs font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Exact Match
                      </span>
                    ) : status === 'skipped' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-zinc-500/12 text-zinc-600 dark:text-zinc-300 border border-zinc-500/25 text-xs font-semibold">
                        <SkipForward className="w-3.5 h-3.5" />
                        Skipped
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/25 text-xs font-semibold">
                        <AlertCircle className="w-3.5 h-3.5" />
                        Completed With Errors
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                    <span className="text-brand-600 dark:text-brand-400 font-semibold">
                      {item.metrics.netWpm} WPM
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      {formatAccuracy(item.metrics.accuracy)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-zinc-500 dark:text-zinc-400">
                      <Clock className="w-3 h-3" />
                      {formatElapsed(item.metrics.elapsedSeconds)}
                    </span>
                    <span
                      className={
                        errorCount > 0
                          ? 'text-rose-500 font-semibold'
                          : 'text-emerald-500 font-semibold'
                      }
                    >
                      {errorCount} {errorCount === 1 ? 'error' : 'errors'}
                    </span>
                  </div>
                </div>

                {/* Expected vs User Submitted Transcript */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-white dark:bg-[#0e0e14] border border-zinc-200/70 dark:border-white/[0.06] space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">
                      Correct Spoken Transcript
                    </span>
                    <p className="font-mono text-sm text-zinc-900 dark:text-zinc-100 leading-relaxed">
                      {item.targetText}
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-white dark:bg-[#0e0e14] border border-zinc-200/70 dark:border-white/[0.06] space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block">
                      Your Submitted Answer
                    </span>
                    <p className="font-mono text-sm text-zinc-900 dark:text-zinc-100 leading-relaxed">
                      {item.typedText.trim().length > 0 ? (
                        item.typedText
                      ) : (
                        <span className="italic text-zinc-400">No answer submitted</span>
                      )}
                    </p>
                  </div>
                </div>

                {/* Word-by-Word Comparison Tokens */}
                <div className="space-y-2 pt-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                    Word-by-Word Error Analysis
                  </span>
                  <div className="flex flex-wrap gap-1.5 leading-relaxed">
                    {diff.tokens.map((tok, tokenIdx) => {
                      if (tok.status === 'correct') {
                        return (
                          <span
                            key={tokenIdx}
                            className="px-2 py-0.5 rounded bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-mono text-xs"
                          >
                            {tok.word}
                          </span>
                        );
                      }
                      if (tok.status === 'missing') {
                        return (
                          <span
                            key={tokenIdx}
                            className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-dashed border-amber-500/40 font-mono text-xs"
                            title="Missing word"
                          >
                            +{tok.word}
                          </span>
                        );
                      }
                      return (
                        <span
                          key={tokenIdx}
                          className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300 line-through font-mono text-xs"
                          title="Extra or misspelled word"
                        >
                          {tok.word}
                        </span>
                      );
                    })}
                  </div>

                  {(missingWords.length > 0 || extraWords.length > 0) && (
                    <div className="flex flex-wrap gap-3 text-[11px] font-mono text-zinc-500 dark:text-zinc-400 pt-1">
                      {missingWords.length > 0 && (
                        <span>
                          Missing:{' '}
                          <strong className="text-amber-600 dark:text-amber-300">
                            {missingWords.join(', ')}
                          </strong>
                        </span>
                      )}
                      {extraWords.length > 0 && (
                        <span>
                          Extra / Misspelled:{' '}
                          <strong className="text-rose-600 dark:text-rose-300">
                            {extraWords.join(', ')}
                          </strong>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )
          )}
        </div>
      </div>

      {/* Navigation Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
        <button
          onClick={onRetry}
          type="button"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold bg-brand-600 hover:bg-brand-700 text-white shadow-sm transition-all"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Practice Again</span>
        </button>

        <button
          onClick={onBackToDashboard}
          type="button"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold bg-white dark:bg-surface-cardDark hover:bg-zinc-100 dark:hover:bg-white/[0.06] text-zinc-800 dark:text-zinc-100 border border-zinc-200/80 dark:border-white/[0.1] shadow-sm transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Dashboard</span>
        </button>
      </div>
    </div>
  );
};
