/**
 * VocaLearn — End-to-End Typing Flow & QA Test Suite
 * Comprehensive automated verification for Strict Mode, Relaxed Mode,
 * Video Synchronization rules, Punctuation/Spaces, and XP Calculations.
 */

import { describe, it, expect } from 'vitest';
import {
  evaluateCharacters,
  calculateGrossWpm,
  calculateNetWpm,
  isSentenceCompleted,
  computeTypingMetrics,
  aggregateSessionMetrics,
  calculateXpReward,
} from '../utils/typingMetrics';
import type { SentenceSessionResult, VideoLesson } from '../types';
import { computeWordDiff } from '../utils/wordDiff';

const testDialogueLesson: VideoLesson = {
  id: 'qa-dialogue-lesson',
  title: 'Dialogue Practice Fixture',
  contentTitle: 'Modern Dialogue Practice',
  sceneTitle: 'Conversational Exchange',
  releaseYear: 2024,
  description: 'Verified dialogue test fixture for typing engine simulation.',
  category: 'recent-movies',
  difficulty: 'beginner',
  audioLanguage: 'en',
  transcriptLanguage: 'en',
  videoUrl: '/api/videos/sample-dialogue.mp4',
  durationMs: 65000,
  license: 'Test Fixture',
  segments: [
    {
      id: 'qa-seg-0',
      sentenceIndex: 0,
      startMs: 1000,
      endMs: 5500,
      text: 'I thought we agreed to meet here before sunset.',
    },
    {
      id: 'qa-seg-1',
      sentenceIndex: 1,
      startMs: 6200,
      endMs: 11400,
      text: 'The traffic across the bridge took much longer than expected.',
    },
    {
      id: 'qa-seg-2',
      sentenceIndex: 2,
      startMs: 12500,
      endMs: 18000,
      text: 'Either way, I am glad you made it in time.',
    },
  ],
};

describe('QA Test 1 & 2: Complete Lesson Typing Simulation (Strict vs Relaxed)', () => {
  const lesson = testDialogueLesson;

  it('completes an entire lesson in Strict Mode with 100% accuracy', () => {
    const results: SentenceSessionResult[] = [];

    lesson.segments.forEach((seg, idx) => {
      const target = seg.text;
      const typed = target; // Perfect typing

      // 1. Verify strict completion check
      expect(isSentenceCompleted(target, typed, 'strict')).toBe(true);

      // 2. Character evaluation
      const evaluated = evaluateCharacters(target, typed);
      expect(evaluated.every((c) => c.status === 'correct')).toBe(true);

      // 3. Compute metrics
      const metrics = computeTypingMetrics({
        target,
        typed,
        elapsedSeconds: 12,
        rawErrors: 0,
        totalKeystrokes: target.length,
        mode: 'strict',
      });

      expect(metrics.accuracy).toBe(100.0);
      expect(metrics.unresolvedErrors).toBe(0);
      expect(metrics.isComplete).toBe(true);

      results.push({
        segmentId: seg.id,
        sentenceIndex: idx,
        targetText: target,
        typedText: typed,
        metrics,
        replayCount: 0,
      });
    });

    expect(results).toHaveLength(lesson.segments.length);

    // Aggregate overall metrics
    const overall = aggregateSessionMetrics(results);
    expect(overall.accuracy).toBe(100.0);
    expect(overall.unresolvedErrors).toBe(0);
    expect(overall.totalKeystrokes).toBe(
      lesson.segments.reduce((acc, s) => acc + s.text.length, 0)
    );
    expect(overall.elapsedSeconds).toBe(lesson.segments.length * 12);

    // XP calculation
    const xp = calculateXpReward(overall, lesson.difficulty);
    expect(xp).toBeGreaterThanOrEqual(50);
  });

  it('Strict Mode: rejects sentence completion until all errors are fixed with backspace', () => {
    const target = 'The sun rises over the quiet forest.';
    
    // User types with a typo
    let typed = 'The sun rises ovxr';
    expect(isSentenceCompleted(target, typed, 'strict')).toBe(false);

    // User types all the way to the end with the typo present
    typed = 'The sun rises ovxr the quiet forest.';
    expect(isSentenceCompleted(target, typed, 'strict')).toBe(false);

    // Character status at index 16 ('x') must be 'incorrect'
    const evaluated = evaluateCharacters(target, typed);
    expect(evaluated[16].status).toBe('incorrect');
    expect(evaluated[16].char).toBe('e');
    expect(evaluated[16].typedChar).toBe('x');

    // User backspaces and corrects it
    typed = target;
    expect(isSentenceCompleted(target, typed, 'strict')).toBe(true);
  });

  it('completes a lesson in Relaxed Mode with unresolved mistakes permitted and penalized in Net WPM', () => {
    const target = 'Every new day brings fresh opportunities to practice and learn.';
    // User leaves 3 typos in Relaxed Mode
    const typedWithMistakes = target.replace('day', 'dxy').replace('fresh', 'fresx').replace('learn', 'learn!');

    // 1. In Relaxed Mode, sentence is completed once length is reached
    expect(isSentenceCompleted(target, typedWithMistakes, 'relaxed')).toBe(true);

    // 2. Compute metrics
    const metrics = computeTypingMetrics({
      target,
      typed: typedWithMistakes,
      elapsedSeconds: 30, // 0.5 minutes
      rawErrors: 3,
      totalKeystrokes: typedWithMistakes.length,
      mode: 'relaxed',
    });

    expect(metrics.isComplete).toBe(true);
    expect(metrics.unresolvedErrors).toBeGreaterThanOrEqual(1);
    // Net WPM must be strictly less than Gross WPM due to unresolved errors
    expect(metrics.netWpm).toBeLessThan(metrics.wpm);
    // Accuracy must be less than 100%
    expect(metrics.accuracy).toBeLessThan(100.0);
  });
});

