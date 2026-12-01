import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { TypingWorkspace } from '../components/TypingWorkspace';
import { ClipResultFeedback } from '../components/ClipResultFeedback';
import { SessionResults } from '../components/SessionResults';
import {
  analyzeSessionImprovements,
  buildSmartSentenceReport,
  submitSmartSentenceStep,
  upsertSentenceResult,
} from '../utils/smartSentenceSession';
import type { TranscriptSegment, VideoLesson } from '../types';

const SAMPLE_SEGMENTS: TranscriptSegment[] = [
  {
    id: 'seg-1',
    sentenceIndex: 0,
    startMs: 0,
    endMs: 3000,
    playbackEndMs: 3000,
    text: 'I tell you to stay away.',
  },
  {
    id: 'seg-2',
    sentenceIndex: 1,
    startMs: 3200,
    endMs: 6400,
    playbackEndMs: 6400,
    text: 'Beautiful morning outside today.',
  },
  {
    id: 'seg-3',
    sentenceIndex: 2,
    startMs: 6600,
    endMs: 9500,
    playbackEndMs: 9500,
    text: 'Do not give up now.',
  },
];

const SAMPLE_LESSON: VideoLesson = {
  id: 'lesson-continuous-test',
  title: 'Continuous Flow Drill',
  description: 'Multi-sentence practice test',
  category: 'tv-shows',
  difficulty: 'intermediate',
  videoUrl: '/sample.mp4',
  durationMs: 10000,
  segments: SAMPLE_SEGMENTS,
};

