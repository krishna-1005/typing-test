/**
 * VocaLearn — Listening-First TranscriptDisplay Component
 * Conceals target sentences by default during listening practice.
 * Only completed clips or explicitly revealed sentences are shown.
 */

import React from 'react';
import { CheckCircle2, PlayCircle, Eye, EyeOff, Lock } from 'lucide-react';
import type { TranscriptSegment } from '../types';
import { formatMsToTimestamp } from '../utils/subtitleParser';

export interface TranscriptDisplayProps {
  segments: TranscriptSegment[];
  activeSegmentIndex: number;
  completedSegmentIndices: Set<number>;
  onSegmentClick: (index: number) => void;
  isRevealed: boolean;
  onToggleReveal: () => void;
}

export const TranscriptDisplay: React.FC<TranscriptDisplayProps> = ({
  segments,
  activeSegmentIndex,
  completedSegmentIndices,
  onSegmentClick,
  isRevealed,
  onToggleReveal,
}) => {
  return (
    <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col h-full max-h-72">
      {/* Header with Reveal / Hide Toggle */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
            <span>Audio Clip Timeline</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 font-normal">
              {completedSegmentIndices.size}/{segments.length} Completed
            </span>
          </h3>
        </div>

        <button
          type="button"
          onClick={onToggleReveal}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
            isRevealed
              ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
              : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300'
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

      {isRevealed && (
        <div className="mb-2 p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-300 font-semibold flex items-center gap-1.5">
          <span>Answer hint active: Transcript text is currently visible.</span>
        </div>
      )}

      {/* Segments List */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
        {segments.map((segment, index) => {
          const isActive = index === activeSegmentIndex;
          const isCompleted = completedSegmentIndices.has(index);

          // Sentence text is visible ONLY if explicitly revealed OR if the user already completed that clip
          const shouldShowText = isRevealed || isCompleted;

          const startStr = formatMsToTimestamp(segment.startMs, '.').slice(3, 8);
          const endStr = formatMsToTimestamp(segment.endMs, '.').slice(3, 8);

          return (
            <div
              key={segment.id}
              onClick={() => onSegmentClick(index)}
              className={`p-3 rounded-xl cursor-pointer transition-all border text-sm flex items-start gap-3 ${
                isActive
                  ? 'bg-brand-50/80 dark:bg-brand-950/40 border-brand-300 dark:border-brand-700 shadow-sm'
                  : isCompleted
                  ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40 text-slate-600 dark:text-slate-400'
                  : 'bg-slate-50/60 dark:bg-slate-800/40 border-transparent hover:border-slate-200 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              <div className="flex-shrink-0 mt-0.5">
                {isCompleted ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                ) : isActive ? (
                  <PlayCircle className="w-4 h-4 text-brand-600 dark:text-brand-400 animate-pulse" />
                ) : (
                  <span className="w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400">
                    {index + 1}
                  </span>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-0.5">
                  <span>Clip #{index + 1}</span>
                  <span>
                    {startStr} – {endStr}
                  </span>
                </div>

                {shouldShowText ? (
                  <p
                    className={`leading-relaxed text-xs sm:text-sm ${
                      isActive
                        ? 'font-medium text-brand-950 dark:text-brand-100'
                        : isCompleted
                        ? 'text-slate-600 dark:text-slate-400'
                        : ''
                    }`}
                  >
                    {segment.text}
                  </p>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-500 italic py-0.5 select-none">
                    <Lock className="w-3 h-3 text-slate-400" />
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
