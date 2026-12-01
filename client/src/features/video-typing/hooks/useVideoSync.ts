/**
 * VocaLearn — Reliable Video Sync Hook
 * Uses HTML5 video.currentTime as single source of truth for continuous, smooth playback:
 * - Plays continuously from beginning to end without unexpected pauses
 * - Native video event integration (play, pause, playing, waiting, ended, loadedmetadata)
 * - Auto-pause at sentence boundaries is optional and disabled by default
 * - Supports clip boundaries (clipStartMs, clipEndMs) for focused short lessons
 * - Never seeks passively; only seeks on explicit user interaction
 */

import { useState, useRef, useCallback, useEffect } from 'react';
import type { TranscriptSegment, VideoSyncSettings, VideoSyncState } from '../types';
import type { YTPlayerInstance } from '../utils/youtube';

const DEFAULT_SYNC_STATE: VideoSyncState = {
  isPlaying: false,
  currentTimeMs: 0,
  activeSegmentIndex: 0,
  playbackSpeed: 1.0,
  isBuffering: false,
  durationMs: 0,
};

export const DEFAULT_SEGMENT_END_TOLERANCE_MS = 500;
const FALLBACK_NEARBY_OVERLAP_MS = 300;

export interface SegmentPlaybackDiagnostics {
  segmentIndex: number;
  segmentId: string;
  startMs: number;
  originalEndMs: number;
  effectiveEndMs: number;
  nextSegmentStartMs: number | null;
  currentTimeMs: number;
  actualPauseTimeMs: number | null;
  detectionMethod: string;
  pauseReason: string | null;
}

export interface UseVideoSyncOptions {
  segments: TranscriptSegment[];
  settings: VideoSyncSettings;
  clipStartMs?: number;
  clipEndMs?: number;
  /** Configurable fallback tail buffer past ASR endMs when audio analysis is unavailable (default: 500ms) */
  segmentEndToleranceMs?: number;
  onSegmentChange?: (index: number) => void;
  onSegmentPlaybackComplete?: (index: number) => void;
  onRangePlaybackComplete?: () => void;
  onClipEnd?: () => void;
}

/**
 * Computes the safe playback stop boundary for a bounded segment without modifying
 * the original transcript timestamps.
 * - Uses manual override or acoustic/word-level `segment.playbackEndMs` when present.
 * - Otherwise uses `endToleranceMs` (default 500ms) with bounded nearby-segment overlap.
 */
export function computeEffectiveSegmentEndMs(params: {
  segment: TranscriptSegment;
  nextSegment?: TranscriptSegment;
  endToleranceMs?: number;
  clipEndMs?: number;
}): number {
  const {
    segment,
    nextSegment,
    endToleranceMs = DEFAULT_SEGMENT_END_TOLERANCE_MS,
    clipEndMs,
  } = params;

  const capAtClipEnd = (candidateMs: number): number => {
    if (typeof clipEndMs === 'number' && clipEndMs > segment.endMs) {
      return Math.min(candidateMs, clipEndMs);
    }
    return candidateMs;
  };

  if (
    typeof segment.playbackEndMs === 'number' &&
    Number.isFinite(segment.playbackEndMs) &&
    segment.playbackEndMs > segment.startMs
  ) {
    if (segment.boundaryDetectionMethod === 'manual-override') {
      return capAtClipEnd(segment.playbackEndMs);
    }
    return capAtClipEnd(Math.max(segment.endMs, segment.playbackEndMs));
  }

  const safeToleranceMs = Math.max(0, endToleranceMs);
  const desiredEndMs = segment.endMs + safeToleranceMs;

  if (!nextSegment) {
    return capAtClipEnd(desiredEndMs);
  }

  const gapMs = nextSegment.startMs - segment.endMs;
  if (gapMs >= safeToleranceMs) {
    return capAtClipEnd(desiredEndMs);
  }

  const nextDurationMs = Math.max(0, nextSegment.endMs - nextSegment.startMs);
  const allowedOverlapMs = Math.min(
    FALLBACK_NEARBY_OVERLAP_MS,
    Math.floor(nextDurationMs * 0.35),
    Math.max(0, safeToleranceMs - Math.max(0, gapMs))
  );
  const boundedByNext = nextSegment.startMs + allowedOverlapMs;
  const effectiveEndMs = Math.max(segment.endMs, Math.min(desiredEndMs, boundedByNext));

  return capAtClipEnd(effectiveEndMs);
}

