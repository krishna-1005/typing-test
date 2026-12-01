import { describe, it, expect } from 'vitest';
import {
  normalizeTypingText,
  evaluateTypedCharacters,
  evaluateCharacters,
  calculateKeystrokeStats,
  calculateGrossWpm,
  calculateNetWpm,
  calculateAccuracy,
  calculateRawAccuracy,
  formatAccuracy,
  calculateCompletionPercentage,
  isSentenceCompleted,
  computeTypingMetrics,
  aggregateSessionMetrics,
  calculateXpReward,
} from '../utils/typingMetrics';
import type { SentenceSessionResult } from '../types';

describe('Typing Metrics: evaluateCharacters', () => {
  const target = 'Hello, world!';

  it('correctly marks pending characters on empty input', () => {
    const result = evaluateCharacters(target, '');
    expect(result).toHaveLength(target.length);
    expect(result[0].status).toBe('cursor');
    expect(result.slice(1).every((c) => c.status === 'pending')).toBe(true);
  });

  it('accurately identifies correct characters and advances cursor', () => {
    const result = evaluateCharacters(target, 'Hel');
    expect(result[0]).toEqual({ char: 'H', typedChar: 'H', status: 'correct', index: 0 });
    expect(result[1]).toEqual({ char: 'e', typedChar: 'e', status: 'correct', index: 1 });
    expect(result[2]).toEqual({ char: 'l', typedChar: 'l', status: 'correct', index: 2 });
    expect(result[3].status).toBe('cursor');
    expect(result[4].status).toBe('pending');
  });

  it('ignores optional capitalization and punctuation while detecting letter mistakes', () => {
    const flexibleResult = evaluateCharacters(target, 'helLo.');
    expect(flexibleResult[0].status).toBe('correct'); // 'h' matches 'H'
    expect(flexibleResult[1].status).toBe('correct'); // 'e' matches 'e'
    expect(flexibleResult[2].status).toBe('correct'); // 'l' matches 'l'
    expect(flexibleResult[3].status).toBe('correct'); // 'L' matches 'l'
    expect(flexibleResult[4].status).toBe('correct'); // 'o' matches 'o'
    expect(flexibleResult[5].status).toBe('cursor');  // '.' ignored; cursor sits at ','

    const typoResult = evaluateCharacters(target, 'hxllo');
    expect(typoResult[0].status).toBe('correct');
    expect(typoResult[1].status).toBe('incorrect'); // 'x' vs 'e'
    expect(typoResult[2].status).toBe('correct');
  });

  it('handles complete matching sentence with no cursor', () => {
    const result = evaluateCharacters(target, target);
    expect(result.every((c) => c.status === 'correct')).toBe(true);
    expect(result.some((c) => c.status === 'cursor')).toBe(false);
  });
});

describe('Typing Metrics: calculateKeystrokeStats', () => {
  it('correctly tracks stats for perfect typing without mistakes', () => {
    const stats = calculateKeystrokeStats('Hello', 'Hello', 0, 5);
    expect(stats.correctCharacters).toBe(5);
    expect(stats.unresolvedErrors).toBe(0);
    expect(stats.rawErrors).toBe(0);
    expect(stats.correctedErrors).toBe(0);
    expect(stats.totalKeystrokes).toBe(5);
  });

  it('separates raw errors from corrected errors when user backspaces and fixes mistakes', () => {
    // User typed 'H', 'x' (error!), backspaced, then typed 'e', 'l', 'l', 'o'
    // Total keystrokes: 6, rawErrors: 1, current text: 'Hello' (0 unresolved errors)
    const stats = calculateKeystrokeStats('Hello', 'Hello', 1, 6);
    expect(stats.correctCharacters).toBe(5);
    expect(stats.unresolvedErrors).toBe(0);
    expect(stats.rawErrors).toBe(1);
    expect(stats.correctedErrors).toBe(1); // Error was corrected!
  });

  it('identifies unresolved errors when incorrect characters remain', () => {
    const stats = calculateKeystrokeStats('Hello', 'Helxo', 1, 5);
    expect(stats.correctCharacters).toBe(4);
    expect(stats.unresolvedErrors).toBe(1);
    expect(stats.rawErrors).toBe(1);
    expect(stats.correctedErrors).toBe(0);
  });

  it('treats overflow characters as unresolved errors', () => {
    const stats = calculateKeystrokeStats('Cat', 'Catss', 2, 5);
    expect(stats.correctCharacters).toBe(3);
    expect(stats.unresolvedErrors).toBe(2); // 'ss' overflow
  });
});

