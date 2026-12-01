/**
 * VocaLearn — Official YouTube IFrame Player Component
 * Embeds authorized YouTube videos via https://www.youtube.com/iframe_api,
 * synchronizes playback state and timestamps with useVideoSync, and enforces
 * listening-first practice (transcript hidden unless explicitly revealed).
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  AlertCircle,
  Loader2,
  ExternalLink,
  Tv,
} from 'lucide-react';
import type { VideoSyncState } from '../types';
import {
  getYouTubeErrorMessage,
  loadYouTubeIframeApi,
  type YTPlayerInstance,
} from '../utils/youtube';

export interface YouTubePlayerProps {
  youtubeVideoId: string;
  ytPlayerRef: React.MutableRefObject<YTPlayerInstance | null>;
  syncState: VideoSyncState;
  onPlay: () => void;
  onPause: () => void;
  onPlaying: () => void;
  onWaiting: () => void;
  onEnded: () => void;
  onTogglePlayPause: () => void;
  onTimeUpdate: () => void;
  onLoadedMetadata: () => void;
  onSetPlaybackSpeed: (speed: number) => void;
  currentSentenceText?: string;
  isTranscriptRevealed?: boolean;
  clipStartMs?: number;
  clipEndMs?: number;
}

const SPEED_OPTIONS: number[] = [0.75, 1.0, 1.25, 1.5];

function formatTime(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

export const YouTubePlayer: React.FC<YouTubePlayerProps> = ({
  youtubeVideoId,
  ytPlayerRef,
  syncState,
  onPlay,
  onPause,
  onPlaying,
  onWaiting,
  onEnded,
  onTogglePlayPause,
  onTimeUpdate,
  onLoadedMetadata,
  onSetPlaybackSpeed,
  currentSentenceText,
  isTranscriptRevealed = false,
  clipStartMs,
  clipEndMs,
}) => {
  const mountNodeRef = useRef<HTMLDivElement | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const [isLoadingPlayer, setIsLoadingPlayer] = useState(true);
  const [playerError, setPlayerError] = useState<string | null>(null);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    let isCancelled = false;
    let createdPlayer: YTPlayerInstance | null = null;

    setIsLoadingPlayer(true);
    setPlayerError(null);
    stopPolling();

    loadYouTubeIframeApi()
      .then((YT) => {
        if (isCancelled || !mountNodeRef.current) return;

        // Clear any stale child element before mounting fresh YT.Player container
        mountNodeRef.current.innerHTML = '';
        const targetEl = document.createElement('div');
        mountNodeRef.current.appendChild(targetEl);

        const startSec =
          typeof clipStartMs === 'number' && clipStartMs > 0
            ? Math.floor(clipStartMs / 1000)
            : undefined;
        const endSec =
          typeof clipEndMs === 'number' && clipEndMs > 0
            ? Math.ceil(clipEndMs / 1000)
            : undefined;

        createdPlayer = new YT.Player(targetEl, {
          videoId: youtubeVideoId,
          width: '100%',
          height: '100%',
          playerVars: {
            controls: 1,
            rel: 0,
            modestbranding: 1,
            cc_load_policy: 0,
            iv_load_policy: 3,
            playsinline: 1,
            enablejsapi: 1,
            origin: window.location.origin,
            start: startSec,
            end: endSec,
          },
          events: {
            onReady: (event) => {
              if (isCancelled) return;
              ytPlayerRef.current = event.target;
              setIsLoadingPlayer(false);
              if (syncState.playbackSpeed !== 1.0) {
                try {
                  event.target.setPlaybackRate(syncState.playbackSpeed);
                } catch {
                  // Ignore unsupported rate before first playback
                }
              }
              onLoadedMetadata();
            },
            onStateChange: (event) => {
              if (isCancelled) return;
              const state = event.data;
              if (state === YT.PlayerState.PLAYING) {
                onPlaying();
                stopPolling();
                pollTimerRef.current = window.setInterval(() => {
                  onTimeUpdate();
                }, 150);
              } else if (state === YT.PlayerState.PAUSED) {
                stopPolling();
                onPause();
              } else if (state === YT.PlayerState.BUFFERING) {
                onWaiting();
              } else if (state === YT.PlayerState.ENDED) {
                stopPolling();
                onEnded();
              } else if (state === YT.PlayerState.CUED) {
                onLoadedMetadata();
              }
            },
            onError: (event) => {
              if (isCancelled) return;
              stopPolling();
              setIsLoadingPlayer(false);
              setPlayerError(getYouTubeErrorMessage(event.data));
            },
          },
        });
      })
      .catch((err: unknown) => {
        if (isCancelled) return;
        setIsLoadingPlayer(false);
        setPlayerError(
          err instanceof Error
            ? err.message
            : 'Unable to initialize embedded YouTube player.'
        );
      });

    return () => {
      isCancelled = true;
      stopPolling();
      ytPlayerRef.current = null;
      if (createdPlayer) {
        try {
          createdPlayer.destroy();
        } catch {
          // Ignore teardown errors
        }
      }
    };
  }, [youtubeVideoId, clipStartMs, clipEndMs]);

  const rangeStart = typeof clipStartMs === 'number' ? clipStartMs : 0;
  const rangeEnd =
    typeof clipEndMs === 'number' && clipEndMs > rangeStart
      ? clipEndMs
      : syncState.durationMs || rangeStart + 60000;
  const clipDuration = Math.max(1000, rangeEnd - rangeStart);
  const currentElapsed = Math.max(
    0,
    Math.min(clipDuration, syncState.currentTimeMs - rangeStart)
  );
  const progressPercent = Math.min(100, Math.max(0, (currentElapsed / clipDuration) * 100));

  return (
    <div className="space-y-1.5">
      <div className="relative w-full rounded-xl overflow-hidden bg-[#050507] aspect-video md:max-h-[38dvh] lg:max-h-[40dvh] border border-zinc-200/80 dark:border-white/[0.08]">
        <div ref={mountNodeRef} className="w-full h-full" />

        {/* Listening-First Hint Overlay (strictly hidden unless explicitly revealed) */}
        {isTranscriptRevealed && currentSentenceText && !playerError && (
          <div className="absolute inset-x-4 bottom-12 z-20 pointer-events-none flex justify-center text-center animate-fadeSlideUp">
            <div className="bg-black/85 backdrop-blur-md px-4 py-2 rounded-xl border border-amber-400/40 shadow-xl max-w-xl">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block mb-0.5">
                Transcript Hint Revealed
              </span>
              <p className="text-white text-sm sm:text-base font-medium leading-relaxed">
                {currentSentenceText}
              </p>
            </div>
          </div>
        )}

        {isLoadingPlayer && !playerError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#060609]/90 text-white gap-2 z-10 pointer-events-none">
            <Loader2 className="w-8 h-8 animate-spin text-brand-400" />
            <span className="text-xs font-medium text-zinc-300">
              Loading official YouTube player...
            </span>
          </div>
        )}

        {playerError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/95 text-white p-6 text-center gap-3 z-30">
            <AlertCircle className="w-8 h-8 text-rose-500" />
            <p className="text-sm font-semibold max-w-md">{playerError}</p>
            <a
              href={`https://www.youtube.com/watch?v=${youtubeVideoId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              <span>Open on YouTube</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}
      </div>

      {/* Synchronized VocaLearn Controls Strip */}
      <div className="bg-zinc-950 dark:bg-surface-cardDark text-white rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 border border-zinc-800 dark:border-white/[0.08]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={syncState.isPlaying ? onPause : onPlay}
            className="p-1.5 rounded-lg hover:bg-white/15 transition-colors"
            title={syncState.isPlaying ? 'Pause' : 'Play'}
          >
            {syncState.isPlaying ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onTogglePlayPause}
            className="text-xs font-medium text-zinc-300 hover:text-white"
          >
            {syncState.isPlaying ? 'Playing' : 'Paused'}
          </button>

          <span className="font-mono tabular-nums text-xs text-zinc-400">
            {formatTime(currentElapsed)} / {formatTime(clipDuration)}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-1 text-[11px] text-zinc-400">
            <Tv className="w-3.5 h-3.5 text-rose-500" />
            <span>Official Embed</span>
          </div>

          <div className="flex items-center gap-1 bg-black/40 px-2 py-1 rounded-lg border border-white/10">
            {SPEED_OPTIONS.map((speed) => (
              <button
                key={speed}
                type="button"
                onClick={() => onSetPlaybackSpeed(speed)}
                className={`px-1.5 py-0.5 rounded font-mono text-xs font-semibold transition-colors ${
                  syncState.playbackSpeed === speed
                    ? 'bg-brand-600 text-white'
                    : 'text-zinc-300 hover:text-white hover:bg-white/10'
                }`}
              >
                {speed}x
              </button>
            ))}
          </div>
        </div>

        {/* Synchronized Progress Bar */}
        <div className="w-full h-1.5 bg-white/15 rounded-full overflow-hidden">
          <div
            className="h-full bg-brand-500 rounded-full transition-all duration-150"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>
    </div>
  );
};
