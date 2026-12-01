/**
 * VocaLearn — ContinuousRangePanel Component
 * Range selection and playback controls for Continuous Listening Mode.
 */

import React from 'react';
import { Play, Pause, RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { TranscriptSegment } from '../types';
import { formatMsToTimestamp } from '../utils/subtitleParser';

export interface ContinuousRangePanelProps {
  segments: TranscriptSegment[];
  startIndex: number;
  endIndex: number;
  rangeStartMs: number;
  rangeEndMs: number;
  isPlaying: boolean;
  onChangeStartIndex: (index: number) => void;
  onChangeEndIndex: (index: number) => void;
  onSelectFullRange: () => void;
  onPlayOrReplayRange: () => void;
  onPausePlayback: () => void;
}

function formatShortClock(ms: number): string {
  const formatted = formatMsToTimestamp(Math.max(0, ms), '.');
  return ms >= 3600000 ? formatted.slice(0, 8) : formatted.slice(3, 8);
}

export const ContinuousRangePanel: React.FC<ContinuousRangePanelProps> = ({
  segments,
  startIndex,
  endIndex,
  rangeStartMs,
  rangeEndMs,
  isPlaying,
  onChangeStartIndex,
  onChangeEndIndex,
  onSelectFullRange,
  onPlayOrReplayRange,
  onPausePlayback,
}) => {
  const segmentCount = Math.max(1, endIndex - startIndex + 1);
  const durationSec = Math.max(1, Math.round((rangeEndMs - rangeStartMs) / 1000));

  return (
    <div className="bg-white dark:bg-[#121218] rounded-xl p-3 border border-zinc-200/85 dark:border-white/[0.08] space-y-2.5 animate-fadeSlideUp shrink-0">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-600 dark:text-zinc-300">
          <SlidersHorizontal className="w-3.5 h-3.5 text-brand-500" />
          <span>Continuous Range</span>
        </div>

        <button
          type="button"
          onClick={onSelectFullRange}
          className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-white/[0.05] hover:bg-brand-500/10 text-zinc-600 dark:text-zinc-300 hover:text-brand-600 dark:hover:text-brand-300 border border-zinc-200/70 dark:border-white/[0.07] transition-colors"
        >
          Full Lesson ({segments.length} clips)
        </button>
      </div>

      {/* Start / End Segment Selectors */}
      <div className="grid grid-cols-2 gap-2.5 text-xs">
        <label className="space-y-1">
          <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">
            From Clip
          </span>
          <select
            aria-label="Continuous start clip"
            value={startIndex}
            onChange={(e) => onChangeStartIndex(Number(e.target.value))}
            className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-[#0b0b10] text-zinc-900 dark:text-zinc-100 font-mono text-xs tabular-nums focus:ring-2 focus:ring-brand-500 focus:outline-none"
          >
            {segments.map((seg, idx) => (
              <option key={seg.id} value={idx} disabled={idx > endIndex}>
                #{idx + 1} ({formatShortClock(seg.startMs)})
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">
            To Clip
          </span>
          <select
            aria-label="Continuous end clip"
            value={endIndex}
            onChange={(e) => onChangeEndIndex(Number(e.target.value))}
            className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-[#0b0b10] text-zinc-900 dark:text-zinc-100 font-mono text-xs tabular-nums focus:ring-2 focus:ring-brand-500 focus:outline-none"
          >
            {segments.map((seg, idx) => (
              <option key={seg.id} value={idx} disabled={idx < startIndex}>
                #{idx + 1} ({formatShortClock(seg.playbackEndMs ?? seg.endMs)})
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Span summary & Play/Pause/Replay actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-200/70 dark:border-white/[0.06]">
        <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
          {formatShortClock(rangeStartMs)} – {formatShortClock(rangeEndMs)} ({segmentCount}{' '}
          {segmentCount === 1 ? 'phrase' : 'phrases'} · ~{durationSec}s)
        </span>

        <div className="flex items-center gap-2">
          {isPlaying ? (
            <button
              type="button"
              onClick={onPausePlayback}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-white text-xs font-semibold transition-colors"
            >
              <Pause className="w-3.5 h-3.5" />
              <span>Pause</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onPlayOrReplayRange}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold transition-colors"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Play Range</span>
            </button>
          )}

          <button
            type="button"
            onClick={onPlayOrReplayRange}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] hover:bg-zinc-100 dark:hover:bg-white/[0.08] text-zinc-700 dark:text-zinc-200 text-xs font-semibold transition-colors"
            title="Replay selected continuous range from start"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Replay</span>
          </button>
        </div>
      </div>
    </div>
  );
};
