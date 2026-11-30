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
      videoRef.current.currentTime = targetTimeMs / 1000;
    }
  };

  const handleVideoError = () => {
    console.warn(`Video playback error for URL: ${videoUrl}`);
    setLoadError('Video failed to stream or format is unsupported.');
  };

  return (
    <div
      ref={containerRef}
      className="relative group rounded-2xl overflow-hidden bg-slate-950 aspect-video shadow-lg border border-slate-200 dark:border-slate-800"
    >
      <video
        ref={videoRef}
        src={videoUrl}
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
        onLoadedMetadata={onLoadedMetadata}
        onError={handleVideoError}
        onClick={onTogglePlayPause}
        className="w-full h-full object-cover cursor-pointer"
        playsInline
      />

      {/* Synchronized Closed-Captions Overlay (Only shown when explicitly revealed or enabled) */}
      {(showCaptions || isTranscriptRevealed) && currentSentenceText && (
        <div className="absolute inset-x-4 bottom-16 z-20 pointer-events-none flex justify-center text-center animate-fadeIn">
          <div className="bg-black/85 backdrop-blur-md px-4 py-2 rounded-xl border border-amber-400/40 shadow-xl max-w-xl">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block mb-0.5">
              Transcript Hint Revealed
            </span>
            <p className="text-white text-sm sm:text-base md:text-lg font-medium leading-relaxed tracking-wide">
              {currentSentenceText}
            </p>
          </div>
        </div>
      )}

      {/* Buffering Indicator */}
      {(isBuffering || syncState.isBuffering) && !loadError && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 pointer-events-none">
          <Loader2 className="w-10 h-10 text-white animate-spin" />
        </div>
      )}

      {/* Error State Notice */}
      {loadError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/90 text-white p-4 text-center z-30">
          <AlertCircle className="w-8 h-8 text-rose-500 mb-2" />
          <p className="text-sm font-semibold max-w-md">{loadError}</p>
        </div>
      )}

      {/* Floating Center Play Button When Paused */}
      {!syncState.isPlaying && !isBuffering && !loadError && (
        <button
          onClick={onTogglePlayPause}
          type="button"
          aria-label="Play video"
          className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-brand-600/90 text-white flex items-center justify-center shadow-xl hover:scale-105 active:scale-95 transition-transform backdrop-blur-sm z-10"
        >
          <Play className="w-8 h-8 ml-1" />
        </button>
      )}

      {/* Bottom Controls Overlay */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent p-4 flex flex-col gap-2 transition-opacity duration-200 opacity-95 group-hover:opacity-100 z-10">
        {/* Progress Bar */}
        <div
          onClick={handleSeek}
          className="w-full h-2 bg-white/20 hover:h-2.5 rounded-full cursor-pointer transition-all relative overflow-hidden"
        >
          <div
            className="h-full bg-brand-500 rounded-full transition-all duration-100"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Control Bar */}
        <div className="flex items-center justify-between text-white text-xs sm:text-sm">
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Play/Pause Button */}
            <button
              onClick={onTogglePlayPause}
              type="button"
              className="p-1.5 rounded-lg hover:bg-white/20 transition-colors focus:outline-none"
              title={syncState.isPlaying ? 'Pause (Space)' : 'Play (Space)'}
            >
              {syncState.isPlaying ? (
                <Pause className="w-4 h-4 sm:w-5 sm:h-5" />
              ) : (
                <Play className="w-4 h-4 sm:w-5 sm:h-5" />
              )}
            </button>

            {/* Volume & Mute Controls */}
            <div className="flex items-center gap-1.5 group/vol">
              <button
                onClick={toggleMute}
                type="button"
                className="p-1.5 rounded-lg hover:bg-white/20 transition-colors focus:outline-none"
                title={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="w-4 h-4 sm:w-5 sm:h-5" />
                ) : volume < 0.5 ? (
                  <Volume1 className="w-4 h-4 sm:w-5 sm:h-5" />
                ) : (
                  <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />
                )}
              </button>

              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                className="w-14 sm:w-18 h-1.5 accent-brand-500 bg-white/30 rounded-lg cursor-pointer"
                title="Volume"
              />
            </div>

            {/* Clip Time Display */}
            <span className="font-mono text-slate-300 text-xs hidden sm:inline">
              {formatTime(currentElapsed)} / {formatTime(clipDuration)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Captions Toggle */}
            <button
              onClick={() => setShowCaptions((prev) => !prev)}
              type="button"
              className={`p-1.5 rounded-lg transition-colors focus:outline-none ${
                showCaptions
                  ? 'text-brand-400 bg-white/20'
                  : 'text-slate-400 hover:text-white hover:bg-white/10'
              }`}
              title={showCaptions ? 'Hide Subtitles' : 'Show Subtitles'}
            >
              <Subtitles className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            {/* Speed Selector */}
            <div className="flex items-center gap-1 bg-black/40 px-2 py-1 rounded-lg backdrop-blur-sm border border-white/10">
              {SPEED_OPTIONS.map((speed) => (
                <button
                  key={speed}
                  type="button"
                  onClick={() => onSetPlaybackSpeed(speed)}
                  className={`px-1.5 py-0.5 rounded text-xs font-semibold transition-colors ${
                    syncState.playbackSpeed === speed
                      ? 'bg-brand-600 text-white'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {speed}x
                </button>
              ))}
            </div>

            {/* Fullscreen Toggle */}
            <button
              onClick={toggleFullscreen}
              type="button"
              className="p-1.5 rounded-lg hover:bg-white/20 transition-colors focus:outline-none"
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4 sm:w-5 sm:h-5" />
              ) : (
                <Maximize2 className="w-4 h-4 sm:w-5 sm:h-5" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
