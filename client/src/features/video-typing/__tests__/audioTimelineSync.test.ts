/**
 * VocaLearn — Audio Clip Timeline Click, Segment Playback & Video Sync Tests
 * Validates clickable clip/timestamp playback, bounded segment end stopping,
 * mid-playback clip switching, seeked synchronization, manual scrubbing,
 * listener cleanup, and TranscriptDisplay hidden-text preservation.
 */

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import {
  DEFAULT_SEGMENT_END_TOLERANCE_MS,
  computeEffectiveSegmentEndMs,
  evaluateBoundedPlaybackStep,
  findSegmentIndexForTimeMs,
  seekMediaAndPlay,
  type SegmentPlaybackMedia,
} from '../hooks/useVideoSync';
import { TranscriptDisplay } from '../components/TranscriptDisplay';
import { PracticeModeSelector } from '../components/PracticeModeSelector';
import { ContinuousRangePanel } from '../components/ContinuousRangePanel';
import { computeWordDiff } from '../utils/wordDiff';
import { computeTypingMetrics } from '../utils/typingMetrics';
import type { TranscriptSegment } from '../types';

function createMockMedia(initial?: Partial<SegmentPlaybackMedia>): SegmentPlaybackMedia & {
  listeners: Record<string, Set<() => void>>;
  emit: (event: string) => void;
  playMock: ReturnType<typeof vi.fn>;
  pauseMock: ReturnType<typeof vi.fn>;
} {
  const listeners: Record<string, Set<() => void>> = {};
  const playMock = vi.fn(() => {
    media.paused = false;
    return Promise.resolve();
  });
  const pauseMock = vi.fn(() => {
    media.paused = true;
  });

  const media: SegmentPlaybackMedia & {
    listeners: Record<string, Set<() => void>>;
    emit: (event: string) => void;
    playMock: ReturnType<typeof vi.fn>;
    pauseMock: ReturnType<typeof vi.fn>;
  } = {
    currentTime: initial?.currentTime ?? 0,
    paused: initial?.paused ?? true,
    readyState: initial?.readyState ?? 4,
    play: playMock,
    pause: pauseMock,
    addEventListener(type, listener) {
      if (!listeners[type]) listeners[type] = new Set();
      listeners[type].add(listener);
    },
    removeEventListener(type, listener) {
      listeners[type]?.delete(listener);
    },
    listeners,
    emit(event: string) {
      const set = listeners[event];
      if (!set) return;
      for (const fn of [...set]) {
        fn();
      }
    },
    playMock,
    pauseMock,
  };

  return media;
}

const sampleSegments: TranscriptSegment[] = Array.from({ length: 8 }, (_, idx) => ({
  id: `seg-${idx + 1}`,
  sentenceIndex: idx,
  startMs: idx * 4000,
  endMs: (idx + 1) * 4000,
  text: `Sentence number ${idx + 1} spoken clearly.`,
}));