/**
 * Resolves the active segment index matching a playback position in milliseconds.
 * Prefers `preferredIndex` while playback remains within its effective end window.
 */
export function findSegmentIndexForTimeMs(
  segments: TranscriptSegment[],
  currentTimeMs: number,
  preferredIndex?: number | null,
  preferredEndMs?: number | null
): number {
  if (segments.length === 0) return -1;

  if (
    typeof preferredIndex === 'number' &&
    preferredIndex >= 0 &&
    preferredIndex < segments.length
  ) {
    const preferred = segments[preferredIndex];
    const effectivePreferredEndMs =
      typeof preferredEndMs === 'number' ? Math.max(preferred.endMs, preferredEndMs) : preferred.endMs;
    if (currentTimeMs >= preferred.startMs && currentTimeMs <= effectivePreferredEndMs) {
      return preferredIndex;
    }
  }

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const isLast = i === segments.length - 1;
    const withinEnd = isLast ? currentTimeMs <= seg.endMs : currentTimeMs < seg.endMs;
    if (currentTimeMs >= seg.startMs && withinEnd) {
      return i;
    }
  }

  for (let i = segments.length - 1; i >= 0; i--) {
    if (currentTimeMs >= segments[i].startMs) {
      return i;
    }
  }

  return 0;
}