describe('Typing Metrics: Net WPM Specific Tests', () => {
  // Baseline: 300 total keystrokes in 60 seconds (1.0 minute) = 60 Gross WPM

  it('1. Net WPM with zero errors equals Gross WPM', () => {
    // 300 chars in 60s, 0 unresolved errors -> Gross: 60, Error: 0 -> Net: 60 WPM
    expect(calculateNetWpm(300, 0, 60)).toBe(60);
  });

  it('2. Net WPM with five unresolved errors: subtracts 5 / (5 * 1) = 1 WPM penalty', () => {
    // Gross: 60 WPM, Error penalty: 5 / (5 * 1.0) = 1 WPM -> Net: 59 WPM
    expect(calculateNetWpm(300, 5, 60)).toBe(59);
  });

  it('3. Net WPM with ten unresolved errors: subtracts 10 / (5 * 1) = 2 WPM penalty', () => {
    // Gross: 60 WPM, Error penalty: 10 / (5 * 1.0) = 2 WPM -> Net: 58 WPM
    expect(calculateNetWpm(300, 10, 60)).toBe(58);
  });

  it('4. Zero-duration handling: safely returns 0 without NaN or divide-by-zero', () => {
    expect(calculateNetWpm(300, 0, 0)).toBe(0);
    expect(calculateGrossWpm(300, 0)).toBe(0);
  });

  it('5. Very short session handling: safely returns 0 when duration < MIN_CALCULATION_SECONDS (1.0s)', () => {
    expect(calculateNetWpm(300, 0, 0.5)).toBe(0);
    expect(calculateNetWpm(50, 2, 0.8)).toBe(0);
    expect(calculateGrossWpm(100, 0.99)).toBe(0);
  });

  it('clamps Net WPM to 0 when errors exceed gross words', () => {
    // 50 keystrokes (10 words) in 60s = 10 Gross WPM. With 100 errors, Net WPM = 0
    expect(calculateNetWpm(50, 100, 60)).toBe(0);
  });
});

describe('Typing Metrics: Accuracy & UI Representation', () => {
  it('returns null before the first keystroke (0 totalKeystrokes)', () => {
    expect(calculateAccuracy(0, 0)).toBeNull();
    expect(calculateRawAccuracy(0, 0)).toBeNull();
  });

  it('formatAccuracy formats null as N/A for UI display', () => {
    expect(formatAccuracy(null)).toBe('N/A');
    expect(formatAccuracy(calculateAccuracy(0, 0))).toBe('N/A');
  });

  it('calculates deterministic net accuracy once typing begins', () => {
    // 95 correct out of 100 keystrokes = 95.0%
    const acc = calculateAccuracy(95, 100);
    expect(acc).toBe(95.0);
    expect(formatAccuracy(acc)).toBe('95.0%');

    // 100 correct out of 100 = 100.0%
    expect(calculateAccuracy(100, 100)).toBe(100.0);
    expect(formatAccuracy(100)).toBe('100.0%');
  });

  it('preserves existing raw accuracy tracking from total errors made', () => {
    // 100 keystrokes, 4 errors ever made = 96.0% raw accuracy
    expect(calculateRawAccuracy(100, 4)).toBe(96.0);
  });

  it('clamps accuracy values between 0 and 100', () => {
    expect(calculateAccuracy(200, 100)).toBe(100.0);
    expect(calculateRawAccuracy(10, 50)).toBe(0.0);
  });
});

