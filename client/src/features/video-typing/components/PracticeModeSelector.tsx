/**
 * VocaLearn — Listening Practice Mode Selector
 * Architectural mode selector switching cleanly between Smart Sentence (default)
 * and Continuous Listening while keeping active selection unmistakable and restrained.
 */

import React from 'react';
import { Layers, PlaySquare } from 'lucide-react';
import type { ListeningPracticeMode } from '../types';

export interface PracticeModeOption {
  id: ListeningPracticeMode;
  title: string;
  description: string;
  badge?: string;
}

const MODE_OPTIONS: PracticeModeOption[] = [
  {
    id: 'smart-sentence',
    title: 'Smart Sentence',
    description: 'Practice one complete spoken phrase at a time with instant sentence feedback.',
    badge: 'Default',
  },
  {
    id: 'continuous',
    title: 'Continuous Listening',
    description: 'Listen to a selected range across sentences and type the complete dialogue.',
  },
];

export interface PracticeModeSelectorProps {
  activeMode: ListeningPracticeMode;
  onModeChange: (mode: ListeningPracticeMode) => void;
}

export const PracticeModeSelector: React.FC<PracticeModeSelectorProps> = ({
  activeMode,
  onModeChange,
}) => {
  return (
    <div
      className="bg-white dark:bg-[#121218] rounded-xl p-3 border border-zinc-200/85 dark:border-white/[0.08] space-y-2 shrink-0"
      role="region"
      aria-label="Listening practice mode"
    >
      <div className="flex items-center justify-between px-0.5">
        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
          Practice Mode
        </span>
        <span className="text-[11px] font-medium text-brand-600 dark:text-brand-400">
          {activeMode === 'smart-sentence' ? 'Phrase-by-Phrase' : 'Dialogue Range'}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2 gap-2">
        {MODE_OPTIONS.map((option) => {
          const isSelected = activeMode === option.id;
          const Icon = option.id === 'smart-sentence' ? Layers : PlaySquare;

          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onModeChange(option.id)}
              className={`relative text-left p-3 rounded-lg border transition-all duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60 ${
                isSelected
                  ? 'bg-brand-50/90 dark:bg-brand-950/35 border-brand-500/50 dark:border-brand-500/45'
                  : 'bg-zinc-50/70 dark:bg-white/[0.02] border-zinc-200/70 dark:border-white/[0.06] hover:border-zinc-300 dark:hover:border-white/[0.14] hover:bg-zinc-100/70 dark:hover:bg-white/[0.04]'
              }`}
            >
              {isSelected && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full bg-brand-600 dark:bg-brand-400"
                />
              )}

              <div className="flex items-center justify-between gap-2 mb-1">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                    isSelected
                      ? 'text-brand-700 dark:text-brand-300'
                      : 'text-zinc-800 dark:text-zinc-200'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 ${
                      isSelected ? 'text-brand-600 dark:text-brand-400' : 'text-zinc-400'
                    }`}
                  />
                  <span>{option.title}</span>
                </span>

                {option.badge && (
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                      isSelected
                        ? 'bg-brand-600 text-white'
                        : 'bg-zinc-200/80 dark:bg-white/[0.07] text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {option.badge}
                  </span>
                )}
              </div>

              <p className="text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">
                {option.description}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
};
