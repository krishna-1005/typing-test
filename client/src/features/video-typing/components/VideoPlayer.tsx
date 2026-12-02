/**
 * VocaLearn — VideoPlayer Component
 * Clean HTML5 video player playing original video audio, synchronized closed-captions,
 * interactive seekbar, volume control, fullscreen support, and speed regulation.
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Volume1,
  AlertCircle,
  Loader2,
  Subtitles,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import type { VideoSyncState } from '../types';
import { AudioWaveform } from '../../../components/common/AudioWaveform';
import { resolveMediaUrl } from '../../../services/api';

export interface VideoPlayerProps {
  videoUrl: string;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  syncState: VideoSyncState;
  onPlay?: () => void;
  onPause?: () => void;
  onPlaying?: () => void;
  onWaiting?: () => void;
  onEnded?: () => void;
  onTogglePlayPause: () => void;
  onTimeUpdate: () => void;
  onSeeked?: () => void;
  onLoadedMetadata: () => void;
  onSetPlaybackSpeed: (speed: number) => void;
  currentSentenceText?: string;
  isTranscriptRevealed?: boolean;
  clipStartMs?: number;
  clipEndMs?: number;
}

function formatTime(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

const SPEED_OPTIONS: number[] = [0.75, 1.0, 1.25, 1.5];

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  videoUrl,
  videoRef,
  syncState,
  onPlay,
  onPause,
  onPlaying,
  onWaiting,
  onEnded,
  onTogglePlayPause,
  onTimeUpdate,
  onSeeked,
  onLoadedMetadata,
  onSetPlaybackSpeed,
  currentSentenceText,
  isTranscriptRevealed = false,
  clipStartMs,
  clipEndMs,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1.0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isBuffering, setIsBuffering] = useState(false);
  const [showCaptions, setShowCaptions] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Reset load error when url changes
  useEffect(() => {
    setLoadError(null);
  }, [videoUrl]);

  // Fullscreen change listener
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const toggleMute = () => {
    if (videoRef.current) {
      const nextMuted = !isMuted;
      videoRef.current.muted = nextMuted;
      setIsMuted(nextMuted);
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVol = parseFloat(e.target.value);
    setVolume(newVol);
    if (videoRef.current) {
      videoRef.current.volume = newVol;
      if (newVol > 0 && isMuted) {
        videoRef.current.muted = false;
        setIsMuted(false);
      }
    }
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch((err) => {
        console.warn('Fullscreen request failed:', err);
      });
    } else {
      document.exitFullscreen().catch((err) => {
        console.warn('Exit fullscreen failed:', err);
      });
    }
  };

  // Seekbar within clip range (or full video if unbounded)
  const rangeStart = typeof clipStartMs === 'number' ? clipStartMs : 0;
  const rangeEnd =
    typeof clipEndMs === 'number' && clipEndMs > rangeStart
      ? clipEndMs
      : syncState.durationMs || rangeStart + 60000;
  const clipDuration = Math.max(1000, rangeEnd - rangeStart);
  const currentElapsed = Math.max(0, Math.min(clipDuration, syncState.currentTimeMs - rangeStart));
  const progressPercent = Math.min(100, Math.max(0, (currentElapsed / clipDuration) * 100));

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, clickX / rect.width));

    const targetTimeMs = rangeStart + ratio * clipDuration;
    if (videoRef.current) {
      try {
        videoRef.current.currentTime = targetTimeMs / 1000;
      } catch (err: unknown) {
        console.debug('Manual seek failed:', err);
      }
    }
  };

  const resolvedVideoUrl = resolveMediaUrl(videoUrl);

  const handleVideoError = () => {
    console.warn(`Video playback error for URL: ${resolvedVideoUrl}`);
    if (videoUrl.startsWith('/api/transcribe/video/')) {
      setLoadError(
        'This uploaded video stream expired from temporary server storage or could not be loaded. Re-upload the clip to practice again.'
      );
      return;
    }
    setLoadError('Video failed to stream or format is unsupported.');
  };

  return (
    <div
      ref={containerRef}
      className="relative group w-full rounded-xl overflow-hidden bg-[#050507] aspect-video md:max-h-[40dvh] lg:max-h-[42dvh] xl:max-h-[45dvh] border border-zinc-200/80 dark:border-white/[0.08]"
    >
      <video
        ref={videoRef}
        src={resolvedVideoUrl}
        onPlay={onPlay}
        onPause={onPause}
        onPlaying={() => {
          setIsBuffering(false);
          onPlaying?.();
        }}
        onWaiting={() => {
          setIsBuffering(true);
          onWaiting?.();
        }}
        onEnded={onEnded}
        onTimeUpdate={onTimeUpdate}
        onSeeked={onSeeked}
        onLoadedMetadata={onLoadedMetadata}
        onError={handleVideoError}
        onClick={onTogglePlayPause}
        className="w-full h-full object-contain bg-black cursor-pointer"
        playsInline
      />

      {/* Synchronized Closed-Captions Overlay (Only shown when explicitly revealed or enabled) */}
      {(showCaptions || isTranscriptRevealed) && currentSentenceText && (
        <div className="absolute inset-x-4 bottom-16 z-20 pointer-events-none flex justify-center text-center animate-fadeSlideUp">
          <div className="bg-black/85 px-4 py-2 rounded-lg border border-amber-400/35 max-w-xl">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block mb-0.5">
              Transcript Hint Revealed
            </span>
            <p className="text-white text-sm sm:text-base font-medium leading-relaxed">
              {currentSentenceText}
            </p>
          </div>
        </div>
      )}

      {/* Buffering Indicator */}
      {(isBuffering || syncState.isBuffering) && !loadError && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/45 pointer-events-none">
          <Loader2 className="w-8 h-8 text-brand-400 animate-spin" />
        </div>
      )}

      {/* Error State Notice */}
      {loadError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/95 text-white p-4 text-center z-30">
          <AlertCircle className="w-8 h-8 text-rose-500 mb-2" />
          <p className="text-sm font-semibold max-w-md">{loadError}</p>
        </div>
      )}

      {/* Clean Center Play Trigger When Paused */}
      {!syncState.isPlaying && !isBuffering && !loadError && (
        <button
          onClick={onTogglePlayPause}
          type="button"
          aria-label="Play video"
          className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-black/75 hover:bg-brand-600 text-white flex items-center justify-center border border-white/20 hover:border-brand-400 hover:scale-105 active:scale-95 transition-all z-10"
        >
          <Play className="w-6 h-6 ml-0.5 fill-current" />
        </button>
      )}

      {/* Minimal Bottom Controls Overlay */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-4 pt-8 pb-3 flex flex-col gap-2 transition-opacity duration-150 opacity-95 group-hover:opacity-100 z-10">
        {/* Progress Scrubber */}
        <div
          role="slider"
          aria-label="Video playback progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progressPercent)}
          onClick={handleSeek}
          className="w-full h-1 bg-white/20 hover:h-1.5 rounded-full cursor-pointer transition-all relative overflow-hidden"
        >
          <div
            className="h-full bg-brand-500 rounded-full transition-all duration-100"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Minimal Control Strip */}
        <div className="flex items-center justify-between text-white text-xs">
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={onTogglePlayPause}
              type="button"
              className="p-1.5 rounded-md hover:bg-white/15 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              aria-label={syncState.isPlaying ? 'Pause playback' : 'Start playback'}
              title={syncState.isPlaying ? 'Pause (Space)' : 'Play (Space)'}
            >
              {syncState.isPlaying ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4" />
              )}
            </button>

            <div className="flex items-center gap-1.5">
              <button
                onClick={toggleMute}
                type="button"
                className="p-1.5 rounded-md hover:bg-white/15 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                title={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="w-4 h-4" />
                ) : volume < 0.5 ? (
                  <Volume1 className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>

              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                aria-label="Volume"
                className="w-14 sm:w-18 h-1 accent-brand-500 bg-white/25 rounded-lg cursor-pointer"
                title="Volume"
              />
            </div>

            <div className="hidden sm:flex items-center gap-2">
              <span className="font-mono tabular-nums text-zinc-300 text-xs">
                {formatTime(currentElapsed)} / {formatTime(clipDuration)}
              </span>
              {syncState.isPlaying && (
                <AudioWaveform active bars={5} className="h-3" barClassName="bg-brand-400" />
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowCaptions((prev) => !prev)}
              type="button"
              className={`p-1.5 rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                showCaptions
                  ? 'text-brand-400 bg-white/15'
                  : 'text-zinc-400 hover:text-white hover:bg-white/10'
              }`}
              aria-label={showCaptions ? 'Hide captions' : 'Show captions'}
              title={showCaptions ? 'Hide Subtitles' : 'Show Subtitles'}
            >
              <Subtitles className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-0.5 bg-black/55 px-1 py-0.5 rounded-md border border-white/10">
              {SPEED_OPTIONS.map((speed) => (
                <button
                  key={speed}
                  type="button"
                  onClick={() => onSetPlaybackSpeed(speed)}
                  className={`px-1.5 py-0.5 rounded font-mono text-[11px] font-semibold transition-colors ${
                    syncState.playbackSpeed === speed
                      ? 'bg-brand-600 text-white'
                      : 'text-zinc-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {speed}x
                </button>
              ))}
            </div>

            <button
              onClick={toggleFullscreen}
              type="button"
              className="p-1.5 rounded-md hover:bg-white/15 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