export interface SegmentPlaybackMedia {
  currentTime: number;
  paused: boolean;
  readyState: number;
  play: () => Promise<void> | void;
  pause: () => void;
  addEventListener: (type: string, listener: () => void, options?: { once?: boolean }) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

function attachOnceWithError(
  media: SegmentPlaybackMedia,
  eventName: 'seeked' | 'loadedmetadata',
  onSuccess: () => void,
  onError: () => void,
  onCleanupChange: (cleanup: (() => void) | null) => void
): () => void {
  const cleanup = () => {
    media.removeEventListener(eventName, handleSuccess);
    media.removeEventListener('error', handleError);
  };
  const handleSuccess = () => {
    cleanup();
    onCleanupChange(null);
    onSuccess();
  };
  const handleError = () => {
    cleanup();
    onCleanupChange(null);
    onError();
  };
  onCleanupChange(cleanup);
  media.addEventListener(eventName, handleSuccess, { once: true });
  media.addEventListener('error', handleError, { once: true });
  return cleanup;
}

/**
 * Seeks an HTML5 media element to `targetSeconds`, waits for `seeked` (and `loadedmetadata`
 * if metadata is not yet ready), and starts playback without overlapping prior audio.
 */
export function seekMediaAndPlay(params: {
  media: SegmentPlaybackMedia;
  targetSeconds: number;
  isRequestCurrent: () => boolean;
  onSeekStateChange: (isSeeking: boolean) => void;
  onCleanupChange: (cleanup: (() => void) | null) => void;
  onError?: (err: unknown) => void;
}): void {
  const { media, targetSeconds, isRequestCurrent, onSeekStateChange, onCleanupChange, onError } =
    params;

  const startPlayback = () => {
    if (!isRequestCurrent()) return;
    try {
      const playResult = media.play();
      if (playResult && typeof playResult.catch === 'function') {
        playResult.catch((err: unknown) => {
          onError?.(err);
        });
      }
    } catch (err: unknown) {
      onError?.(err);
    }
  };

  const seekThenPlay = () => {
    if (!isRequestCurrent()) return;

    if (Math.abs(media.currentTime - targetSeconds) <= 0.02) {
      onSeekStateChange(false);
      startPlayback();
      return;
    }

    if (!media.paused) {
      media.pause();
    }

    onSeekStateChange(true);
    const cleanupSeekListeners = attachOnceWithError(
      media,
      'seeked',
      () => {
        if (!isRequestCurrent()) return;
        onSeekStateChange(false);
        startPlayback();
      },
      () => {
        if (isRequestCurrent()) {
          onSeekStateChange(false);
        }
      },
      onCleanupChange
    );

    try {
      media.currentTime = targetSeconds;
    } catch (err: unknown) {
      cleanupSeekListeners();
      onError?.(err);
      onCleanupChange(null);
      onSeekStateChange(false);
    }
  };

  if (media.readyState === 0 && targetSeconds > 0) {
    onSeekStateChange(true);
    attachOnceWithError(
      media,
      'loadedmetadata',
      seekThenPlay,
      () => {
        if (isRequestCurrent()) {
          onSeekStateChange(false);
        }
      },
      onCleanupChange
    );
    return;
  }

  seekThenPlay();
}

export interface BoundedPlaybackStepResult {
  shouldPause: boolean;
  lockedTimeMs?: number;
  lockedIndex?: number;
  clearBound?: boolean;
  pausedEnd?: { index: number; endMs: number } | null;
}

/**
 * Pure boundary check for bounded single-clip playback and post-pause jitter protection.
 */
export function evaluateBoundedPlaybackStep(params: {
  currentTimeMs: number;
  boundIndex: number | null;
  boundEndMs: number | null;
  pausedEnd: { index: number; endMs: number } | null;
  isPaused: boolean;
}): BoundedPlaybackStepResult | null {
  const { currentTimeMs, boundIndex, boundEndMs, pausedEnd, isPaused } = params;

  if (boundEndMs !== null && boundIndex !== null && currentTimeMs >= boundEndMs) {
    return {
      shouldPause: true,
      lockedTimeMs: boundEndMs,
      lockedIndex: boundIndex,
      clearBound: true,
      pausedEnd: { index: boundIndex, endMs: boundEndMs },
    };
  }

  if (
    pausedEnd &&
    isPaused &&
    currentTimeMs >= pausedEnd.endMs &&
    currentTimeMs <= pausedEnd.endMs + 500
  ) {
    return {
      shouldPause: false,
      lockedTimeMs: pausedEnd.endMs,
      lockedIndex: pausedEnd.index,
      clearBound: false,
      pausedEnd,
    };
  }

  return null;
}

export function useVideoSync(options: UseVideoSyncOptions) {
  const {
    segments,
    settings,
    clipStartMs,
    clipEndMs,
    segmentEndToleranceMs = DEFAULT_SEGMENT_END_TOLERANCE_MS,
    onSegmentChange,
    onSegmentPlaybackComplete,
    onRangePlaybackComplete,
    onClipEnd,
  } = options;

  const [syncState, setSyncState] = useState<VideoSyncState>(DEFAULT_SYNC_STATE);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);

  // References for synchronization state without creating re-render loops
  const lastActiveIndexRef = useRef<number>(-1);
  const hasPausedForSegmentRef = useRef<number | null>(null);
  const isSeekingRef = useRef<boolean>(false);
  const pendingPlayRequestIdRef = useRef<number>(0);
  const seekCleanupRef = useRef<(() => void) | null>(null);
  const ytSeekGuardTimerRef = useRef<number | null>(null);
  const segmentBoundaryIndexRef = useRef<number | null>(null);
  const segmentBoundaryEndMsRef = useRef<number | null>(null);
  const rangeBoundaryEndMsRef = useRef<number | null>(null);
  const pausedAtSegmentEndRef = useRef<{ index: number; endMs: number } | null>(null);

  const clearPendingSeek = useCallback(() => {
    if (seekCleanupRef.current) {
      seekCleanupRef.current();
      seekCleanupRef.current = null;
    }
    if (ytSeekGuardTimerRef.current !== null) {
      window.clearTimeout(ytSeekGuardTimerRef.current);
      ytSeekGuardTimerRef.current = null;
    }
    isSeekingRef.current = false;
  }, []);

