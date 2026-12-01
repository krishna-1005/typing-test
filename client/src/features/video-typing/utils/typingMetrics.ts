/**
 * VocaLearn — Module 1: Deterministic Typing Calculation Utilities
 * Pure mathematical functions for WPM, Net WPM, accuracy, character status and keystroke analysis.
 */

import type {
  EvaluatedCharacter,
  KeystrokeStats,
  TypingMetrics,
  PracticeMode,
  SentenceSessionResult,
  LessonDifficulty,
} from '../types';

/** Standard typing word length in characters (international standard) */
export const STANDARD_WORD_LENGTH = 5;

/** Minimum time threshold in seconds before calculating non-zero WPM (avoids division by tiny fractions) */
export const MIN_CALCULATION_SECONDS = 1.0;

/**
 * Evaluates each character in the target sentence against the user's typed string.
 *
 * @param target The reference sentence string.
 * @param typed The string currently entered by the user.
 * @returns Array of EvaluatedCharacter with exact statuses ('correct', 'incorrect', 'cursor', 'pending').
 */
const NON_ALNUM_SPACE_REGEX = /[^\p{L}\p{N}\s]/gu;
const ALNUM_CHAR_REGEX = /[\p{L}\p{N}]/u;

/**
 * Normalizes text for flexible typing comparison:
 * lowercase, removes punctuation/special characters, collapses whitespace, and trims.
 * Never mutate stored transcripts with this value; use only for comparisons.
 */