describe('Continuous Smart Sentence Practice Flow', () => {
  it('advances silently on correct, incorrect, misspelled, and empty answers until final sentence', () => {
    // 1. Correct answer (with flexible case/punctuation) + Enter -> advance immediately to index 1
    const step1 = submitSmartSentenceStep({
      segments: SAMPLE_SEGMENTS,
      currentSegmentIndex: 0,
      existingResults: [],
      typedText: 'i tell you to stay away',
      elapsedSeconds: 5,
      rawErrors: 0,
      totalKeystrokes: 23,
      mode: 'strict',
      replayCount: 1,
    });

    expect(step1).not.toBeNull();
    expect(step1!.action).toBe('advance');
    expect(step1!.nextSegmentIndex).toBe(1);
    expect(step1!.submittedEntry.completionStatus).toBe('exact');
    expect(step1!.results).toHaveLength(1);

    // 2 & 3. Misspelled & missing words + Enter -> save errors cleanly and advance immediately to index 2
    const step2 = submitSmartSentenceStep({
      segments: SAMPLE_SEGMENTS,
      currentSegmentIndex: step1!.nextSegmentIndex,
      existingResults: step1!.results,
      typedText: 'Beautifull outside',
      elapsedSeconds: 6,
      rawErrors: 4,
      totalKeystrokes: 18,
      mode: 'strict',
      replayCount: 2,
    });

    expect(step2!.action).toBe('advance');
    expect(step2!.nextSegmentIndex).toBe(2);
    expect(step2!.submittedEntry.completionStatus).toBe('completed-with-errors');
    expect(step2!.submittedEntry.missingWords).toEqual(['Beautiful', 'morning', 'today.']);
    expect(step2!.submittedEntry.extraWords).toEqual(['Beautifull']);
    expect(step2!.results).toHaveLength(2);

    // 4. Empty answer on mid/final clip -> handled gracefully without blocking
    const emptyMidStep = submitSmartSentenceStep({
      segments: SAMPLE_SEGMENTS,
      currentSegmentIndex: 1,
      existingResults: step1!.results,
      typedText: '',
      elapsedSeconds: 2,
      rawErrors: 0,
      totalKeystrokes: 0,
      mode: 'strict',
    });
    expect(emptyMidStep!.action).toBe('advance');
    expect(emptyMidStep!.nextSegmentIndex).toBe(2);
    expect(emptyMidStep!.submittedEntry.completionStatus).toBe('skipped');
    expect(emptyMidStep!.submittedEntry.missingWords).toEqual([
      'Beautiful',
      'morning',
      'outside',
      'today.',
    ]);

    // 7. Final sentence + Enter -> returns 'complete' instead of loading another sentence
    const step3 = submitSmartSentenceStep({
      segments: SAMPLE_SEGMENTS,
      currentSegmentIndex: step2!.nextSegmentIndex,
      existingResults: step2!.results,
      typedText: 'Do not give up now',
      elapsedSeconds: 4,
      rawErrors: 0,
      totalKeystrokes: 18,
      mode: 'strict',
      replayCount: 0,
    });

    expect(step3!.action).toBe('complete');
    expect(step3!.results).toHaveLength(3);
  });

  it('prevents duplicate results when navigating backward or submitting same sentence repeatedly', () => {
    const firstPass = submitSmartSentenceStep({
      segments: SAMPLE_SEGMENTS,
      currentSegmentIndex: 0,
      existingResults: [],
      typedText: 'I tell away',
      elapsedSeconds: 4,
      rawErrors: 3,
      totalKeystrokes: 11,
      mode: 'strict',
    })!;

    const secondPass = submitSmartSentenceStep({
      segments: SAMPLE_SEGMENTS,
      currentSegmentIndex: 1,
      existingResults: firstPass.results,
      typedText: 'Beautiful morning outside today',
      elapsedSeconds: 5,
      rawErrors: 0,
      totalKeystrokes: 31,
      mode: 'strict',
    })!;

    // User navigates backward to sentence 0 and re-submits improved text
    const correctedPass0 = submitSmartSentenceStep({
      segments: SAMPLE_SEGMENTS,
      currentSegmentIndex: 0,
      existingResults: secondPass.results,
      typedText: 'I tell you to stay away',
      elapsedSeconds: 4,
      rawErrors: 0,
      totalKeystrokes: 23,
      mode: 'strict',
    })!;

    expect(correctedPass0.results).toHaveLength(2);
    expect(correctedPass0.results.map((r) => r.sentenceIndex)).toEqual([0, 1]);
    expect(correctedPass0.results[0].completionStatus).toBe('exact');
    expect(correctedPass0.results[1].typedText).toBe('Beautiful morning outside today');

    // Direct duplicate upsert on same index/segment stays deduplicated
    const deduped = upsertSentenceResult(correctedPass0.results, correctedPass0.submittedEntry);
    expect(deduped).toHaveLength(2);
  });

  it('calculates consolidated statistics, improvement areas, and renders full final SessionResults', () => {
    const s1 = submitSmartSentenceStep({
      segments: SAMPLE_SEGMENTS,
      currentSegmentIndex: 0,
      existingResults: [],
      typedText: 'I tell you to stay away',
      elapsedSeconds: 10,
      rawErrors: 0,
      totalKeystrokes: 23,
      mode: 'strict',
      replayCount: 0,
    })!;

    const s2 = submitSmartSentenceStep({
      segments: SAMPLE_SEGMENTS,
      currentSegmentIndex: 1,
      existingResults: s1.results,
      typedText: 'Beautifull outside today',
      elapsedSeconds: 12,
      rawErrors: 4,
      totalKeystrokes: 24,
      mode: 'strict',
      replayCount: 2,
    })!;

    const s3 = submitSmartSentenceStep({
      segments: SAMPLE_SEGMENTS,
      currentSegmentIndex: 2,
      existingResults: s2.results,
      typedText: '',
      elapsedSeconds: 4,
      rawErrors: 0,
      totalKeystrokes: 0,
      mode: 'strict',
      replayCount: 1,
    })!;

    const report = buildSmartSentenceReport({
      lesson: SAMPLE_LESSON,
      practiceMode: 'strict',
      results: s3.results,
      completedAt: '2026-12-01T12:00:00.000Z',
    });

    // Overall statistics aggregated accurately
    expect(report.sentenceResults).toHaveLength(3);
    expect(report.totalSentences).toBe(3);
    expect(report.totalReplays).toBe(3);
    expect(report.overallMetrics.totalKeystrokes).toBe(47);
    expect(report.overallMetrics.elapsedSeconds).toBe(26);
    expect(report.overallMetrics.wpm).toBeGreaterThan(0);

    const summary = analyzeSessionImprovements(report.sentenceResults, report.totalSentences);
    expect(summary.exactCount).toBe(1);
    expect(summary.withErrorsCount).toBe(1);
    expect(summary.skippedCount).toBe(1);
    expect(summary.completionRate).toBe(100);
    expect(summary.frequentMissingWords.some((w) => w.word === 'morning')).toBe(true);
    expect(summary.frequentExtraWords.some((w) => w.word === 'Beautifull')).toBe(true);

    // Final report UI includes all required breakdown sections & metrics
    const html = renderToStaticMarkup(
      React.createElement(SessionResults, {
        report,
        previousSession: null,
        onRetry: vi.fn(),
        onBackToDashboard: vi.fn(),
      })
    );

    expect(html).toContain('Net Speed');
    expect(html).toContain('Gross Speed');
    expect(html).toContain('Accuracy');
    expect(html).toContain('Total Errors');
    expect(html).toContain('100% completed');
    expect(html).toContain('Word Precision');
    expect(html).toContain('Areas That Need Improvement');
    expect(html).toContain('Sentence-by-Sentence Performance &amp; Word Analysis');
    expect(html).toContain('Correct Spoken Transcript');
    expect(html).toContain('Your Submitted Answer');
    expect(html).toContain('Word-by-Word Error Analysis');
    expect(html).toContain('Beautiful morning outside today.');
    expect(html).toContain('Beautifull outside today');
    expect(html).toContain('No answer submitted');
  });

  it('keeps Submit button enabled for empty Smart Sentence flow while preserving Continuous Listening behavior', () => {
    // Smart Sentence Mode allows submitting even when empty so Enter never gets stuck
    const smartEmptyHtml = renderToStaticMarkup(
      React.createElement(TypingWorkspace, {
        targetSentence: 'Hello there',
        typed: '',
        isActive: true,
        allowEmptySubmit: true,
        onInput: vi.fn(),
        onSubmit: vi.fn(),
        onReplay: vi.fn(),
        isTranscriptRevealed: false,
        onToggleRevealTranscript: vi.fn(),
        mode: 'strict',
      })
    );
    expect(smartEmptyHtml).not.toMatch(/<button[^>]*disabled[^>]*>[^<]*Submit/i);

    // Continuous Listening Mode keeps Submit Passage disabled until typed & keeps range ClipResultFeedback
    const continuousEmptyHtml = renderToStaticMarkup(
      React.createElement(TypingWorkspace, {
        targetSentence: 'Hello there. How are you?',
        typed: '',
        isActive: true,
        allowEmptySubmit: false,
        submitLabel: 'Submit Passage',
        onInput: vi.fn(),
        onSubmit: vi.fn(),
        onReplay: vi.fn(),
        isTranscriptRevealed: false,
        onToggleRevealTranscript: vi.fn(),
        mode: 'strict',
      })
    );
    expect(continuousEmptyHtml).toMatch(/<button[^>]*disabled[^>]*>.*?Submit Passage/i);

    const continuousFeedbackHtml = renderToStaticMarkup(
      React.createElement(ClipResultFeedback, {
        targetSentence: 'Hello there. How are you?',
        typedSentence: 'Hello there how are you',
        mode: 'strict',
        metrics: buildSmartSentenceReport({
          lesson: SAMPLE_LESSON,
          practiceMode: 'strict',
          results: [],
        }).overallMetrics,
        onProceedNext: vi.fn(),
        onRetryClip: vi.fn(),
        onReplayAudio: vi.fn(),
        isLastClip: true,
        proceedLabel: 'Practice Another Range',
      })
    );
    expect(continuousFeedbackHtml).toContain('Practice Another Range');
    expect(continuousFeedbackHtml).toContain('Retry This Clip');
  });
});