describe('Typing Metrics: Completion & Practice Modes', () => {
  const target = 'Mastering English';

  it('calculates completion percentage accurately', () => {
    expect(calculateCompletionPercentage(0, 10)).toBe(0);
    expect(calculateCompletionPercentage(5, 10)).toBe(50.0);
    expect(calculateCompletionPercentage(10, 10)).toBe(100.0);
  });

  it('Strict Mode: rejects completion if there are unresolved mistakes', () => {
    // Exact match passes
    expect(isSentenceCompleted(target, target, 'strict')).toBe(true);

    // Same length but with 1 error fails in Strict Mode
    const withError = 'Mastering Englisx';
    expect(isSentenceCompleted(target, withError, 'strict')).toBe(false);

    // Partial input fails
    expect(isSentenceCompleted(target, 'Mastering', 'strict')).toBe(false);
  });

  it('Relaxed Mode: allows completion when target length is reached regardless of errors', () => {
    // Exact match passes
    expect(isSentenceCompleted(target, target, 'relaxed')).toBe(true);

    // Same length with mistakes passes in Relaxed Mode
    const withError = 'Mastering Englisx';
    expect(isSentenceCompleted(target, withError, 'relaxed')).toBe(true);

    // Partial input still fails
    expect(isSentenceCompleted(target, 'Mastering', 'relaxed')).toBe(false);
  });
});

describe('Typing Metrics: computeTypingMetrics', () => {
  it('computes initial empty state metrics with accuracy as null', () => {
    const metrics = computeTypingMetrics({
      target: 'Hello world',
      typed: '',
      elapsedSeconds: 0,
      rawErrors: 0,
      totalKeystrokes: 0,
    });

    expect(metrics.accuracy).toBeNull();
    expect(metrics.rawAccuracy).toBeNull();
    expect(metrics.wpm).toBe(0);
    expect(metrics.netWpm).toBe(0);
    expect(metrics.isComplete).toBe(false);
    expect(metrics.completionPercentage).toBe(0);
  });

  it('computes unified metrics for an active typing session once typing begins', () => {
    const metrics = computeTypingMetrics({
      target: 'Hello world',
      typed: 'Hello world',
      elapsedSeconds: 15,
      rawErrors: 1,
      totalKeystrokes: 12, // 11 chars + 1 backspaced error
      mode: 'strict',
    });

    expect(metrics.isComplete).toBe(true);
    expect(metrics.completionPercentage).toBe(100.0);
    expect(metrics.correctCharacters).toBe(11);
    expect(metrics.unresolvedErrors).toBe(0);
    expect(metrics.correctedErrors).toBe(1);
    expect(metrics.accuracy).toBe(91.7);
    expect(metrics.rawAccuracy).toBe(91.7);
    expect(metrics.wpm).toBeGreaterThan(0);
    expect(metrics.netWpm).toBeGreaterThan(0);
  });
});