export function normalizeTypingText(text: string): string {
  return text
    .toLowerCase()
    .replace(NON_ALNUM_SPACE_REGEX, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface TypedCharacterFeedback {
  char: string;
  isMatch: boolean;
  index: number;
}

/**
 * Evaluates each character the user typed against the normalized target without
 * revealing untyped target characters. Optional uppercase, punctuation, special
 * characters, and extra/leading spaces are accepted as matches.
 */
export function evaluateTypedCharacters(
  target: string,
  typed: string
): TypedCharacterFeedback[] {
  const normTarget = normalizeTypingText(target);
  let normIdx = 0;
  let hasNormalizedContent = false;
  let lastWasSpace = false;

  return typed.split('').map((char, index) => {
    if (ALNUM_CHAR_REGEX.test(char)) {
      const expected = normTarget[normIdx];
      const isMatch = expected !== undefined && char.toLowerCase() === expected;
      normIdx++;
      hasNormalizedContent = true;
      lastWasSpace = false;
      return { char, isMatch, index };
    }

    if (/\s/.test(char)) {
      // Leading or repeated spaces are ignored in flexible comparison
      if (!hasNormalizedContent || lastWasSpace) {
        return { char, isMatch: true, index };
      }
      lastWasSpace = true;
      if (normTarget[normIdx] === ' ') {
        normIdx++;
        return { char, isMatch: true, index };
      }
      // Extra space inside a word or after sentence end: keep optional if already past word boundary?
      // Wait: typing a space in the middle of a word breaks word boundaries unless ignored or mismatched.
      // Advancing normIdx only if target expects a space means an unwanted space mid-word causes subsequent letters to shift or can be flagged here:
      return { char, isMatch: normIdx >= normTarget.length, index };
    }

    // Punctuation or special characters are optional and ignored in comparison
    return { char, isMatch: true, index };
  });
}

function getComparableKeystrokes(typed: string, totalKeystrokes: number): number {
  const normTyped = normalizeTypingText(typed);
  const ignoredCharCount = Math.max(0, typed.length - normTyped.length);
  return Math.max(normTyped.length, totalKeystrokes - ignoredCharCount);
}

/**
 * Extracts normalized characters from user input while preserving each character's original casing.
 */
function extractNormalizedCharsPreservingCase(text: string): string[] {
  const chars: string[] = [];
  let hasContent = false;
  let pendingSpace = false;

  for (const ch of text) {
    if (ALNUM_CHAR_REGEX.test(ch)) {
      if (hasContent && pendingSpace) {
        chars.push(' ');
      }
      chars.push(ch);
      hasContent = true;
      pendingSpace = false;
    } else if (/\s/.test(ch)) {
      if (hasContent) {
        pendingSpace = true;
      }
    }
  }

  return chars;
}

export function evaluateCharacters(target: string, typed: string): EvaluatedCharacter[] {
  const targetChars = target.split('');
  const normTarget = normalizeTypingText(target);
  const normTypedChars = extractNormalizedCharsPreservingCase(typed);

  // Precompute whether any required normalized character exists at or after each target index
  const hasRemainingNormalizedAfter = new Array<boolean>(targetChars.length).fill(false);
  let seenAlnumFromRight = false;
  for (let i = targetChars.length - 1; i >= 0; i--) {
    hasRemainingNormalizedAfter[i] = seenAlnumFromRight;
    if (ALNUM_CHAR_REGEX.test(targetChars[i])) {
      seenAlnumFromRight = true;
    }
  }

  let normIdx = 0;
  let cursorPlaced = false;
  let hasNormalizedTargetContent = false;
  let lastTargetWasSpace = false;

  return targetChars.map((char, index) => {
    const isAlnum = ALNUM_CHAR_REGEX.test(char);
    const isWordSeparatorSpace =
      /\s/.test(char) &&
      hasNormalizedTargetContent &&
      !lastTargetWasSpace &&
      hasRemainingNormalizedAfter[index];

    if (isAlnum || isWordSeparatorSpace) {
      hasNormalizedTargetContent = true;
      lastTargetWasSpace = isWordSeparatorSpace;

      if (normIdx < normTypedChars.length) {
        const typedChar = normTypedChars[normIdx];
        normIdx++;
        const isMatch = typedChar.toLowerCase() === char.toLowerCase();
        return {
          char,
          typedChar,
          status: isMatch ? 'correct' : 'incorrect',
          index,
        };
      }

      if (!cursorPlaced) {
        cursorPlaced = true;
        return {
          char,
          status: 'cursor',
          index,
        };
      }

      return {
        char,
        status: 'pending',
        index,
      };
    }

    // Optional punctuation, special characters, or redundant whitespace in target
    if (normIdx < normTypedChars.length || (!hasRemainingNormalizedAfter[index] && normIdx >= normTarget.length)) {
      return {
        char,
        typedChar: char,
        status: 'correct',
        index,
      };
    }

    if (!cursorPlaced) {
      cursorPlaced = true;
      return {
        char,
        status: 'cursor',
        index,
      };
    }

    return {
      char,
      status: 'pending',
      index,
    };
  });
}

/**
 * Calculates current character and error breakdown.
 * Strictly separates raw keystroke errors from currently unresolved errors.
 */
export function calculateKeystrokeStats(
  target: string,
  typed: string,
  rawErrors: number,
  totalKeystrokes: number
): KeystrokeStats {
  const normTarget = normalizeTypingText(target);
  const normTyped = normalizeTypingText(typed);

  let correctCharacters = 0;
  let unresolvedErrors = 0;

  const compareLength = Math.min(normTarget.length, normTyped.length);

  for (let i = 0; i < compareLength; i++) {
    if (normTyped[i] === normTarget[i]) {
      correctCharacters++;
    } else {
      unresolvedErrors++;
    }
  }

  // Any overflow characters typed beyond normalized target length are also unresolved errors
  if (normTyped.length > normTarget.length) {
    unresolvedErrors += normTyped.length - normTarget.length;
  }

  // Corrected errors = errors that were once made (rawErrors) but are no longer active in typed string
  const correctedErrors = Math.max(0, rawErrors - unresolvedErrors);

  return {
    totalKeystrokes,
    correctCharacters,
    rawErrors,
    unresolvedErrors,
    correctedErrors,
  };
}

/**
 * Gross WPM = (Total Keystrokes / STANDARD_WORD_LENGTH) / Minutes Elapsed
 * Safely guards against zero duration, zero keystrokes, and durations below MIN_CALCULATION_SECONDS.
 */
export function calculateGrossWpm(totalKeystrokes: number, elapsedSeconds: number): number {
  if (elapsedSeconds < MIN_CALCULATION_SECONDS || totalKeystrokes <= 0) {
    return 0;
  }

  const minutes = elapsedSeconds / 60;
  if (minutes <= 0) {
    return 0;
  }

  const grossWords = totalKeystrokes / STANDARD_WORD_LENGTH;
  return Math.round(grossWords / minutes);
}

/**
 * Net WPM = max(0, Gross WPM - (unresolvedErrors / (STANDARD_WORD_LENGTH * elapsedMinutes)))
 * Safely guards against zero duration, zero keystrokes, and durations below MIN_CALCULATION_SECONDS.
 */
export function calculateNetWpm(
  totalKeystrokes: number,
  unresolvedErrors: number,
  elapsedSeconds: number
): number {
  if (elapsedSeconds < MIN_CALCULATION_SECONDS || totalKeystrokes <= 0) {
    return 0;
  }

  const minutes = elapsedSeconds / 60;
  if (minutes <= 0) {
    return 0;
  }

  const grossWpm = (totalKeystrokes / STANDARD_WORD_LENGTH) / minutes;
  const errorWpm = unresolvedErrors / (STANDARD_WORD_LENGTH * minutes);
  const netWpm = grossWpm - errorWpm;

  return Math.max(0, Math.round(netWpm));
}

/**
 * Accuracy % = (Correct Characters / Total Keystrokes) * 100
 * Returns null before the first keystroke (totalKeystrokes <= 0) to represent 'N/A' in the UI.
 * Once typing starts, returns a deterministic number between 0.0 and 100.0.
 */
export function calculateAccuracy(correctCharacters: number, totalKeystrokes: number): number | null {
  if (totalKeystrokes <= 0) {
    return null;
  }

  const ratio = (correctCharacters / totalKeystrokes) * 100;
  const clamped = Math.max(0, Math.min(100, ratio));
  return Number(clamped.toFixed(1));
}

/**
 * Raw Keystroke Accuracy % = max(0, (Total Keystrokes - Raw Errors) / Total Keystrokes) * 100
 * Returns null before the first keystroke.
 */
export function calculateRawAccuracy(totalKeystrokes: number, rawErrors: number): number | null {
  if (totalKeystrokes <= 0) {
    return null;
  }

  const ratio = ((totalKeystrokes - rawErrors) / totalKeystrokes) * 100;
  const clamped = Math.max(0, Math.min(100, ratio));
  return Number(clamped.toFixed(1));
}

/**
 * Formats an accuracy value for UI display.
 * Returns "N/A" before the first keystroke (accuracy is null), otherwise formatted e.g. "98.5%".
 */
export function formatAccuracy(accuracy: number | null): string {
  if (accuracy === null) {
    return 'N/A';
  }
  return `${accuracy.toFixed(1)}%`;
}

/**
 * Formats WPM integer display e.g. "62 wpm"
 */
export function formatWpm(wpm: number): string {
  return `${Math.round(wpm)} wpm`;
}

/**
 * Formats seconds into MM:SS format
 */
export function formatTime(seconds: number): string {
  const rounded = Math.floor(seconds);
  const m = Math.floor(rounded / 60);
  const s = rounded % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

/**
 * Calculates sentence completion percentage: (typedLength / targetLength) * 100
 */
export function calculateCompletionPercentage(typedLength: number, targetLength: number): number {
  if (targetLength <= 0) {
    return 100.0;
  }

  const ratio = (typedLength / targetLength) * 100;
  const clamped = Math.max(0, Math.min(100, ratio));
  return Number(clamped.toFixed(1));
}

/**
 * Determines whether a sentence is complete based on the active PracticeMode:
 * - 'strict': Must reach target length AND have zero unresolved mistakes.
 * - 'relaxed': Must reach target length. Unresolved mistakes are allowed and penalized in metrics.
 */
export function isSentenceCompleted(
  target: string,
  typed: string,
  mode: PracticeMode = 'strict'
): boolean {
  const normTarget = normalizeTypingText(target);
  const normTyped = normalizeTypingText(typed);

  if (normTarget.length === 0) return true;

  if (mode === 'strict') {
    return normTyped.length === normTarget.length && normTyped === normTarget;
  }

  // Relaxed Mode
  return normTyped.length >= normTarget.length;
}

/**
 * Calculates a complete TypingMetrics snapshot.
 */
export function computeTypingMetrics(params: {
  target: string;
  typed: string;
  elapsedSeconds: number;
  rawErrors: number;
  totalKeystrokes: number;
  mode?: PracticeMode;
}): TypingMetrics {
  const {
    target,
    typed,
    elapsedSeconds,
    rawErrors,
    totalKeystrokes,
    mode = 'strict',
  } = params;

  const normTarget = normalizeTypingText(target);
  const normTyped = normalizeTypingText(typed);
  const stats = calculateKeystrokeStats(target, typed, rawErrors, totalKeystrokes);
  const comparableKeystrokes = getComparableKeystrokes(typed, stats.totalKeystrokes);
  const wpm = calculateGrossWpm(stats.totalKeystrokes, elapsedSeconds);
  const netWpm = calculateNetWpm(stats.totalKeystrokes, stats.unresolvedErrors, elapsedSeconds);
  const accuracy = calculateAccuracy(stats.correctCharacters, comparableKeystrokes);
  const rawAccuracy = calculateRawAccuracy(comparableKeystrokes, stats.rawErrors);
  const completionPercentage = calculateCompletionPercentage(normTyped.length, normTarget.length);
  const isComplete = isSentenceCompleted(target, typed, mode);

  return {
    wpm,
    netWpm,
    accuracy,
    rawAccuracy,
    elapsedSeconds: Number(elapsedSeconds.toFixed(1)),
    totalKeystrokes: stats.totalKeystrokes,
    correctCharacters: stats.correctCharacters,
    rawErrors: stats.rawErrors,
    unresolvedErrors: stats.unresolvedErrors,
    correctedErrors: stats.correctedErrors,
    completionPercentage,
    isComplete,
  };
}

/**
 * Aggregates individual sentence results into overall lesson metrics.
 */
export function aggregateSessionMetrics(results: SentenceSessionResult[]): TypingMetrics {
  if (results.length === 0) {
    return {
      wpm: 0,
      netWpm: 0,
      accuracy: null,
      rawAccuracy: null,
      elapsedSeconds: 0,
      totalKeystrokes: 0,
      correctCharacters: 0,
      rawErrors: 0,
      unresolvedErrors: 0,
      correctedErrors: 0,
      completionPercentage: 0,
      isComplete: false,
    };
  }

  let totalKeystrokes = 0;
  let comparableKeystrokes = 0;
  let correctCharacters = 0;
  let rawErrors = 0;
  let unresolvedErrors = 0;
  let correctedErrors = 0;
  let totalElapsedSeconds = 0;

  for (const item of results) {
    const m = item.metrics;
    totalKeystrokes += m.totalKeystrokes;
    comparableKeystrokes += getComparableKeystrokes(item.typedText, m.totalKeystrokes);
    correctCharacters += m.correctCharacters;
    rawErrors += m.rawErrors;
    unresolvedErrors += m.unresolvedErrors;
    correctedErrors += m.correctedErrors;
    totalElapsedSeconds += m.elapsedSeconds;
  }

  const wpm = calculateGrossWpm(totalKeystrokes, totalElapsedSeconds);
  const netWpm = calculateNetWpm(totalKeystrokes, unresolvedErrors, totalElapsedSeconds);
  const accuracy = calculateAccuracy(correctCharacters, comparableKeystrokes);
  const rawAccuracy = calculateRawAccuracy(comparableKeystrokes, rawErrors);

  return {
    wpm,
    netWpm,
    accuracy,
    rawAccuracy,
    elapsedSeconds: Number(totalElapsedSeconds.toFixed(1)),
    totalKeystrokes,
    correctCharacters,
    rawErrors,
    unresolvedErrors,
    correctedErrors,
    completionPercentage: 100,
    isComplete: true,
  };
}

/**
 * Calculates XP reward based on lesson completion, net WPM, accuracy, and difficulty tier.
 */
export function calculateXpReward(metrics: TypingMetrics, difficulty: LessonDifficulty): number {
  if (!metrics.isComplete || metrics.totalKeystrokes < 10) {
    return 0;
  }

  const difficultyMultiplier: Record<LessonDifficulty, number> = {
    beginner: 1.0,
    intermediate: 1.25,
    advanced: 1.5,
    expert: 2.0,
  };

  const effectiveAccuracy = metrics.accuracy ?? 100;
  const baseXP = 50;
  const speedBonus = Math.floor(metrics.netWpm * 0.5);
  const accuracyMultiplier = effectiveAccuracy >= 95 ? 1.2 : effectiveAccuracy >= 90 ? 1.0 : 0.8;
  const tierMultiplier = difficultyMultiplier[difficulty] || 1.0;

  const totalXP = Math.round((baseXP + speedBonus) * accuracyMultiplier * tierMultiplier);
  return Math.max(10, totalXP);
}