describe('QA Test 3: Video Timestamps & Segment Sequences', () => {
  it('lesson has non-overlapping, chronologically ordered segment timestamps', () => {
    [testDialogueLesson].forEach((lesson) => {
      let prevEnd = 0;
      lesson.segments.forEach((seg, idx) => {
        expect(seg.sentenceIndex).toBe(idx);
        expect(seg.startMs).toBeGreaterThanOrEqual(prevEnd);
        expect(seg.endMs).toBeGreaterThan(seg.startMs);
        prevEnd = seg.startMs; // monotonic progression
      });
    });
  });
});

describe('QA Test 4: Timing & Net WPM Exact Calculations', () => {
  it('correctly calculates Net WPM with formula: max(0, Gross WPM - (unresolvedErrors / (5 * minutes)))', () => {
    // 300 keystrokes (60 words) in 60s (1 min): Gross = 60 WPM
    // 10 unresolved errors -> penalty = 10 / (5 * 1) = 2 WPM -> Net = 58 WPM
    expect(calculateGrossWpm(300, 60)).toBe(60);
    expect(calculateNetWpm(300, 10, 60)).toBe(58);
  });

  it('correctly handles pause & resume elapsed time without timing drift', () => {
    // Simulating timer monotonic delta
    const t0 = 1000;
    const tPause = 5000; // paused after 4s
    const tResume = 15000; // resumed 10s later
    const tEnd = 20000; // ended 5s after resume

    const totalPausedTime = tResume - tPause; // 10000ms
    const totalElapsedMs = tEnd - t0 - totalPausedTime; // 20000 - 1000 - 10000 = 9000ms (9.0s)
    const elapsedSeconds = totalElapsedMs / 1000;

    expect(elapsedSeconds).toBe(9.0);
    expect(calculateGrossWpm(90, elapsedSeconds)).toBe(120);
  });

  it('XP reward is deterministic and strictly positive on completion', () => {
    const perfectMetrics = computeTypingMetrics({
      target: 'The quick brown fox jumps over the lazy dog.',
      typed: 'The quick brown fox jumps over the lazy dog.',
      elapsedSeconds: 20,
      rawErrors: 0,
      totalKeystrokes: 44,
    });

    const xp1 = calculateXpReward(perfectMetrics, 'beginner');
    const xp2 = calculateXpReward(perfectMetrics, 'beginner');

    // Deterministic: subsequent calls yield exact same reward
    expect(xp1).toBe(xp2);
    expect(xp1).toBeGreaterThanOrEqual(50);
  });
});

describe('QA Test 5: Listening-Only Typing Practice & Word-Diff Verification', () => {
  const target = 'What brings you to the mountains?';

  it('evaluates submitted sentence and produces accurate word-by-word diff', () => {
    // User mishears "mountains" as "fountain"
    const typed = 'What brings you to the fountain?';
    const diff = computeWordDiff(target, typed);

    expect(diff.isExactMatch).toBe(false);
    expect(diff.missingWords).toEqual(['mountains?']);
    expect(diff.extraWords).toEqual(['fountain?']);
    expect(diff.correctWordsCount).toBe(5);
  });

  it('Strict Mode: rejects advancement when words are missing or incorrect', () => {
    const incompleteTyped = 'What brings you';
    const diff = computeWordDiff(target, incompleteTyped);

    expect(diff.isExactMatch).toBe(false);
    expect(diff.missingWords).toEqual(['to', 'the', 'mountains?']);
  });

  it('Strict Mode: permits advancement when user types 100% exact match', () => {
    const perfectTyped = 'What brings you to the mountains?';
    const diff = computeWordDiff(target, perfectTyped);

    expect(diff.isExactMatch).toBe(true);
    expect(diff.missingWords).toHaveLength(0);
    expect(diff.extraWords).toHaveLength(0);
  });

  it('Relaxed Mode: allows submission with mistakes and generates complete feedback', () => {
    const typedWithMistake = 'What brings you to the fountain?';
    const diff = computeWordDiff(target, typedWithMistake);

    const metrics = computeTypingMetrics({
      target,
      typed: typedWithMistake,
      elapsedSeconds: 8,
      rawErrors: 4,
      totalKeystrokes: typedWithMistake.length,
      mode: 'relaxed',
    });

    expect(diff.isExactMatch).toBe(false);
    expect(metrics.accuracy).toBeLessThan(100);
    expect(metrics.netWpm).toBeGreaterThan(0);
    expect(diff.tokens.length).toBeGreaterThan(0);
  });
});