describe('Typing Metrics: aggregateSessionMetrics & XP Reward', () => {
  it('returns null accuracy for empty session results', () => {
    const session = aggregateSessionMetrics([]);
    expect(session.accuracy).toBeNull();
    expect(session.rawAccuracy).toBeNull();
    expect(session.wpm).toBe(0);
    expect(session.netWpm).toBe(0);
  });

  it('aggregates multiple sentence results into composite session metrics', () => {
    const sampleResults: SentenceSessionResult[] = [
      {
        segmentId: 'seg-1',
        sentenceIndex: 0,
        targetText: 'First sentence.',
        typedText: 'First sentence.',
        metrics: computeTypingMetrics({
          target: 'First sentence.',
          typed: 'First sentence.',
          elapsedSeconds: 10,
          rawErrors: 0,
          totalKeystrokes: 15,
        }),
        replayCount: 0,
      },
      {
        segmentId: 'seg-2',
        sentenceIndex: 1,
        targetText: 'Second sentence.',
        typedText: 'Second sentence.',
        metrics: computeTypingMetrics({
          target: 'Second sentence.',
          typed: 'Second sentence.',
          elapsedSeconds: 10,
          rawErrors: 0,
          totalKeystrokes: 16,
        }),
        replayCount: 1,
      },
    ];

    const session = aggregateSessionMetrics(sampleResults);
    expect(session.isComplete).toBe(true);
    expect(session.totalKeystrokes).toBe(31);
    expect(session.correctCharacters).toBe(29);
    expect(session.accuracy).toBe(100.0);
    expect(session.elapsedSeconds).toBe(20.0);
  });

  it('calculates XP based on difficulty tier and performance', () => {
    const metrics = computeTypingMetrics({
      target: 'A comprehensive sentence for English fluency mastery.',
      typed: 'A comprehensive sentence for English fluency mastery.',
      elapsedSeconds: 30,
      rawErrors: 0,
      totalKeystrokes: 53,
    });

    const beginnerXp = calculateXpReward(metrics, 'beginner');
    const expertXp = calculateXpReward(metrics, 'expert');

    expect(beginnerXp).toBeGreaterThan(0);
    expect(expertXp).toBeGreaterThan(beginnerXp);
  });
});

