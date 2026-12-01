/**
 * VocaLearn — Smart Sentence Continuous Session State & Evaluation Helpers
 * Evaluates each sentence submission silently, deduplicates per-sentence results
 * on backward navigation or repeat Enter presses, advances seamlessly to the next clip,
 * and builds the consolidated final diagnostic report after the last sentence.
 */

import type {
  LessonSessionReport,
  PracticeMode,
  SentenceCompletionStatus,
  SentenceSessionResult,
  TranscriptSegment,
  TypingMetrics,
  VideoLesson,
} from '../types';
import {
  aggregateSessionMetrics,
  calculateXpReward,
  computeTypingMetrics,
} from './typingMetrics';
import { computeWordDiff, normalizeWord } from './wordDiff';

export interface EvaluateSmartSentenceParams {
  segment: TranscriptSegment;
  sentenceIndex: number;
  typedText: string;
  elapsedSeconds: number;
  rawErrors: number;
  totalKeystrokes: number;
  mode: PracticeMode;
  replayCount?: number;
  metricsOverride?: TypingMetrics;
}

export interface SubmitSmartSentenceParams {
  segments: TranscriptSegment[];
  currentSegmentIndex: number;
  existingResults: SentenceSessionResult[];
  typedText: string;
  elapsedSeconds: number;
  rawErrors: number;
  totalKeystrokes: number;
  mode: PracticeMode;
  replayCount?: number;
  metricsOverride?: TypingMetrics;
}

export interface SmartSentenceStepTransition {
  action: 'advance' | 'complete';
  nextSegmentIndex: number;
  results: SentenceSessionResult[];
  submittedEntry: SentenceSessionResult;
}

export interface WordIssueCount {
  word: string;
  count: number;
}

export interface SessionImprovementSummary {
  exactCount: number;
  withErrorsCount: number;
  skippedCount: number;
  totalErrorCount: number;
  completionRate: number;
  frequentMissingWords: WordIssueCount[];
  frequentExtraWords: WordIssueCount[];
  challengingSentenceNumbers: number[];
  recommendations: string[];
}

/**
 * Resolves honest completion status for a submitted sentence.
 */
export function resolveSentenceCompletionStatus(
  typedText: string,
  isExactWordMatch: boolean,
  unresolvedErrors: number
): SentenceCompletionStatus {
  if (typedText.trim().length === 0) {
    return 'skipped';
  }
  if (isExactWordMatch && unresolvedErrors === 0) {
    return 'exact';
  }
  return 'completed-with-errors';
}

/**
 * Evaluates a single Smart Sentence submission without blocking on mistakes or empty input.
 */
export function evaluateSmartSentenceSubmission(
  params: EvaluateSmartSentenceParams
): SentenceSessionResult {
  const {
    segment,
    sentenceIndex,
    typedText,
    elapsedSeconds,
    rawErrors,
    totalKeystrokes,
    mode,
    replayCount = 0,
    metricsOverride,
  } = params;

  const targetText = segment.text;
  const metrics =
    metricsOverride ??
    computeTypingMetrics({
      target: targetText,
      typed: typedText,
      elapsedSeconds,
      rawErrors,
      totalKeystrokes,
      mode,
    });

  const diff = computeWordDiff(targetText, typedText);
  const completionStatus = resolveSentenceCompletionStatus(
    typedText,
    diff.isExactMatch,
    metrics.unresolvedErrors
  );

  return {
    segmentId: segment.id,
    sentenceIndex,
    targetText,
    typedText,
    metrics,
    replayCount,
    missingWords: diff.missingWords,
    extraWords: diff.extraWords,
    completionStatus,
  };
}

/**
 * Inserts or replaces a result keyed by `sentenceIndex` (or `segmentId`)
 * so navigating backward or pressing Enter repeatedly never creates duplicate results.
 */
export function upsertSentenceResult(
  existingResults: SentenceSessionResult[],
  nextResult: SentenceSessionResult
): SentenceSessionResult[] {
  const filtered = existingResults.filter(
    (item) =>
      item.sentenceIndex !== nextResult.sentenceIndex &&
      item.segmentId !== nextResult.segmentId
  );
  return [...filtered, nextResult].sort((a, b) => a.sentenceIndex - b.sentenceIndex);
}

/**
 * Computes the next continuous practice state for Smart Sentence submission.
 * Never blocks on incorrect, misspelled, reordered, missing, or empty input.
 */
export function submitSmartSentenceStep(
  params: SubmitSmartSentenceParams
): SmartSentenceStepTransition | null {
  const { segments, currentSegmentIndex, existingResults, ...rest } = params;
  const segment = segments[currentSegmentIndex];
  if (!segment) {
    return null;
  }

  const submittedEntry = evaluateSmartSentenceSubmission({
    segment,
    sentenceIndex: currentSegmentIndex,
    ...rest,
  });

  const results = upsertSentenceResult(existingResults, submittedEntry);
  const nextIndex = currentSegmentIndex + 1;

  if (nextIndex < segments.length) {
    return {
      action: 'advance',
      nextSegmentIndex: nextIndex,
      results,
      submittedEntry,
    };
  }

  return {
    action: 'complete',
    nextSegmentIndex: currentSegmentIndex,
    results,
    submittedEntry,
  };
}