describe('Audio Clip Timeline & Video Synchronization', () => {
  it('1 & 2. Seeks to exact clip startSeconds (Clip #1 and Clip #7), waits for seeked, and starts playback', () => {
    const media = createMockMedia({ currentTime: 0, paused: true, readyState: 4 });
    let requestId = 1;
    let seekingState = false;
    let activeCleanup: (() => void) | null = null;

    // Click Clip #7 (index 6: startMs = 24000 -> 24s, endMs = 28000 -> 28s)
    seekMediaAndPlay({
      media,
      targetSeconds: sampleSegments[6].startMs / 1000,
      isRequestCurrent: () => requestId === 1,
      onSeekStateChange: (s) => {
        seekingState = s;
      },
      onCleanupChange: (fn) => {
        activeCleanup = fn;
      },
    });

    // Must seek to startSeconds (24s), never endSeconds (28s), and wait for seeked before play()
    expect(media.currentTime).toBe(24);
    expect(seekingState).toBe(true);
    expect(media.playMock).not.toHaveBeenCalled();

    // Browser completes seek
    media.emit('seeked');
    expect(seekingState).toBe(false);
    expect(activeCleanup).toBeNull();
    expect(media.playMock).toHaveBeenCalledTimes(1);

    // Click Clip #1 (index 0: startMs = 0 -> 0s)
    requestId = 2;
    seekMediaAndPlay({
      media,
      targetSeconds: sampleSegments[0].startMs / 1000,
      isRequestCurrent: () => requestId === 2,
      onSeekStateChange: (s) => {
        seekingState = s;
      },
      onCleanupChange: (fn) => {
        activeCleanup = fn;
      },
    });

    // Prior audio paused immediately during seek to prevent overlap
    expect(media.pauseMock).toHaveBeenCalledTimes(1);
    expect(media.currentTime).toBe(0);
    media.emit('seeked');
    expect(media.playMock).toHaveBeenCalledTimes(2);
  });

  it('4 & 7. Cancels prior pending seek and avoids duplicate playback when switching clips mid-seek', () => {
    const media = createMockMedia({ currentTime: 2, paused: false, readyState: 4 });
    let activeRequestId = 1;
    const cleanupHolder: { fn: (() => void) | null } = { fn: null };
    const errors: unknown[] = [];

    // User clicks Clip #2 (4s) while Clip #1 was playing
    const req1 = activeRequestId;
    seekMediaAndPlay({
      media,
      targetSeconds: 4,
      isRequestCurrent: () => activeRequestId === req1,
      onSeekStateChange: () => {},
      onCleanupChange: (fn) => {
        cleanupHolder.fn = fn;
      },
      onError: (err) => errors.push(err),
    });
    expect(media.listeners.seeked?.size).toBe(1);

    // Before Clip #2 finishes seeking, user switches immediately to Clip #7 (24s)
    cleanupHolder.fn?.();
    activeRequestId = 2;
    const req2 = activeRequestId;
    seekMediaAndPlay({
      media,
      targetSeconds: 24,
      isRequestCurrent: () => activeRequestId === req2,
      onSeekStateChange: () => {},
      onCleanupChange: (fn) => {
        cleanupHolder.fn = fn;
      },
      onError: (err) => errors.push(err),
    });

    // Only one seeked listener should remain registered (old listener cleaned up)
    expect(media.listeners.seeked?.size).toBe(1);
    expect(media.currentTime).toBe(24);

    media.emit('seeked');
    // play() invoked once for the latest selected clip (never twice for stale clip)
    expect(media.playMock).toHaveBeenCalledTimes(1);
    expect(errors).toHaveLength(0);
  });

  it('handles seeking when metadata is not loaded yet (readyState === 0) and cleans up on error', () => {
    const media = createMockMedia({ currentTime: 0, paused: true, readyState: 0 });
    let seekingState = false;
    let cleanup: (() => void) | null = null;

    seekMediaAndPlay({
      media,
      targetSeconds: 12,
      isRequestCurrent: () => true,
      onSeekStateChange: (s) => {
        seekingState = s;
      },
      onCleanupChange: (fn) => {
        cleanup = fn;
      },
    });

    expect(seekingState).toBe(true);
    expect(media.currentTime).toBe(0);

    media.readyState = 4;
    media.emit('loadedmetadata');
    expect(media.currentTime).toBe(12);

    media.emit('seeked');
    expect(seekingState).toBe(false);
    expect(cleanup).toBeNull();
    expect(media.playMock).toHaveBeenCalledTimes(1);
  });

  it('5 & 6. Syncs active clip index accurately during playback and manual video seeking', () => {
    // At Clip #7 start boundary (24000ms), resolves to Clip #7 (index 6), NOT Clip #6
    expect(findSegmentIndexForTimeMs(sampleSegments, 24000)).toBe(6);

    // While Clip #6 (index 5: 20000..24000) is active boundary, keep index 5 at exact 24000ms
    expect(findSegmentIndexForTimeMs(sampleSegments, 24000, 5)).toBe(5);

    // Mid-clip manual seek updates active highlight to matching segment
    expect(findSegmentIndexForTimeMs(sampleSegments, 9500)).toBe(2);
    expect(findSegmentIndexForTimeMs(sampleSegments, 31999)).toBe(7);

    // Gap between non-contiguous segments selects the latest started segment
    const gappedSegments: TranscriptSegment[] = [
      { id: 'a', sentenceIndex: 0, startMs: 1000, endMs: 3000, text: 'First' },
      { id: 'b', sentenceIndex: 1, startMs: 5000, endMs: 8000, text: 'Second' },
    ];
    expect(findSegmentIndexForTimeMs(gappedSegments, 4000)).toBe(0);
    expect(findSegmentIndexForTimeMs(gappedSegments, 5000)).toBe(1);
  });

  it('UI preserves hidden transcript, renders clickable row and interactive timestamp button, and highlights active clip with purple accent', () => {
    const html = renderToStaticMarkup(
      React.createElement(TranscriptDisplay, {
        segments: sampleSegments.slice(0, 3),
        activeSegmentIndex: 1,
        completedSegmentIndices: new Set([0]),
        onSegmentClick: () => {},
        isRevealed: false,
        onToggleReveal: () => {},
      })
    );

    // Clip #1 completed -> revealed; Clip #2 (active) and Clip #3 -> hidden during practice
    expect(html).toContain('Sentence number 1 spoken clearly.');
    expect(html).not.toContain('Sentence number 2 spoken clearly.');
    expect(html).not.toContain('Sentence number 3 spoken clearly.');
    expect(html).toContain('Spoken sentence hidden (Listen to audio)');

    // Interactive clip row + clickable timestamp range buttons with pointer cursor + purple brand highlight
    expect(html).toContain('role="button"');
    expect(html).toContain('aria-current="true"');
    expect(html).toContain('bg-brand-50/90');
    expect(html).toContain('00:00 – 00:04');
    expect(html).toContain('00:04 – 00:08');
    expect(html).toContain('cursor-pointer');
  });

  it('3. Stops and pauses playback exactly when reaching selected segment end without advancing to next clip', () => {
    // Before segment #1 end (3500ms < 4000ms): keep playing
    expect(
      evaluateBoundedPlaybackStep({
        currentTimeMs: 3500,
        boundIndex: 0,
        boundEndMs: 4000,
        pausedEnd: null,
        isPaused: false,
      })
    ).toBeNull();

    // Reaching segment #1 end (4050ms >= 4000ms): pause, clamp to 4000ms, keep Clip #1 active
    const stopStep = evaluateBoundedPlaybackStep({
      currentTimeMs: 4050,
      boundIndex: 0,
      boundEndMs: 4000,
      pausedEnd: null,
      isPaused: false,
    });
    expect(stopStep).toEqual({
      shouldPause: true,
      lockedTimeMs: 4000,
      lockedIndex: 0,
      clearBound: true,
      pausedEnd: { index: 0, endMs: 4000 },
    });

    // Trailing timeupdate event right after pause (4120ms while paused): stay locked on Clip #1
    const jitterStep = evaluateBoundedPlaybackStep({
      currentTimeMs: 4120,
      boundIndex: null,
      boundEndMs: null,
      pausedEnd: { index: 0, endMs: 4000 },
      isPaused: true,
    });
    expect(jitterStep).toEqual({
      shouldPause: false,
      lockedTimeMs: 4000,
      lockedIndex: 0,
      clearBound: false,
      pausedEnd: { index: 0, endMs: 4000 },
    });
  });

  it('plays complete final word past ASR endMs using configurable 500ms tolerance without bleeding into next sentence', () => {
    const seg1: TranscriptSegment = {
      id: 'late-tail-1',
      sentenceIndex: 0,
      startMs: 8000,
      endMs: 11000,
      text: 'This final word trails past eleven seconds.',
    };
    const seg2Far: TranscriptSegment = {
      id: 'late-tail-2-far',
      sentenceIndex: 1,
      startMs: 12000,
      endMs: 15500,
      text: 'Next sentence after pause.',
    };
    const seg2Near: TranscriptSegment = {
      id: 'late-tail-2-near',
      sentenceIndex: 1,
      startMs: 11250,
      endMs: 14500,
      text: 'Nearby next sentence.',
    };
    const seg2Immediate: TranscriptSegment = {
      id: 'late-tail-2-immediate',
      sentenceIndex: 1,
      startMs: 11000,
      endMs: 14000,
      text: 'Contiguous next sentence.',
    };

    expect(DEFAULT_SEGMENT_END_TOLERANCE_MS).toBe(500);

    // Case 1: Sufficient gap (>= 500ms) -> full 500ms buffer up to 11500ms
    const endWithGap = computeEffectiveSegmentEndMs({
      segment: seg1,
      nextSegment: seg2Far,
    });
    expect(endWithGap).toBe(11500);

    // At 11350ms (spoken tail after nominal 11000ms end): MUST NOT cut off playback
    expect(
      evaluateBoundedPlaybackStep({
        currentTimeMs: 11350,
        boundIndex: 0,
        boundEndMs: endWithGap,
        pausedEnd: null,
        isPaused: false,
      })
    ).toBeNull();

    // At 11540ms (>= 11500ms): stops cleanly right after sentence finishes
    expect(
      evaluateBoundedPlaybackStep({
        currentTimeMs: 11540,
        boundIndex: 0,
        boundEndMs: endWithGap,
        pausedEnd: null,
        isPaused: false,
      })
    ).toEqual({
      shouldPause: true,
      lockedTimeMs: 11500,
      lockedIndex: 0,
      clearBound: true,
      pausedEnd: { index: 0, endMs: 11500 },
    });

    // Case 2: Next sentence starts nearby (250ms gap) -> bounded fallback buffer covers up to 11500ms (250ms into next)
    const endWithNearbyNext = computeEffectiveSegmentEndMs({
      segment: seg1,
      nextSegment: seg2Near,
    });
    expect(endWithNearbyNext).toBe(11500);

    // During playback buffer (11350ms > seg2Near.startMs 11250ms), Clip #1 stays highlighted!
    expect(findSegmentIndexForTimeMs([seg1, seg2Near], 11350, 0, endWithNearbyNext)).toBe(0);

    // Case 3: Contiguous timestamps (0ms gap) -> bounded 300ms fallback tail (11300ms) without acoustic metadata
    expect(
      computeEffectiveSegmentEndMs({
        segment: seg1,
        nextSegment: seg2Immediate,
      })
    ).toBe(11300);

    // Case 4: Custom configurable tolerance & last clip capping at clipEndMs
    expect(
      computeEffectiveSegmentEndMs({
        segment: seg1,
        nextSegment: seg2Far,
        endToleranceMs: 250,
      })
    ).toBe(11250);
    expect(
      computeEffectiveSegmentEndMs({
        segment: seg1,
        clipEndMs: 11300,
      })
    ).toBe(11300);

    // Original transcript timestamps remain completely unmodified
    expect(seg1.startMs).toBe(8000);
    expect(seg1.endMs).toBe(11000);
  });

  it('respects audio-silence, word-timestamp, and manual-override playbackEndMs boundaries cleanly', () => {
    const segWithSilence: TranscriptSegment = {
      id: 'silence-1',
      sentenceIndex: 0,
      startMs: 8000,
      endMs: 11000,
      playbackEndMs: 11850,
      boundaryDetectionMethod: 'audio-silence',
      text: 'Sentence trailing into silence.',
    };
    const segWithAdjacentNext: TranscriptSegment = {
      id: 'silence-2',
      sentenceIndex: 1,
      startMs: 11000,
      endMs: 15000,
      text: 'Next speaker.',
    };

    expect(
      computeEffectiveSegmentEndMs({
        segment: segWithSilence,
        nextSegment: segWithAdjacentNext,
      })
    ).toBe(11850);

    // Manual override even allows trimming earlier or later than original endMs
    const manualOverrideSeg: TranscriptSegment = {
      ...segWithSilence,
      playbackEndMs: 10900,
      boundaryDetectionMethod: 'manual-override',
    };
    expect(
      computeEffectiveSegmentEndMs({
        segment: manualOverrideSeg,
        nextSegment: segWithAdjacentNext,
      })
    ).toBe(10900);

    // Fallback without acoustic metadata still allows bounded 300ms tail on contiguous segments
    const fallbackSeg: TranscriptSegment = {
      id: 'fallback-1',
      sentenceIndex: 0,
      startMs: 8000,
      endMs: 11000,
      text: 'Clip #1',
    };
    expect(
      computeEffectiveSegmentEndMs({
        segment: fallbackSeg,
        nextSegment: segWithAdjacentNext,
      })
    ).toBe(11300);
  });

  it('keeps split phrase target transcripts aligned 1:1 with their playable boundaries', () => {
    const splitSegments: TranscriptSegment[] = [
      {
        id: 'seg-0-part-0',
        sentenceIndex: 0,
        startMs: 8000,
        endMs: 10875,
        playbackEndMs: 11135,
        boundaryDetectionMethod: 'audio-silence',
        text: 'Previously on Peter screws the pooch,',
      },
      {
        id: 'seg-0-part-1',
        sentenceIndex: 1,
        startMs: 11210,
        endMs: 13075,
        playbackEndMs: 13335,
        boundaryDetectionMethod: 'audio-silence',
        text: 'I tell you to stay away from this.',
      },
    ];

    const end0 = computeEffectiveSegmentEndMs({
      segment: splitSegments[0],
      nextSegment: splitSegments[1],
    });
    const end1 = computeEffectiveSegmentEndMs({
      segment: splitSegments[1],
    });

    expect(end0).toBe(11135);
    expect(end0).toBeLessThan(splitSegments[1].startMs);
    expect(end1).toBe(13335);
    expect(findSegmentIndexForTimeMs(splitSegments, 11100, 0, end0)).toBe(0);
    expect(findSegmentIndexForTimeMs(splitSegments, 11250)).toBe(1);
  });

  it('flags uncertain alignment with Check Timing badge while keeping transcript hidden', () => {
    const html = renderToStaticMarkup(
      React.createElement(TranscriptDisplay, {
        segments: [
          {
            ...sampleSegments[0],
            confidence: 0.45,
            needsReview: true,
            boundaryDetectionMethod: 'fallback',
          },
        ],
        activeSegmentIndex: 0,
        completedSegmentIndices: new Set<number>(),
        onSegmentClick: () => {},
        isRevealed: false,
        onToggleReveal: () => {},
      })
    );

    expect(html).toContain('Check Timing');
    expect(html).not.toContain(sampleSegments[0].text);
    expect(html).toContain('Spoken sentence hidden (Listen to audio)');
  });

  it('renders PracticeModeSelector defaulting to Smart Sentence and ContinuousRangePanel cleanly', () => {
    const modeHtml = renderToStaticMarkup(
      React.createElement(PracticeModeSelector, {
        activeMode: 'smart-sentence',
        onModeChange: () => {},
      })
    );
    expect(modeHtml).toContain('Smart Sentence');
    expect(modeHtml).toContain('Continuous Listening');
    expect(modeHtml).toContain('Default');
    expect(modeHtml).toContain('aria-pressed="true"');

    const rangeHtml = renderToStaticMarkup(
      React.createElement(ContinuousRangePanel, {
        segments: sampleSegments.slice(0, 4),
        startIndex: 0,
        endIndex: 2,
        rangeStartMs: 0,
        rangeEndMs: 12000,
        isPlaying: false,
        onChangeStartIndex: () => {},
        onChangeEndIndex: () => {},
        onSelectFullRange: () => {},
        onPlayOrReplayRange: () => {},
        onPausePlayback: () => {},
      })
    );
    expect(rangeHtml).toContain('Continuous Range');
    expect(rangeHtml).toContain('00:00 – 00:12');
    expect(rangeHtml).toContain('3 phrases');
    expect(rangeHtml).toContain('Play Range');
    expect(rangeHtml).not.toContain('Sentence number 1');
  });

  it('evaluates full continuous transcript with flexible typing rules, word diff, and WPM/accuracy metrics', () => {
    const continuousTarget =
      'Previously on Peter screws the pooch, I tell you to stay away from this.';
    const typedExactFlexible =
      'previously on peter screws the pooch i tell you to stay away from this';

    const diffOk = computeWordDiff(continuousTarget, typedExactFlexible);
    expect(diffOk.isExactMatch).toBe(true);
    expect(diffOk.missingWords).toHaveLength(0);
    expect(diffOk.extraWords).toHaveLength(0);

    const metricsOk = computeTypingMetrics({
      target: continuousTarget,
      typed: typedExactFlexible,
      elapsedSeconds: 15,
      rawErrors: 0,
      totalKeystrokes: typedExactFlexible.length,
      mode: 'strict',
    });
    expect(metricsOk.isComplete).toBe(true);
    expect(metricsOk.accuracy).toBe(100.0);
    expect(metricsOk.netWpm).toBeGreaterThan(0);

    const typedWithMistakes =
      'previously on peter screws the pooch i tell you to walk away from';
    const diffErr = computeWordDiff(continuousTarget, typedWithMistakes);
    expect(diffErr.isExactMatch).toBe(false);
    expect(diffErr.missingWords).toEqual(['stay', 'this.']);
    expect(diffErr.extraWords).toEqual(['walk']);
  });
});