  // Cleanup any pending seek listeners/timers on unmount or segment list change
  useEffect(() => {
    clearPendingSeek();
    segmentBoundaryIndexRef.current = null;
    segmentBoundaryEndMsRef.current = null;
    rangeBoundaryEndMsRef.current = null;
    pausedAtSegmentEndRef.current = null;
    lastActiveIndexRef.current = -1;
    hasPausedForSegmentRef.current = null;

    return () => {
      pendingPlayRequestIdRef.current++;
      clearPendingSeek();
    };
  }, [segments, clearPendingSeek]);

  const getMediaCurrentTimeMs = useCallback((): number | null => {
    if (ytPlayerRef.current) {
      try {
        return Math.round(ytPlayerRef.current.getCurrentTime() * 1000);
      } catch {
        return null;
      }
    }
    if (videoRef.current) {
      return Math.round(videoRef.current.currentTime * 1000);
    }
    return null;
  }, []);

  const isMediaPaused = useCallback((): boolean => {
    if (ytPlayerRef.current) {
      try {
        return ytPlayerRef.current.getPlayerState() !== 1;
      } catch {
        return true;
      }
    }
    if (videoRef.current) {
      return videoRef.current.paused;
    }
    return true;
  }, []);

  const pauseMedia = useCallback(() => {
    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.pauseVideo();
      } catch {
        // Ignore unready YouTube player
      }
      return;
    }
    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }
  }, []);

  const seekMediaSeconds = useCallback((seconds: number) => {
    const safeSeconds = Math.max(0, seconds);
    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.seekTo(safeSeconds, true);
      } catch {
        // Ignore unready YouTube player
      }
      return;
    }
    if (videoRef.current) {
      videoRef.current.currentTime = safeSeconds;
    }
  }, []);

  // Sync speed setting to active media playbackRate
  useEffect(() => {
    const video = videoRef.current;
    if (video) {
      video.playbackRate = settings.playbackSpeed;
    }
    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.setPlaybackRate(settings.playbackSpeed);
      } catch {
        // Ignore unready YouTube player
      }
    }
    setSyncState((prev) => ({ ...prev, playbackSpeed: settings.playbackSpeed }));
  }, [settings.playbackSpeed]);

  /**
   * Native Video Event Handlers
   */
  const handlePlay = useCallback(() => {
    pausedAtSegmentEndRef.current = null;
    setSyncState((prev) => ({ ...prev, isPlaying: true }));
  }, []);

  const handlePause = useCallback(() => {
    setSyncState((prev) => ({ ...prev, isPlaying: false }));
  }, []);

  const handlePlaying = useCallback(() => {
    setSyncState((prev) => ({ ...prev, isPlaying: true, isBuffering: false }));
  }, []);

  const handleWaiting = useCallback(() => {
    setSyncState((prev) => ({ ...prev, isBuffering: true }));
  }, []);

  const handleEnded = useCallback(() => {
    setSyncState((prev) => ({ ...prev, isPlaying: false, isBuffering: false }));
    onClipEnd?.();
  }, [onClipEnd]);

  const handleLoadedMetadata = useCallback(() => {
    if (ytPlayerRef.current) {
      try {
        const durationMs = Math.round(ytPlayerRef.current.getDuration() * 1000);
        setSyncState((prev) => ({
          ...prev,
          durationMs: durationMs || prev.durationMs,
        }));
      } catch {
        // Ignore unready YouTube player
      }
      return;
    }
    const video = videoRef.current;
    if (!video) return;

    const durationMs = Math.round(video.duration * 1000);
    setSyncState((prev) => ({
      ...prev,
      durationMs: durationMs || prev.durationMs,
    }));
  }, []);

  /**
   * timeupdate: Updates currentTime, pauses cleanly at selected segment boundaries,
   * and keeps active segment highlighting synchronized with video position.
   */
  const handleTimeUpdate = useCallback(() => {
    if (isSeekingRef.current) return;
    const currentTimeMs = getMediaCurrentTimeMs();
    if (currentTimeMs === null) return;

    // 1. Stop playback cleanly at bounded single-clip end timestamp (timeline click / replay)
    const boundaryStep = evaluateBoundedPlaybackStep({
      currentTimeMs,
      boundIndex: segmentBoundaryIndexRef.current,
      boundEndMs: segmentBoundaryEndMsRef.current,
      pausedEnd: pausedAtSegmentEndRef.current,
      isPaused: isMediaPaused(),
    });
    if (boundaryStep && boundaryStep.lockedIndex !== undefined && boundaryStep.lockedTimeMs !== undefined) {
      if (boundaryStep.shouldPause) {
        pauseMedia();
      }
      if (boundaryStep.clearBound) {
        segmentBoundaryEndMsRef.current = null;
        segmentBoundaryIndexRef.current = null;
      }
      if (boundaryStep.pausedEnd !== undefined) {
        pausedAtSegmentEndRef.current = boundaryStep.pausedEnd;
      }
      lastActiveIndexRef.current = boundaryStep.lockedIndex;
      setSyncState((prev) => ({
        ...prev,
        isPlaying: false,
        currentTimeMs: boundaryStep.lockedTimeMs!,
        activeSegmentIndex: boundaryStep.lockedIndex!,
      }));
      if (boundaryStep.shouldPause) {
        const seg = segments[boundaryStep.lockedIndex];
        const nextSeg = segments[boundaryStep.lockedIndex + 1];
        console.info('[VocaLearn PlaybackBoundary] pause', {
          segmentIndex: boundaryStep.lockedIndex,
          segmentId: seg?.id,
          currentTimeMs,
          originalEndMs: seg?.endMs ?? null,
          effectiveEndMs: boundaryStep.lockedTimeMs,
          nextSegmentStartMs: nextSeg?.startMs ?? null,
          actualPauseTimeMs: currentTimeMs,
          detectionMethod: seg?.boundaryDetectionMethod ?? 'fallback',
          pauseReason: 'segment_boundary_reached',
        });
        onSegmentPlaybackComplete?.(boundaryStep.lockedIndex);
      }
      return;
    }

    // 1b. Stop playback cleanly at Continuous / Custom range end (plays continuously through internal sentences)
    const rangeEndMs = rangeBoundaryEndMsRef.current;
    if (rangeEndMs !== null && currentTimeMs >= rangeEndMs) {
      pauseMedia();
      rangeBoundaryEndMsRef.current = null;
      setSyncState((prev) => ({
        ...prev,
        isPlaying: false,
        currentTimeMs: rangeEndMs,
      }));
      onRangePlaybackComplete?.();
      return;
    }

    // 2. Check clip end boundary (if lesson is a bounded clip)
    if (typeof clipEndMs === 'number' && clipEndMs > 0 && currentTimeMs >= clipEndMs) {
      if (!isMediaPaused()) {
        pauseMedia();
      }
      setSyncState((prev) => ({
        ...prev,
        isPlaying: false,
        currentTimeMs: clipEndMs,
      }));
      onClipEnd?.();
      return;
    }

    // 3. Identify active transcript sentence based on currentTime (keeping buffer clip highlighted)
    const activeIndex = findSegmentIndexForTimeMs(
      segments,
      currentTimeMs,
      segmentBoundaryIndexRef.current,
      segmentBoundaryEndMsRef.current
    );

    // Trigger onSegmentChange only when active index actually transitions
    if (activeIndex !== -1 && activeIndex !== lastActiveIndexRef.current) {
      lastActiveIndexRef.current = activeIndex;
      hasPausedForSegmentRef.current = null; // reset boundary pause guard for new segment
      onSegmentChange?.(activeIndex);
    }

    // 4. Optional Auto-Pause at sentence boundary (DISABLED by default)
    if (settings.autoPauseAtSentenceEnd && activeIndex !== -1) {
      const activeSeg = segments[activeIndex];
      if (
        activeSeg &&
        currentTimeMs >= activeSeg.endMs &&
        hasPausedForSegmentRef.current !== activeIndex
      ) {
        hasPausedForSegmentRef.current = activeIndex; // mark as paused so subsequent frames don't re-pause
        pauseMedia();
        setSyncState((prev) => ({
          ...prev,
          isPlaying: false,
          currentTimeMs,
          activeSegmentIndex: activeIndex,
        }));
        return;
      }
    }

    setSyncState((prev) => ({
      ...prev,
      currentTimeMs,
      activeSegmentIndex: activeIndex !== -1 ? activeIndex : prev.activeSegmentIndex,
    }));
  }, [
    segments,
    settings.autoPauseAtSentenceEnd,
    clipEndMs,
    onSegmentChange,
    onSegmentPlaybackComplete,
    onRangePlaybackComplete,
    onClipEnd,
    getMediaCurrentTimeMs,
    isMediaPaused,
    pauseMedia,
  ]);

  /**
   * seeked: Synchronizes active clip highlight when the user manually scrubs/seeks the video.
   */
  const handleSeeked = useCallback(() => {
    if (isSeekingRef.current) return;
    const currentTimeMs = getMediaCurrentTimeMs();
    if (currentTimeMs === null) return;

    // If a bounded segment was active and manual seek moved outside it, release the segment bound
    const boundIndex = segmentBoundaryIndexRef.current;
    if (boundIndex !== null && segments[boundIndex]) {
      const boundSeg = segments[boundIndex];
      const effectiveEndMs = segmentBoundaryEndMsRef.current ?? boundSeg.endMs;
      if (currentTimeMs < boundSeg.startMs - 50 || currentTimeMs >= effectiveEndMs) {
        segmentBoundaryIndexRef.current = null;
        segmentBoundaryEndMsRef.current = null;
      }
    }
    if (
      rangeBoundaryEndMsRef.current !== null &&
      currentTimeMs >= rangeBoundaryEndMsRef.current
    ) {
      rangeBoundaryEndMsRef.current = null;
    }
    pausedAtSegmentEndRef.current = null;

    const activeIndex = findSegmentIndexForTimeMs(
      segments,
      currentTimeMs,
      segmentBoundaryIndexRef.current,
      segmentBoundaryEndMsRef.current
    );

    if (activeIndex !== -1 && activeIndex !== lastActiveIndexRef.current) {
      lastActiveIndexRef.current = activeIndex;
      hasPausedForSegmentRef.current = null;
      onSegmentChange?.(activeIndex);
    }

    setSyncState((prev) => ({
      ...prev,
      currentTimeMs,
      activeSegmentIndex: activeIndex !== -1 ? activeIndex : prev.activeSegmentIndex,
    }));
  }, [segments, getMediaCurrentTimeMs, onSegmentChange]);

  /**
   * Explicit Playback Controls
   */
  const play = useCallback(() => {
    pausedAtSegmentEndRef.current = null;
    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.playVideo();
      } catch (err: unknown) {
        console.debug('YouTube playVideo() interrupted:', err);
      }
      setSyncState((prev) => ({ ...prev, isPlaying: true }));
      return;
    }

    const video = videoRef.current;
    if (!video) return;

    if (!video.paused) {
      setSyncState((prev) => ({ ...prev, isPlaying: true }));
      return; // already playing
    }

    try {
      const promise = video.play();
      setSyncState((prev) => ({ ...prev, isPlaying: true }));
      if (promise !== undefined) {
        promise.catch((err: unknown) => {
          console.debug('video.play() deferred or interrupted:', err);
          setSyncState((prev) => ({ ...prev, isPlaying: false }));
        });
      }
    } catch (err: unknown) {
      console.debug('Error invoking video.play():', err);
      setSyncState((prev) => ({ ...prev, isPlaying: false }));
    }
  }, []);

  const pause = useCallback(() => {
    pauseMedia();
    setSyncState((prev) => ({ ...prev, isPlaying: false }));
  }, [pauseMedia]);

  const togglePlayPause = useCallback(() => {
    if (!videoRef.current && !ytPlayerRef.current) return;

    if (isMediaPaused()) {
      play();
    } else {
      pause();
    }
  }, [isMediaPaused, play, pause]);

  /**
   * Explicit Seek Actions (Only invoked when user interacts)
   */
  const seekToMs = useCallback(
    (timeMs: number) => {
      if (!videoRef.current && !ytPlayerRef.current) return;

      clearPendingSeek();
      segmentBoundaryIndexRef.current = null;
      segmentBoundaryEndMsRef.current = null;
      rangeBoundaryEndMsRef.current = null;
      pausedAtSegmentEndRef.current = null;
      seekMediaSeconds(timeMs / 1000);
      setSyncState((prev) => ({
        ...prev,
        currentTimeMs: timeMs,
      }));
    },
    [clearPendingSeek, seekMediaSeconds]
  );

  const seekToSegment = useCallback(
    (index: number) => {
      const segment = segments[index];
      if ((!videoRef.current && !ytPlayerRef.current) || !segment) return;

      clearPendingSeek();
      segmentBoundaryIndexRef.current = null;
      segmentBoundaryEndMsRef.current = null;
      rangeBoundaryEndMsRef.current = null;
      pausedAtSegmentEndRef.current = null;
      const targetMs = segment.startMs;
      seekMediaSeconds(targetMs / 1000);
      lastActiveIndexRef.current = index;
      hasPausedForSegmentRef.current = null;

      setSyncState((prev) => ({
        ...prev,
        currentTimeMs: targetMs,
        activeSegmentIndex: index,
      }));
    },
    [segments, clearPendingSeek, seekMediaSeconds]
  );

  const seekAndPlayAtSeconds = useCallback(
    (targetSeconds: number, requestId: number) => {
      if (ytPlayerRef.current) {
        isSeekingRef.current = true;
        try {
          ytPlayerRef.current.seekTo(targetSeconds, true);
          ytPlayerRef.current.playVideo();
        } catch (err: unknown) {
          console.debug('YouTube playback failed:', err);
        }
        ytSeekGuardTimerRef.current = window.setTimeout(() => {
          if (pendingPlayRequestIdRef.current === requestId) {
            isSeekingRef.current = false;
          }
          ytSeekGuardTimerRef.current = null;
        }, 250);
        return;
      }

      const video = videoRef.current;
      if (!video) return;

      seekMediaAndPlay({
        media: video,
        targetSeconds,
        isRequestCurrent: () => pendingPlayRequestIdRef.current === requestId,
        onSeekStateChange: (isSeeking) => {
          isSeekingRef.current = isSeeking;
        },
        onCleanupChange: (cleanup) => {
          if (cleanup === null) {
            seekCleanupRef.current = null;
          } else {
            seekCleanupRef.current = cleanup;
          }
        },
        onError: (err) => {
          console.debug('Media seek/play failed:', err);
        },
      });
    },
    []
  );

  /**
   * Seeks cleanly to a segment's exact start timestamp, waits for `seeked` if needed,
   * starts playback, and stops automatically at its safe buffered end boundary.
   */
  const playSegment = useCallback(
    (index: number, overrideEndToleranceMs?: number) => {
      const segment = segments[index];
      if (!segment) return;

      clearPendingSeek();
      const requestId = ++pendingPlayRequestIdRef.current;

      const effectiveEndMs = computeEffectiveSegmentEndMs({
        segment,
        nextSegment: segments[index + 1],
        endToleranceMs: overrideEndToleranceMs ?? segmentEndToleranceMs,
        clipEndMs,
      });

      rangeBoundaryEndMsRef.current = null;
      segmentBoundaryIndexRef.current = index;
      segmentBoundaryEndMsRef.current = effectiveEndMs;
      pausedAtSegmentEndRef.current = null;
      lastActiveIndexRef.current = index;
      hasPausedForSegmentRef.current = null;

      console.info('[VocaLearn PlaybackBoundary] start', {
        segmentIndex: index,
        segmentId: segment.id,
        startMs: segment.startMs,
        originalEndMs: segment.endMs,
        effectiveEndMs,
        nextSegmentStartMs: segments[index + 1]?.startMs ?? null,
        detectionMethod: segment.boundaryDetectionMethod ?? 'fallback',
      });

      setSyncState((prev) => ({
        ...prev,
        currentTimeMs: segment.startMs,
        activeSegmentIndex: index,
      }));

      seekAndPlayAtSeconds(Math.max(0, segment.startMs / 1000), requestId);
    },
    [segments, clearPendingSeek, seekAndPlayAtSeconds, segmentEndToleranceMs, clipEndMs]
  );

  /**
   * Plays a continuous audio interval [startMs, endMs] across sentence boundaries
   * without stopping at intermediate segment ends (used by Continuous Listening and Custom modes).
   */
  const playRange = useCallback(
    (startMs: number, endMs: number) => {
      clearPendingSeek();
      const requestId = ++pendingPlayRequestIdRef.current;

      const safeStartMs = Math.max(0, startMs);
      const boundedEndMs =
        typeof clipEndMs === 'number' && clipEndMs > safeStartMs
          ? Math.min(Math.max(safeStartMs + 250, endMs), clipEndMs)
          : Math.max(safeStartMs + 250, endMs);

      segmentBoundaryIndexRef.current = null;
      segmentBoundaryEndMsRef.current = null;
      pausedAtSegmentEndRef.current = null;
      rangeBoundaryEndMsRef.current = boundedEndMs;

      const initialIdx = findSegmentIndexForTimeMs(segments, safeStartMs);
      if (initialIdx >= 0) {
        lastActiveIndexRef.current = initialIdx;
      }

      setSyncState((prev) => ({
        ...prev,
        currentTimeMs: safeStartMs,
        activeSegmentIndex: initialIdx >= 0 ? initialIdx : prev.activeSegmentIndex,
      }));

      seekAndPlayAtSeconds(safeStartMs / 1000, requestId);
    },
    [segments, clipEndMs, clearPendingSeek, seekAndPlayAtSeconds]
  );

  const clearPlaybackBoundaries = useCallback(() => {
    clearPendingSeek();
    segmentBoundaryIndexRef.current = null;
    segmentBoundaryEndMsRef.current = null;
    rangeBoundaryEndMsRef.current = null;
    pausedAtSegmentEndRef.current = null;
  }, [clearPendingSeek]);

  const replayCurrentSegment = useCallback(() => {
    if (!videoRef.current && !ytPlayerRef.current) return;

    const targetIndex = syncState.activeSegmentIndex;
    if (segments[targetIndex]) {
      playSegment(targetIndex);
      return;
    }

    const targetMs = clipStartMs || 0;
    clearPendingSeek();
    seekMediaSeconds(targetMs / 1000);
    hasPausedForSegmentRef.current = null;

    setSyncState((prev) => ({
      ...prev,
      currentTimeMs: targetMs,
    }));

    play();
  }, [segments, syncState.activeSegmentIndex, clipStartMs, clearPendingSeek, seekMediaSeconds, playSegment, play]);

  const replayClip = useCallback(() => {
    if (!videoRef.current && !ytPlayerRef.current) return;

    const targetMs = clipStartMs || 0;
    seekMediaSeconds(targetMs / 1000);
    hasPausedForSegmentRef.current = null;

    setSyncState((prev) => ({
      ...prev,
      currentTimeMs: targetMs,
      activeSegmentIndex: 0,
    }));

    play();
  }, [clipStartMs, seekMediaSeconds, play]);

  const setPlaybackSpeed = useCallback((speed: number) => {
    const video = videoRef.current;
    if (video) {
      video.playbackRate = speed;
    }
    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.setPlaybackRate(speed);
      } catch {
        // Ignore unready YouTube player
      }
    }
    setSyncState((prev) => ({ ...prev, playbackSpeed: speed }));
  }, []);

  return {
    videoRef,
    ytPlayerRef,
    syncState,
    play,
    pause,
    togglePlayPause,
    seekToMs,
    seekToSegment,
    playSegment,
    playRange,
    clearPlaybackBoundaries,
    replayCurrentSegment,
    replayClip,
    setPlaybackSpeed,
    handlePlay,
    handlePause,
    handlePlaying,
    handleWaiting,
    handleEnded,
    handleTimeUpdate,
    handleSeeked,
    handleLoadedMetadata,
  };
}
