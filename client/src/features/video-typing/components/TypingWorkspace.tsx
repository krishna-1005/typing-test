/**
 * VocaLearn — Listening-First TypingWorkspace Component
 * Pure listening practice workspace:
 * - Target sentence is strictly HIDDEN during active practice.
 * - Neutral placeholder: "Listen carefully and type what you hear..."
 * - Character-level correctness feedback appears as user types, without revealing untyped target.
 * - Optional explicit "Reveal transcript" action with hint indicator.
 * - Enter key / Submit button to evaluate and check answer.
 */

import React, { useEffect } from 'react';
import {
  Headphones,
  Eye,
  EyeOff,
  RotateCcw,
  Send,
  AlertTriangle,
  HelpCircle,
} from 'lucide-react';
import type { PracticeMode } from '../types';

export interface TypingWorkspaceProps {
  targetSentence: string;
  typed: string;
  isActive: boolean;
  onInput: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSubmit: () => void;
  onReplay: () => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  isTranscriptRevealed: boolean;
  onToggleRevealTranscript: () => void;
  mode: PracticeMode;
}

export const TypingWorkspace: React.FC<TypingWorkspaceProps> = ({
  targetSentence,
  typed,
  isActive,
  onInput,
  onSubmit,
  onReplay,
  inputRef,
  isTranscriptRevealed,
  onToggleRevealTranscript,
  mode,
}) => {
  // Focus the input field when workspace is clicked or becomes active
  const focusInput = () => {
    if (inputRef && inputRef.current) {
      inputRef.current.focus();
    }
  };

  useEffect(() => {
    if (isActive && inputRef && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isActive, inputRef]);

  // Handle Enter key for submission
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onSubmit();
    }
  };

  // Build character-level feedback ONLY for typed characters (never revealing untyped target)
  const typedCharsFeedback = typed.split('').map((char, index) => {
    const expectedChar = targetSentence[index];
    const isMatch = expectedChar !== undefined && char === expectedChar;

    return {
      char,
      isMatch,
      index,
    };
  });

  return (
    <div
      onClick={focusInput}
      className="bg-white dark:bg-surface-cardDark rounded-2xl p-6 shadow-sm border border-slate-200 dark:border-slate-800 transition-all hover:border-brand-300 dark:hover:border-brand-700/60 cursor-text flex flex-col gap-4 relative overflow-hidden"
    >
      {/* Workspace Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400">
            <Headphones className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Listening & Typing Practice
              </span>
              <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-brand-100 dark:bg-brand-950/80 text-brand-700 dark:text-brand-300">
                {mode} Mode
              </span>
            </div>
            <span className="text-[11px] text-slate-400 block">
              Listen to the video audio and type what you hear from memory
            </span>
          </div>
        </div>

        {/* Optional Reveal Transcript Action */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleRevealTranscript();
          }}
          type="button"
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
            isTranscriptRevealed
              ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
              : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300'
          }`}
          title="Explicitly reveal transcript hint"
        >
          {isTranscriptRevealed ? (
            <>
              <EyeOff className="w-3.5 h-3.5" />
              <span>Hide Answer</span>
            </>
          ) : (
            <>
              <Eye className="w-3.5 h-3.5" />
              <span>Reveal Transcript</span>
            </>
          )}
        </button>
      </div>

      {/* Explicit Revealed Transcript Warning Banner (Only when user explicitly asks) */}
      {isTranscriptRevealed && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 space-y-1 animate-fadeIn">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Transcript Revealed — Answer Hint Active</span>
          </div>
          <p className="font-mono text-sm leading-relaxed font-semibold">
            {targetSentence}
          </p>
        </div>
      )}

      {/* Real-time Typed Character Correctness Display (Target is strictly hidden!) */}
      <div className="min-h-24 p-4 rounded-xl bg-slate-50/70 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800 flex flex-wrap items-center content-center font-mono text-lg sm:text-xl md:text-2xl leading-relaxed tracking-wide select-none">
        {typedCharsFeedback.length === 0 ? (
          <span className="text-slate-400 dark:text-slate-500 font-sans text-sm sm:text-base italic flex items-center gap-2">
            <HelpCircle className="w-4 h-4 opacity-70" />
            <span>Listen carefully and type what you hear...</span>
          </span>
        ) : (
          <>
            {typedCharsFeedback.map((charObj) => {
              const isSpace = charObj.char === ' ';
              return (
                <span
                  key={charObj.index}
                  className={`px-[1px] transition-colors ${
                    charObj.isMatch
                      ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-100/60 dark:bg-emerald-950/40 rounded-sm font-semibold'
                      : 'text-rose-600 dark:text-rose-400 bg-rose-100/80 dark:bg-rose-950/60 underline decoration-rose-500 rounded-sm font-semibold'
                  }`}
                >
                  {isSpace ? '\u00A0' : charObj.char}
                </span>
              );
            })}
            {/* Active blinking cursor */}
            <span className="w-0.5 h-6 bg-brand-500 animate-pulse inline-block ml-0.5 rounded-full" />
          </>
        )}
      </div>

      {/* Clean Interactive Input Field */}
      <div className="space-y-3">
        <input
          ref={inputRef}
          type="text"
          value={typed}
          onChange={onInput}
          onKeyDown={handleKeyDown}
          placeholder="Listen carefully and type what you hear..."
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck="false"
          className="w-full px-4 py-3 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono text-base focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-inner"
        />

        {/* Action Controls: Submit & Replay */}
        <div className="flex items-center justify-between gap-3 text-xs">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onReplay();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold text-slate-700 dark:text-slate-300 transition-colors shadow-sm"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Replay Audio (Ctrl+R)</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSubmit();
            }}
            disabled={typed.trim().length === 0}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-bold transition-all shadow-md active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <span>Submit Clip (Enter ↵)</span>
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
