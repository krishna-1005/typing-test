/**
 * VocaLearn — Pro Media Audio Clip Timeline (TranscriptDisplay)
 * Conceals target sentences by default during listening practice.
 * Clear segment boundaries, clickable timestamps, completed indicators,
 * inline previous/next step navigation, and smooth active-clip transitions.
 */

import React from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type { TranscriptSegment } from '../types';
import { formatMsToTimestamp } from '../utils/subtitleParser';

export interface TranscriptDisplayProps {
  segments: TranscriptSegment[];
  activeSegmentIndex: number;
  completedSegmentIndices: Set<number>;
  onSegmentClick: (index: number) => void;
  isRevealed: boolean;
  onToggleReveal: () => void;
  highlightedRange?: { startIndex: number; endIndex: number };
  onPreviousClip?: () => void;
  onNextClip?: () => void;
  canGoPrevious?: boolean;
  canGoNext?: boolean;
}

export const TranscriptDisplay: React.FC<TranscriptDisplayProps> = ({
  segments,
  activeSegmentIndex,
  completedSegmentIndices,
  onSegmentClick,
  isRevealed,
  onToggleReveal,
  highlightedRange,
  onPreviousClip,
  onNextClip,
  canGoPrevious = false,
  canGoNext = false,
}) => {
  return (
    <div className="bg-white dark:bg-[#121218] rounded-xl border border-zinc-200/85 dark:border-white/[0.08] flex flex-col flex-1 min-h-[220px] max-h-80 md:min-h-0 md:max-h-none md:h-full overflow-hidden">
      {/* Timeline Header */}
      <div className="px-4 py-3 border-b border-zinc-200/70 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-2 bg-zinc-50/70 dark:bg-white/[0.015]">
        <div className="flex items-center gap-2 min-w-0">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.11em] text-zinc-700 dark:text-zinc-200">
            Audio Clip Timeline
          </h3>
          <span className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded bg-zinc-200/70 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300">
            {completedSegmentIndices.size}/{segments.length} Completed
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Previous / Next Phrase Steppers when provided */}
          {(onPreviousClip || onNextClip) && (
            <div className="inline-flex items-center rounded-lg border border-zinc-200/80 dark:border-white/[0.08] overflow-hidden bg-white dark:bg-white/[0.03]">
              <button
                type="button"
                onClick={onPreviousClip}
                disabled={!canGoPrevious}
                className="p-1.5 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.06] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                aria-label="Previous sentence clip"
                title="Previous sentence (Ctrl+Left)"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="w-px h-4 bg-zinc-200/80 dark:bg-white/[0.08]" />
              <button
                type="button"
                onClick={onNextClip}
                disabled={!canGoNext}
                className="p-1.5 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.06] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                aria-label="Next sentence clip"
                title="Next sentence (Ctrl+Right)"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleReveal}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors border ${
              isRevealed
                ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30'
                : 'bg-white dark:bg-white/[0.04] hover:bg-zinc-100 dark:hover:bg-white/[0.08] text-zinc-600 dark:text-zinc-300 border-zinc-200/80 dark:border-white/[0.08]'
            }`}
            title={isRevealed ? 'Hide transcript answers' : 'Reveal transcript answers'}
          >
            {isRevealed ? (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                <span>Hide Text</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5" />
                <span>Reveal Transcript</span>
              </>
            )}
          </button>
        </div>
      </div>

      {isRevealed && (
        <div className="mx-3 mt-2.5 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-800 dark:text-amber-200 font-medium">
          Answer hint active: Transcript text is currently visible.
        </div>
      )}

      {/* Timeline Track List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
        {segments.map((segment, index) => {
          const isActive = index === activeSegmentIndex;
          const isCompleted = completedSegmentIndices.has(index);
          const isInHighlightedRange =
            highlightedRange !== undefined &&
            index >= highlightedRange.startIndex &&
            index <= highlightedRange.endIndex;

          const shouldShowText = isRevealed || isCompleted;

          const startStr =
            segment.startMs >= 3600000
              ? formatMsToTimestamp(segment.startMs, '.').slice(0, 8)
              : formatMsToTimestamp(segment.startMs, '.').slice(3, 8);
          const endStr =
            segment.endMs >= 3600000
              ? formatMsToTimestamp(segment.endMs, '.').slice(0, 8)
              : formatMsToTimestamp(segment.endMs, '.').slice(3, 8);

          return (
            <div
              key={segment.id}
              role="button"
              tabIndex={0}
              aria-current={isActive ? 'true' : undefined}
              onClick={() => onSegmentClick(index)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSegmentClick(index);
                }
              }}
              className={`relative p-3 rounded-lg cursor-pointer transition-all duration-150 border text-sm flex items-start gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60 ${
                isActive
                  ? 'bg-brand-50/90 dark:bg-brand-950/40 border-brand-500/50 dark:border-brand-500/45'
                  : isInHighlightedRange
                    ? 'bg-brand-50/40 dark:bg-brand-950/20 border-brand-300/60 dark:border-brand-700/50 text-zinc-700 dark:text-zinc-300'
                    : isCompleted
                      ? 'bg-emerald-500/[0.03] border-emerald-500/20 hover:border-zinc-300 dark:hover:border-white/[0.14] text-zinc-600 dark:text-zinc-400'
                      : 'bg-zinc-50/70 dark:bg-white/[0.02] border-zinc-200/50 dark:border-white/[0.04] hover:border-zinc-300 dark:hover:border-white/[0.12] hover:bg-zinc-100/70 dark:hover:bg-white/[0.04] text-zinc-700 dark:text-zinc-300'
              }`}
            >
              {/* Active Boundary Left Indicator */}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-brand-600 dark:bg-brand-400 transition-all"
                />
              )}

              {/* Segment Marker */}
              <div className="flex-shrink-0 mt-0.5">
                {isCompleted ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                ) : isActive ? (
                  <span className="w-4 h-4 rounded-full bg-brand-600/15 dark:bg-brand-500/25 flex items-center justify-center">
                    <span className="w-2 h-2 rounded-full bg-brand-600 dark:bg-brand-400 animate-pulse" />
                  </span>
                ) : (
                  <span className="w-4 h-4 rounded flex items-center justify-center text-[10px] font-mono font-semibold bg-zinc-200/80 dark:bg-white/[0.07] text-zinc-600 dark:text-zinc-400">
                    {index + 1}
                  </span>
                )}
              </div>

              {/* Segment Boundary Info & Concealed Transcript */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-400 mb-1">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className={
                        isActive
                          ? 'text-brand-700 dark:text-brand-300 font-semibold'
                          : 'font-medium text-zinc-500 dark:text-zinc-400'
                      }
                    >
                      Clip #{index + 1}
                    </span>
                    {segment.needsReview && (
                      <span
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-sans font-semibold bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/25"
                        title={`Uncertain acoustic alignment (${Math.round((segment.confidence ?? 0.5) * 100)}% confidence) — review timing if needed`}
                      >
                        <AlertTriangle className="w-2.5 h-2.5" />
                        <span>Check Timing</span>
                      </span>
                    )}
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSegmentClick(index);
                    }}
                    title={`Play Clip #${index + 1} (${startStr} – ${endStr})`}
                    aria-label={`Play Clip #${index + 1} from ${startStr} to ${endStr}`}
                    className={`inline-flex items-center px-2 py-0.5 rounded font-mono text-[11px] tabular-nums cursor-pointer transition-colors border ${
                      isActive
                        ? 'bg-brand-600/15 text-brand-700 dark:text-brand-300 border-brand-500/45 font-semibold'
                        : 'bg-white dark:bg-white/[0.05] text-zinc-600 dark:text-zinc-300 border-zinc-200/80 dark:border-white/[0.08] hover:border-brand-500/40 hover:text-brand-600 dark:hover:text-brand-300'
                    }`}
                  >
                    {startStr} – {endStr}
                  </button>
                </div>

                {shouldShowText ? (
                  <p
                    className={`leading-relaxed text-xs sm:text-sm ${
                      isActive
                        ? 'font-medium text-brand-950 dark:text-brand-100'
                        : isCompleted
                          ? 'text-zinc-600 dark:text-zinc-400'
                          : ''
                    }`}
                  >
                    {segment.text}
                  </p>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs text-zinc-400 dark:text-zinc-500 py-0.5 select-none">
                    <Lock className="w-3 h-3 text-zinc-400 shrink-0" />
                    <span>Spoken sentence hidden (Listen to audio)</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