describe('Flexible Typing Mode: Normalization, Accuracy & Mode Completion', () => {
  const target = 'Hey! How are you doing today?';

  it('normalizes lowercase, punctuation, special chars, and spacing only for comparison', () => {
    expect(normalizeTypingText(target)).toBe('hey how are you doing today');
    expect(normalizeTypingText('  HEY!!   HOW   are, you? doing... today?!  ')).toBe(
      'hey how are you doing today'
    );
    expect(target).toBe('Hey! How are you doing today?');
  });

  it('accepts equivalent lowercase, uppercase, missing/extra punctuation, and multiple spaces with 100% accuracy', () => {
    const equivalentInputs = [
      'hey how are you doing today',
      'Hey how are you doing today',
      'HEY! HOW ARE YOU DOING TODAY?',
      'Hey! How are you doing today?',
      '  hey!!   how   are   you doing   today?!  ',
    ];

    for (const typed of equivalentInputs) {
      const strictMetrics = computeTypingMetrics({
        target,
        typed,
        elapsedSeconds: 10,
        rawErrors: 0,
        totalKeystrokes: typed.length,
        mode: 'strict',
      });
      const relaxedMetrics = computeTypingMetrics({
        target,
        typed,
        elapsedSeconds: 10,
        rawErrors: 0,
        totalKeystrokes: typed.length,
        mode: 'relaxed',
      });

      expect(strictMetrics.isComplete).toBe(true);
      expect(strictMetrics.unresolvedErrors).toBe(0);
      expect(strictMetrics.accuracy).toBe(100.0);
      expect(strictMetrics.rawAccuracy).toBe(100.0);
      expect(strictMetrics.completionPercentage).toBe(100);

      expect(relaxedMetrics.isComplete).toBe(true);
      expect(relaxedMetrics.accuracy).toBe(100.0);
    }
  });

  it('still rejects incorrect spelling, missing words, extra words, word order changes, and empty input', () => {
    const invalidInputs = [
      { label: 'incorrect spelling', typed: 'hey how are yuo doing today' },
      { label: 'missing word', typed: 'hey how are doing today' },
      { label: 'extra word', typed: 'hey how are you really doing today' },
      { label: 'word order change', typed: 'hey how you are doing today' },
      { label: 'empty input', typed: '' },
      { label: 'whitespace-only input', typed: '   ' },
    ];

    for (const { typed } of invalidInputs) {
      expect(isSentenceCompleted(target, typed, 'strict')).toBe(false);
    }

    expect(isSentenceCompleted(target, '', 'relaxed')).toBe(false);
    expect(isSentenceCompleted(target, '   ', 'relaxed')).toBe(false);
    expect(isSentenceCompleted(target, 'hey how are you really doing today', 'relaxed')).toBe(true);

    const misspelledMetrics = computeTypingMetrics({
      target,
      typed: 'hey how are yuo doing today',
      elapsedSeconds: 10,
      rawErrors: 2,
      totalKeystrokes: 27,
      mode: 'strict',
    });
    expect(misspelledMetrics.isComplete).toBe(false);
    expect(misspelledMetrics.unresolvedErrors).toBeGreaterThan(0);
    expect(misspelledMetrics.accuracy!).toBeLessThan(100);
  });

  it('evaluates live character feedback without penalizing optional case/punctuation/spacing', () => {
    const feedbackOk = evaluateTypedCharacters(target, 'hey!!  HOW');
    expect(feedbackOk.every((item) => item.isMatch)).toBe(true);

    const feedbackTypo = evaluateTypedCharacters(target, 'hey xow');
    expect(feedbackTypo[4]).toEqual({ char: 'x', isMatch: false, index: 4 });
    expect(feedbackTypo[5]).toEqual({ char: 'o', isMatch: true, index: 5 });
  });

  it('passes all flexible comparison regression cases regardless of Strict/Relaxed mode while rejecting spelling & word-order errors', () => {
    const acceptedCases = [
      { expected: 'Hello World', typed: 'hello world' },
      { expected: "Don't worry!", typed: 'dont worry' },
      { expected: 'How are you?', typed: 'how are you' },
      { expected: 'I am ready.', typed: 'i am ready' },
      // Extra punctuation, uppercase, and whitespace must also not penalize accuracy
      { expected: 'Hello, how are you?', typed: 'Hello how are you' },
      { expected: 'Hello, how are you?', typed: '  HELLO!!  how   are   YOU?! ' },
    ];

    for (const { expected, typed } of acceptedCases) {
      expect(isSentenceCompleted(expected, typed, 'strict')).toBe(true);
      expect(isSentenceCompleted(expected, typed, 'relaxed')).toBe(true);

      const strictMetrics = computeTypingMetrics({
        target: expected,
        typed,
        elapsedSeconds: 8,
        rawErrors: 0,
        totalKeystrokes: typed.length,
        mode: 'strict',
      });
      expect(strictMetrics.unresolvedErrors).toBe(0);
      expect(strictMetrics.accuracy).toBe(100.0);
      expect(strictMetrics.rawAccuracy).toBe(100.0);
      expect(strictMetrics.isComplete).toBe(true);

      const liveFeedback = evaluateTypedCharacters(expected, typed);
      expect(liveFeedback.every((item) => item.isMatch)).toBe(true);
    }

    // Regression: Spelling error ("Beautiful morning" vs "Beautifull morning")
    const spellingMetrics = computeTypingMetrics({
      target: 'Beautiful morning',
      typed: 'Beautifull morning',
      elapsedSeconds: 8,
      rawErrors: 1,
      totalKeystrokes: 18,
      mode: 'strict',
    });
    expect(spellingMetrics.isComplete).toBe(false);
    expect(spellingMetrics.unresolvedErrors).toBeGreaterThan(0);
    expect(spellingMetrics.accuracy!).toBeLessThan(100);

    // Regression: Word-order error ("I like English" vs "I English like")
    const orderMetrics = computeTypingMetrics({
      target: 'I like English',
      typed: 'I English like',
      elapsedSeconds: 8,
      rawErrors: 2,
      totalKeystrokes: 14,
      mode: 'strict',
    });
    expect(orderMetrics.isComplete).toBe(false);
    expect(orderMetrics.unresolvedErrors).toBeGreaterThan(0);
    expect(orderMetrics.accuracy!).toBeLessThan(100);
  });
});
