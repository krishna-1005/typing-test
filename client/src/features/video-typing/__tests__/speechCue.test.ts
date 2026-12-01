/**
 * VocaLearn — Dynamic Word Dots & Silence Waveform Unit + UI Rendering Tests
 * Verifies deterministic speech/silence transition logic across startMs, endMs, playbackEndMs,
 * short/long pauses, manual seeking, pause/resume, replay, and Smart Sentence vs Continuous modes.
 */

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import {
  MIN_SILENCE_GAP_MS,
  buildInlineTypingModel,
  buildWordDotGroups,
  evaluateSpeechCueState,
  resolveSegmentSpeechWindow,
} from '../utils/speechCue';
import { TypingWorkspace } from '../components/TypingWorkspace';
import type { TranscriptSegment } from '../types';

const dialogueSegments: TranscriptSegment[] = [
  {
    id: 'seg-1',
    sentenceIndex: 0,
    startMs: 1000,
    endMs: 3000,
    playbackEndMs: 3300,
    text: 'Hey! Hello World',
  },
  {
    id: 'seg-2',
    sentenceIndex: 1,
    startMs: 5200, // 1900ms pause after seg-1 playbackEndMs
    endMs: 7400,
    playbackEndMs: 7600,
    text: "Don't worry!",
  },
  {
    id: 'seg-3',
    sentenceIndex: 2,
    startMs: 8050, // Short 450ms pause after seg-2 playbackEndMs
    endMs: 10200,
    text: 'I am ready.',
  },
  {
    id: 'seg-4',
    sentenceIndex: 3,
    startMs: 10300, // Contiguous micro-gap (100ms < 250ms): should NOT flicker waveform
    endMs: 12000,
    text: 'Final line.',
  },
];