/**
 * Builds the consolidated final LessonSessionReport from collected sentence results.
 */
export function buildSmartSentenceReport(params: {
  lesson: VideoLesson;
  practiceMode: PracticeMode;
  results: SentenceSessionResult[];
  completedAt?: string;
}): LessonSessionReport {
  const { lesson, practiceMode, results, completedAt = new Date().toISOString() } = params;
  const sortedResults = [...results].sort((a, b) => a.sentenceIndex - b.sentenceIndex);
  const overallMetrics = aggregateSessionMetrics(sortedResults);
  const xpEarned = calculateXpReward(overallMetrics, lesson.difficulty);
  const totalReplays = sortedResults.reduce((acc, item) => acc + (item.replayCount || 0), 0);

  return {
    lessonId: lesson.id,
    lessonTitle: lesson.title,
    difficulty: lesson.difficulty,
    practiceMode,
    overallMetrics,
    sentenceResults: sortedResults,
    totalSentences: lesson.segments.length,
    totalReplays,
    xpEarned,
    completedAt,
  };
}

/**
 * Extracts real word-level error patterns, completion counts, and targeted
 * improvement guidance from completed session results.
 */
export function analyzeSessionImprovements(
  sentenceResults: SentenceSessionResult[],
  totalSentencesInLesson?: number
): SessionImprovementSummary {
  const totalSlots = Math.max(
    sentenceResults.length,
    totalSentencesInLesson ?? sentenceResults.length,
    1
  );

  let exactCount = 0;
  let withErrorsCount = 0;
  let skippedCount = 0;
  let totalErrorCount = 0;

  const missingMap = new Map<string, { display: string; count: number }>();
  const extraMap = new Map<string, { display: string; count: number }>();
  const challengingSentenceNumbers: number[] = [];

  for (let idx = 0; idx < sentenceResults.length; idx++) {
    const item = sentenceResults[idx];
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

    if (status === 'exact') {
      exactCount += 1;
    } else if (status === 'skipped') {
      skippedCount += 1;
      challengingSentenceNumbers.push(idx + 1);
    } else {
      withErrorsCount += 1;
      challengingSentenceNumbers.push(idx + 1);
    }

    const sentenceErrors = Math.max(
      item.metrics.unresolvedErrors,
      missingWords.length + extraWords.length
    );
    totalErrorCount += sentenceErrors;

    for (const word of missingWords) {
      const key = normalizeWord(word) || word.toLowerCase();
      const prev = missingMap.get(key);
      missingMap.set(key, { display: prev?.display ?? word, count: (prev?.count ?? 0) + 1 });
    }

    for (const word of extraWords) {
      const key = normalizeWord(word) || word.toLowerCase();
      const prev = extraMap.get(key);
      extraMap.set(key, { display: prev?.display ?? word, count: (prev?.count ?? 0) + 1 });
    }
  }

  const sortIssues = (map: Map<string, { display: string; count: number }>): WordIssueCount[] =>
    Array.from(map.values())
      .sort((a, b) => b.count - a.count || a.display.localeCompare(b.display))
      .slice(0, 8)
      .map((entry) => ({ word: entry.display, count: entry.count }));

  const frequentMissingWords = sortIssues(missingMap);
  const frequentExtraWords = sortIssues(extraMap);

  const attemptedOrCompleted = sentenceResults.length;
  const completionRate = Math.round((attemptedOrCompleted / totalSlots) * 100);

  const recommendations: string[] = [];
  if (skippedCount > 0) {
    recommendations.push(
      `You skipped ${skippedCount} ${skippedCount === 1 ? 'sentence' : 'sentences'}. Replay fast dialogue at 0.75x speed to catch spoken words before advancing.`
    );
  }
  if (frequentMissingWords.length > 0) {
    const sample = frequentMissingWords
      .slice(0, 3)
      .map((w) => `"${w.word}"`)
      .join(', ');
    recommendations.push(
      `Focus on unstressed or quick words you missed most often (${sample}).`
    );
  }
  if (frequentExtraWords.length > 0) {
    const sample = frequentExtraWords
      .slice(0, 3)
      .map((w) => `"${w.word}"`)
      .join(', ');
    recommendations.push(
      `Double-check spelling and word substitutions flagged during review (${sample}).`
    );
  }
  if (recommendations.length === 0 && sentenceResults.length > 0) {
    recommendations.push(
      'Clean transcription accuracy across all sentences. Try increasing playback speed to 1.25x or switching to Continuous Listening Mode for an added challenge.'
    );
  }

  return {
    exactCount,
    withErrorsCount,
    skippedCount,
    totalErrorCount,
    completionRate,
    frequentMissingWords,
    frequentExtraWords,
    challengingSentenceNumbers,
    recommendations,
  };
}

