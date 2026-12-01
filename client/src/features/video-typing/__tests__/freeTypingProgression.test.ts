import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { TypingWorkspace } from '../components/TypingWorkspace';
import { ClipResultFeedback } from '../components/ClipResultFeedback';
import { buildInlineTypingModel } from '../utils/speechCue';
import type { PracticeMode, TypingMetrics } from '../types';

function makeMetrics(overrides: Partial<TypingMetrics> = {}): TypingMetrics {
  return {
    wpm: 42,
    netWpm: 34,
    accuracy: 78.5,
    rawAccuracy: 75,
    elapsedSeconds: 12,
    totalKeystrokes: 28,
    correctCharacters: 22,
    rawErrors: 7,
    unresolvedErrors: 6,
    correctedErrors: 1,
    completionPercentage: 85,
    isComplete: false,
    ...overrides,
  };
}

describe('Free typing & non-blocking sentence progression', () => {
  it('never truncates or disables input on misspelled words in Strict or Relaxed mode', () => {
    const target = 'Beautiful morning outside';
    const typed = 'Beautifull mroning outsid';
    const modes: PracticeMode[] = ['strict', 'relaxed'];

    for (const mode of modes) {
      const inlineModel = buildInlineTypingModel(target, typed);
      expect(inlineModel.wordSlots).toHaveLength(3);
      expect(inlineModel.wordSlots[0].chars.map((c) => c.char).join('')).toBe('Beautifull');
      expect(inlineModel.wordSlots[1].chars.map((c) => c.char).join('')).toBe('mroning');
      expect(inlineModel.wordSlots[2].chars.map((c) => c.char).join('')).toBe('outsid');
      expect(inlineModel.wordSlots[0].chars.some((c) => c.status === 'incorrect')).toBe(true);

      const html = renderToStaticMarkup(
        React.createElement(TypingWorkspace, {
          targetSentence: target,
          typed,
          isActive: true,
          onInput: vi.fn(),
          onSubmit: vi.fn(),
          onReplay: vi.fn(),
          isTranscriptRevealed: false,
          onToggleRevealTranscript: vi.fn(),
          mode,
        })
      );

      // Single text input remains enabled and unrestricted in length
      expect(html).not.toMatch(/<input[^>]*disabled/i);
      expect(html).not.toMatch(/<input[^>]*maxlength/i);

      // Submit button stays enabled despite misspelled characters
      expect(html).not.toMatch(/<button[^>]*disabled[^>]*>[^<]*Submit/i);
      expect(html).toContain('Submit');
      expect(html).toContain('data-inline-status="incorrect"');
    }
  });

  it('retains extra words and extra characters beyond expected sentence length', () => {
    const target = 'Stay away';
    const typed = 'Stay awayyyy right now please';
    const model = buildInlineTypingModel(target, typed);

    expect(model.wordSlots).toHaveLength(5);
    expect(model.wordSlots[1].chars.map((c) => c.char).join('')).toBe('awayyyy');
    expect(model.wordSlots[2].isExtraWord).toBe(true);
    expect(model.wordSlots[3].isExtraWord).toBe(true);
    expect(model.wordSlots[4].isExtraWord).toBe(true);

    const html = renderToStaticMarkup(
      React.createElement(ClipResultFeedback, {
        targetSentence: target,
        typedSentence: typed,
        mode: 'strict',
        metrics: makeMetrics({ unresolvedErrors: 14, accuracy: 52 }),
        onProceedNext: vi.fn(),
        onRetryClip: vi.fn(),
        onReplayAudio: vi.fn(),
        isLastClip: false,
      })
    );

    expect(html).toContain('Extra / Misheard words');
    expect(html).toContain('Proceed to Next Clip');
    expect(html).toContain('Retry This Clip');
  });

  it('allows submitting and proceeding when words are skipped or missing', () => {
    const target = 'I tell you to stay away from this';
    const typed = 'I tell away this';

    const workspaceHtml = renderToStaticMarkup(
      React.createElement(TypingWorkspace, {
        targetSentence: target,
        typed,
        isActive: true,
        onInput: vi.fn(),
        onSubmit: vi.fn(),
        onReplay: vi.fn(),
        isTranscriptRevealed: false,
        onToggleRevealTranscript: vi.fn(),
        mode: 'strict',
      })
    );
    expect(workspaceHtml).not.toMatch(/<button[^>]*disabled[^>]*>[^<]*Submit/i);

    const feedbackHtml = renderToStaticMarkup(
      React.createElement(ClipResultFeedback, {
        targetSentence: target,
        typedSentence: typed,
        mode: 'strict',
        metrics: makeMetrics({ unresolvedErrors: 16, accuracy: 48 }),
        onProceedNext: vi.fn(),
        onRetryClip: vi.fn(),
        onReplayAudio: vi.fn(),
        isLastClip: false,
      })
    );

    expect(feedbackHtml).toContain('Missing words');
    expect(feedbackHtml).toContain('Proceed to Next Clip');
    expect(feedbackHtml).toContain('Retry This Clip');
  });

  it('allows submitting and proceeding when word order is changed', () => {
    const target = 'I like learning English';
    const typed = 'I English like learning';

    const feedbackHtml = renderToStaticMarkup(
      React.createElement(ClipResultFeedback, {
        targetSentence: target,
        typedSentence: typed,
        mode: 'strict',
        metrics: makeMetrics({ unresolvedErrors: 10, accuracy: 65 }),
        onProceedNext: vi.fn(),
        onRetryClip: vi.fn(),
        onReplayAudio: vi.fn(),
        isLastClip: false,
      })
    );

    expect(feedbackHtml).toContain('Proceed to Next Clip');
    expect(feedbackHtml).not.toContain('Listen &amp; Correct Mistakes');
    expect(feedbackHtml).not.toContain('Strict mode requires matching every word before advancing');
  });

  it('allows proceeding in both Strict and Relaxed modes and reaches Session Results on final clip', () => {
    const modes: PracticeMode[] = ['strict', 'relaxed'];

    for (const mode of modes) {
      const midClipHtml = renderToStaticMarkup(
        React.createElement(ClipResultFeedback, {
          targetSentence: 'Hello how are you',
          typedSentence: 'Helo wrd',
          mode,
          metrics: makeMetrics({ accuracy: 40, unresolvedErrors: 8 }),
          onProceedNext: vi.fn(),
          onRetryClip: vi.fn(),
          onReplayAudio: vi.fn(),
          isLastClip: false,
        })
      );
      expect(midClipHtml).toContain('Proceed to Next Clip');
      expect(midClipHtml).toContain('Retry This Clip');

      const finalClipHtml = renderToStaticMarkup(
        React.createElement(ClipResultFeedback, {
          targetSentence: 'Hello how are you',
          typedSentence: 'Helo wrd',
          mode,
          metrics: makeMetrics({ accuracy: 40, unresolvedErrors: 8 }),
          onProceedNext: vi.fn(),
          onRetryClip: vi.fn(),
          onReplayAudio: vi.fn(),
          isLastClip: true,
        })
      );
      expect(finalClipHtml).toContain('View Session Results');
      expect(finalClipHtml).toContain('Retry This Clip');
    }
  });

  it('preserves flexible capitalization and punctuation match evaluation', () => {
    const target = 'Hello, how are you?';
    const typed = 'hello how are you';

    const model = buildInlineTypingModel(target, typed);
    const allCorrect = model.wordSlots.every((slot) =>
      slot.chars.every((ch) => ch.status === 'correct')
    );
    expect(allCorrect).toBe(true);

    const html = renderToStaticMarkup(
      React.createElement(ClipResultFeedback, {
        targetSentence: target,
        typedSentence: typed,
        mode: 'strict',
        metrics: makeMetrics({
          accuracy: 100,
          rawAccuracy: 100,
          unresolvedErrors: 0,
          rawErrors: 0,
          completionPercentage: 100,
          isComplete: true,
        }),
        onProceedNext: vi.fn(),
        onRetryClip: vi.fn(),
        onReplayAudio: vi.fn(),
        isLastClip: false,
      })
    );

    expect(html).toContain('Exact Match');
    expect(html).toContain('Proceed to Next Clip');
  });
});