describe('Dynamic Word Dots & Acoustic Silence Waveform Detection', () => {
  it('computes accurate word-length dot groups without leaking text or punctuation rules', () => {
    expect(buildWordDotGroups('Hey! Hello World')).toEqual([
      { wordIndex: 0, dotCount: 3 },
      { wordIndex: 1, dotCount: 5 },
      { wordIndex: 2, dotCount: 5 },
    ]);

    expect(buildWordDotGroups("Don't worry!")).toEqual([
      { wordIndex: 0, dotCount: 4 },
      { wordIndex: 1, dotCount: 5 },
    ]);
  });

  it('respects acoustic playbackEndMs when determining exact end of speech', () => {
    const window = resolveSegmentSpeechWindow(dialogueSegments[0], dialogueSegments[1]);
    expect(window).toEqual({ startMs: 1000, endMs: 3300 });
  });

  it('1-3. transitions smoothly from intro silence -> seg-1 dots -> genuine pause waveform -> seg-2 dots', () => {
    // 1. Playing during intro silence (500ms < seg-1 start 1000ms) -> waveform
    const introCue = evaluateSpeechCueState({
      segments: dialogueSegments,
      currentTimeMs: 500,
      isPlaying: true,
      activeSegmentIndex: 0,
      listeningMode: 'smart-sentence',
    });
    expect(introCue.phase).toBe('silence-listening');
    expect(introCue.wordDots).toEqual([]);

    // 2. Dialogue 1 begins (1000ms..3300ms, including spoken tail past nominal 3000ms) -> dots appear
    const seg1Cue = evaluateSpeechCueState({
      segments: dialogueSegments,
      currentTimeMs: 3150,
      isPlaying: true,
      activeSegmentIndex: 0,
      listeningMode: 'smart-sentence',
    });
    expect(seg1Cue.phase).toBe('dialogue');
    expect(seg1Cue.activeSegment?.id).toBe('seg-1');
    expect(seg1Cue.wordDots).toEqual([
      { wordIndex: 0, dotCount: 3 },
      { wordIndex: 1, dotCount: 5 },
      { wordIndex: 2, dotCount: 5 },
    ]);

    // 3. Dialogue 1 finishes (4000ms inside 3300ms..5200ms silence) -> dots vanish, waveform shows
    const longSilenceCue = evaluateSpeechCueState({
      segments: dialogueSegments,
      currentTimeMs: 4000,
      isPlaying: true,
      activeSegmentIndex: 0,
      listeningMode: 'smart-sentence',
    });
    expect(longSilenceCue.phase).toBe('silence-listening');
    expect(longSilenceCue.wordDots).toEqual([]);

    // 4. Dialogue 2 begins (5200ms) -> waveform replaced cleanly by seg-2 word dots
    const seg2Cue = evaluateSpeechCueState({
      segments: dialogueSegments,
      currentTimeMs: 5200,
      isPlaying: true,
      activeSegmentIndex: 1,
      listeningMode: 'smart-sentence',
    });
    expect(seg2Cue.phase).toBe('dialogue');
    expect(seg2Cue.activeSegment?.id).toBe('seg-2');
    expect(seg2Cue.wordDots).toEqual([
      { wordIndex: 0, dotCount: 4 },
      { wordIndex: 1, dotCount: 5 },
    ]);

    // 5. Short phrase pause (7800ms inside 450ms pause >= MIN_SILENCE_GAP_MS) -> waveform shows
    expect(450).toBeGreaterThanOrEqual(MIN_SILENCE_GAP_MS);
    const shortSilenceCue = evaluateSpeechCueState({
      segments: dialogueSegments,
      currentTimeMs: 7800,
      isPlaying: true,
      activeSegmentIndex: 1,
      listeningMode: 'smart-sentence',
    });
    expect(shortSilenceCue.phase).toBe('silence-listening');

    // 6. Micro-gap < 250ms (10250ms between 10200 and 10300) does NOT flicker waveform
    const microGapCue = evaluateSpeechCueState({
      segments: dialogueSegments,
      currentTimeMs: 10250,
      isPlaying: true,
      activeSegmentIndex: 2,
      listeningMode: 'smart-sentence',
    });
    expect(microGapCue.phase).toBe('dialogue');
    expect(microGapCue.activeSegment?.id).toBe('seg-3');
  });

  it('4. hides listening waveform whenever playback is intentionally paused, even inside a silence gap', () => {
    const pausedInsideSilence = evaluateSpeechCueState({
      segments: dialogueSegments,
      currentTimeMs: 4200,
      isPlaying: false,
      activeSegmentIndex: 0,
      listeningMode: 'smart-sentence',
    });

    expect(pausedInsideSilence.phase).toBe('dialogue');
    expect(pausedInsideSilence.wordDots).toEqual([
      { wordIndex: 0, dotCount: 3 },
      { wordIndex: 1, dotCount: 5 },
      { wordIndex: 2, dotCount: 5 },
    ]);

    const resumedInsideSilence = evaluateSpeechCueState({
      segments: dialogueSegments,
      currentTimeMs: 4200,
      isPlaying: true,
      activeSegmentIndex: 0,
      listeningMode: 'smart-sentence',
    });
    expect(resumedInsideSilence.phase).toBe('silence-listening');
  });

  it('5-7. handles manual seeking, replay, and Continuous Listening mode cleanly', () => {
    // Seek directly into seg-3 while playing
    const soughtIntoSpeech = evaluateSpeechCueState({
      segments: dialogueSegments,
      currentTimeMs: 8500,
      isPlaying: true,
      activeSegmentIndex: 2,
      listeningMode: 'continuous',
      continuousFallbackText: 'I am ready. Final line.',
    });
    expect(soughtIntoSpeech.phase).toBe('dialogue');
    expect(soughtIntoSpeech.activeSegment?.id).toBe('seg-3');

    // Seek directly into silence while playing in Continuous Listening mode
    const soughtIntoSilence = evaluateSpeechCueState({
      segments: dialogueSegments,
      currentTimeMs: 4500,
      isPlaying: true,
      activeSegmentIndex: 0,
      listeningMode: 'continuous',
      continuousFallbackText: "Hey! Hello World Don't worry!",
    });
    expect(soughtIntoSilence.phase).toBe('silence-listening');
    expect(soughtIntoSilence.wordDots).toEqual([]);

    // Paused Continuous Listening shows combined continuous passage dots while waveform stays off
    const continuousPaused = evaluateSpeechCueState({
      segments: dialogueSegments,
      currentTimeMs: 7800,
      isPlaying: false,
      activeSegmentIndex: 1,
      listeningMode: 'continuous',
      continuousFallbackText: 'I am ready. Final line.',
    });
    expect(continuousPaused.phase).toBe('dialogue');
    expect(continuousPaused.wordDots).toEqual([
      { wordIndex: 0, dotCount: 1 },
      { wordIndex: 1, dotCount: 2 },
      { wordIndex: 2, dotCount: 5 },
      { wordIndex: 3, dotCount: 5 },
      { wordIndex: 4, dotCount: 4 },
    ]);
  });

  it('renders exact word-length dots in dialogue state and centered violet waveform in silence state inside TypingWorkspace', () => {
    const speechCue = evaluateSpeechCueState({
      segments: dialogueSegments,
      currentTimeMs: 1500,
      isPlaying: true,
      activeSegmentIndex: 0,
      listeningMode: 'smart-sentence',
    });

    const dialogueHtml = renderToStaticMarkup(
      React.createElement(TypingWorkspace, {
        targetSentence: 'Hey! Hello World',
        typed: '',
        isActive: true,
        onInput: () => {},
        onSubmit: () => {},
        onReplay: () => {},
        isTranscriptRevealed: false,
        onToggleRevealTranscript: () => {},
        mode: 'strict',
        speechCue,
      })
    );

    expect(dialogueHtml).toContain('data-speech-phase="dialogue"');
    expect(dialogueHtml).toContain('data-word-dots="3"');
    expect(dialogueHtml).toContain('data-word-dots="5"');
    expect(dialogueHtml).not.toContain('Listening for the next dialogue...');

    const silenceCue = evaluateSpeechCueState({
      segments: dialogueSegments,
      currentTimeMs: 4100,
      isPlaying: true,
      activeSegmentIndex: 0,
      listeningMode: 'smart-sentence',
    });

    const silenceHtml = renderToStaticMarkup(
      React.createElement(TypingWorkspace, {
        targetSentence: 'Hey! Hello World',
        typed: '',
        isActive: true,
        onInput: () => {},
        onSubmit: () => {},
        onReplay: () => {},
        isTranscriptRevealed: false,
        onToggleRevealTranscript: () => {},
        mode: 'strict',
        speechCue: silenceCue,
      })
    );

    expect(silenceHtml).toContain('data-speech-phase="silence-listening"');
    expect(silenceHtml).toContain('Listening for the next dialogue...');
    expect(silenceHtml).toContain('vl-wave-organic-a');
    expect(silenceHtml).not.toContain('data-word-dots=');
  });

  it('aligns inline typed characters directly onto dot placeholders, restores dots on deletion, and catches spelling/word-order errors', () => {
    // 1. Empty model preserves exact word dot counts
    const emptyModel = buildInlineTypingModel('Hello how are you today', '');
    expect(emptyModel.wordSlots.map((w) => w.remainingDots)).toEqual([5, 3, 3, 3, 5]);

    // 2. Partial word replaces only typed dots cleanly
    const partialModel = buildInlineTypingModel('Hello how are you today', 'hel');
    expect(partialModel.wordSlots[0].chars.map((c) => c.char)).toEqual(['h', 'e', 'l']);
    expect(partialModel.wordSlots[0].chars.every((c) => c.status === 'correct')).toBe(true);
    expect(partialModel.wordSlots[0].remainingDots).toBe(2);
    expect(partialModel.wordSlots[1].remainingDots).toBe(3);

    // 3. Backspace restores exact dot count
    const deletedModel = buildInlineTypingModel('Hello how are you today', 'he');
    expect(deletedModel.wordSlots[0].remainingDots).toBe(3);

    // 4. Flexible capitalization, punctuation, and extra spaces are all marked correct without shifting subsequent words
    const flexibleModel = buildInlineTypingModel(
      "Don't worry, my friend!",
      "  DON'T   worry my  friend!! "
    );
    expect(flexibleModel.leadingSpaces).toHaveLength(2);
    expect(flexibleModel.wordSlots.every((w) => w.remainingDots === 0)).toBe(true);
    const allChars = flexibleModel.wordSlots.flatMap((w) => w.chars);
    expect(allChars.every((c) => c.status === 'correct')).toBe(true);

    // 5. Spelling error ("Beautifull morning") flags only the erroneous overflow letter inline while word 2 stays green
    const spellingModel = buildInlineTypingModel('Beautiful morning', 'Beautifull morning');
    expect(spellingModel.wordSlots[0].chars[9]).toMatchObject({
      char: 'l',
      status: 'incorrect',
    });
    expect(spellingModel.wordSlots[1].chars.every((c) => c.status === 'correct')).toBe(true);

    // 6. Word-order error ("I like English" vs "I English like") flags swapped words inline
    const orderModel = buildInlineTypingModel('I like English', 'I English like');
    expect(orderModel.wordSlots[0].chars.every((c) => c.status === 'correct')).toBe(true);
    expect(orderModel.wordSlots[1].chars.some((c) => c.status === 'incorrect')).toBe(true);
    expect(orderModel.wordSlots[2].chars.some((c) => c.status === 'incorrect')).toBe(true);

    // 7. Extra words beyond target length are marked incorrect
    const extraWordModel = buildInlineTypingModel('Hello world', 'Hello world extra');
    expect(extraWordModel.wordSlots[2].isExtraWord).toBe(true);
    expect(extraWordModel.wordSlots[2].chars.every((c) => c.status === 'incorrect')).toBe(true);
  });
});

