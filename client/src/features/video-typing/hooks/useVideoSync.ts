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

const DEFAULT_SYNC_STATE: VideoSyncState = {
  isPlaying: false,
  currentTimeMs: 0,
  activeSegmentIndex: 0,
  playbackSpeed: 1.0,
  isBuffering: false,
  durationMs: 0,
};

export interface UseVideoSyncOptions {
  segments: TranscriptSegment[];
  settings: VideoSyncSettings;
  clipStartMs?: number;
  clipEndMs?: number;
  onSegmentChange?: (index: number) => void;
  onClipEnd?: () => void;
}

export function useVideoSync(options: UseVideoSyncOptions) {
  const { segments, settings, clipStartMs, clipEndMs, onSegmentChange, onClipEnd } = options;

  const [syncState, setSyncState] = useState<VideoSyncState>(DEFAULT_SYNC_STATE);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // References for synchronization state without creating re-render loops
  const lastActiveIndexRef = useRef<number>(-1);
  const hasPausedForSegmentRef = useRef<number | null>(null);
  const isSeekingRef = useRef<boolean>(false);

  // Sync speed setting to video playbackRate
  useEffect(() => {
    const video = videoRef.current;
    if (video) {
      video.playbackRate = settings.playbackSpeed;
    }
    setSyncState((prev) => ({ ...prev, playbackSpeed: settings.playbackSpeed }));
  }, [settings.playbackSpeed]);

  /**
   * Native Video Event Handlers
   */
  const handlePlay = useCallback(() => {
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
    const video = videoRef.current;
    if (!video) return;

    const durationMs = Math.round(video.duration * 1000);
    setSyncState((prev) => ({
      ...prev,
      durationMs: durationMs || prev.durationMs,
    }));
  }, []);

  /**
   * timeupdate: Updates currentTime and active segment highlighting.
   * NEVER pauses the video unless optional autoPause is enabled AND boundary was freshly crossed.
   */
  const handleTimeUpdate = useCallback(() => {
    const video = videoRef.current;
    if (!video || isSeekingRef.current) return;

    const currentTimeMs = Math.round(video.currentTime * 1000);

    // 1. Check clip end boundary (if lesson is a bounded clip)
    if (typeof clipEndMs === 'number' && clipEndMs > 0 && currentTimeMs >= clipEndMs) {
      if (!video.paused) {
        video.pause();
      }
      setSyncState((prev) => ({
        ...prev,
        isPlaying: false,
        currentTimeMs: clipEndMs,
      }));
      onClipEnd?.();
      return;
    }

    // 2. Identify active transcript sentence based on currentTime
    let activeIndex = -1;

    // Check if within segment bounds [startMs, endMs]
    for (let i = 0; i < segments.length; i++) {
      if (currentTimeMs >= segments[i].startMs && currentTimeMs <= segments[i].endMs) {
        activeIndex = i;
        break;
      }
    }

    // If in a silence gap between sentences, select the latest segment that started before now
    if (activeIndex === -1) {
      for (let i = segments.length - 1; i >= 0; i--) {
        if (currentTimeMs >= segments[i].startMs) {
          activeIndex = i;
          break;
        }
      }
    }

    if (activeIndex === -1 && segments.length > 0) {
      activeIndex = 0;
    }

    // Trigger onSegmentChange only when active index actually transitions
    if (activeIndex !== -1 && activeIndex !== lastActiveIndexRef.current) {
      lastActiveIndexRef.current = activeIndex;
      hasPausedForSegmentRef.current = null; // reset boundary pause guard for new segment
      onSegmentChange?.(activeIndex);
    }

    // 3. Optional Auto-Pause at sentence boundary (DISABLED by default)
    if (settings.autoPauseAtSentenceEnd && activeIndex !== -1) {
      const activeSeg = segments[activeIndex];
      if (
        activeSeg &&
        currentTimeMs >= activeSeg.endMs &&
        hasPausedForSegmentRef.current !== activeIndex
      ) {
        hasPausedForSegmentRef.current = activeIndex; // mark as paused so subsequent frames don't re-pause
        video.pause();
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
  }, [segments, settings.autoPauseAtSentenceEnd, clipEndMs, onSegmentChange, onClipEnd]);

  /**
   * Explicit Playback Controls
   */
  const play = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    if (!video.paused) {
      return; // already playing
    }

    try {
      const promise = video.play();
      if (promise !== undefined) {
        promise.catch((err: unknown) => {
          console.debug('video.play() deferred or interrupted:', err);
        });
      }
    } catch (err: unknown) {
      console.debug('Error invoking video.play():', err);
    }
  }, []);

  const pause = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.paused) return;

    video.pause();
  }, []);

  const togglePlayPause = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      play();
    } else {
      pause();
    }
  }, [play, pause]);

  /**
   * Explicit Seek Actions (Only invoked when user interacts)
   */
  const seekToMs = useCallback((timeMs: number) => {
    const video = videoRef.current;
    if (!video) return;

    const safeSeconds = Math.max(0, timeMs / 1000);
    video.currentTime = safeSeconds;
    setSyncState((prev) => ({
      ...prev,
      currentTimeMs: timeMs,
    }));
  }, []);

  const seekToSegment = useCallback(
    (index: number) => {
      const video = videoRef.current;
      const segment = segments[index];
      if (!video || !segment) return;

      const targetMs = segment.startMs;
      video.currentTime = targetMs / 1000;
      lastActiveIndexRef.current = index;
      hasPausedForSegmentRef.current = null;

      setSyncState((prev) => ({
        ...prev,
        currentTimeMs: targetMs,
        activeSegmentIndex: index,
      }));
    },
    [segments]
  );

  const replayCurrentSegment = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    const targetIndex = syncState.activeSegmentIndex;
    const segment = segments[targetIndex];

    const targetMs = segment ? segment.startMs : clipStartMs || 0;
    video.currentTime = targetMs / 1000;
    hasPausedForSegmentRef.current = null;

    setSyncState((prev) => ({
      ...prev,
      currentTimeMs: targetMs,
    }));

    play();
  }, [segments, syncState.activeSegmentIndex, clipStartMs, play]);

  const replayClip = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    const targetMs = clipStartMs || 0;
    video.currentTime = targetMs / 1000;
    hasPausedForSegmentRef.current = null;

    setSyncState((prev) => ({
      ...prev,
      currentTimeMs: targetMs,
      activeSegmentIndex: 0,
    }));

    play();
  }, [clipStartMs, play]);

  const setPlaybackSpeed = useCallback((speed: number) => {
    const video = videoRef.current;
    if (video) {
      video.playbackRate = speed;
    }
    setSyncState((prev) => ({ ...prev, playbackSpeed: speed }));
  }, []);

  return {
    videoRef,
    syncState,
    play,
    pause,
    togglePlayPause,
    seekToMs,
    seekToSegment,
    replayCurrentSegment,
    replayClip,
    setPlaybackSpeed,
    handlePlay,
    handlePause,
    handlePlaying,
    handleWaiting,
    handleEnded,
    handleTimeUpdate,
    handleLoadedMetadata,
  };
}
