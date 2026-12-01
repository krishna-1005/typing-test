/**
 * VocaLearn — Unified Inline Dot-Based Typing Workspace
 * - Users type directly onto the expected word-length dot placeholders (`··· ···`).
 * - Single interactive surface, single cursor, single typing engine source of truth.
 * - Replaces dots progressively with inline green/red character feedback while preserving
 *   optional capitalization, punctuation, and extra spaces.
 * - Switches smoothly to centered violet acoustic waveform during genuine silence when empty.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Headphones,
  Eye,
  EyeOff,
  RotateCcw,
  CornerDownLeft,
  AlertTriangle,
  ArrowUp,
} from 'lucide-react';
import type { PracticeMode } from '../types';
import {
  buildInlineTypingModel,
  type InlineTypedChar,
  type SpeechCueResult,
} from '../utils/speechCue';
import { AudioWaveform } from '../../../components/common/AudioWaveform';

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
  subtitleHint?: string;
  replayLabel?: string;
  submitLabel?: string;
  allowEmptySubmit?: boolean;
  onScrollToVideo?: () => void;
  speechCue?: SpeechCueResult;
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
  subtitleHint = 'Listen and type directly — press Enter to save and move to the next sentence',
  replayLabel = 'Replay Audio',
  submitLabel = 'Submit',
  allowEmptySubmit = false,
  onScrollToVideo,
  speechCue,
}) => {
  const localInputRef = useRef<HTMLInputElement | null>(null);
  const resolvedInputRef = inputRef ?? localInputRef;
  const caretRef = useRef<HTMLSpanElement | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [selection, setSelection] = useState<{ start: number; end: number }>({
    start: typed.length,
    end: typed.length,
  });

  const focusInput = () => {
    if (isActive && resolvedInputRef.current) {
      resolvedInputRef.current.focus();
    }
  };

  useEffect(() => {
    if (isActive && resolvedInputRef.current) {
      resolvedInputRef.current.focus();
    }
  }, [isActive, resolvedInputRef]);

  useEffect(() => {
    if (isFocused && caretRef.current && typeof caretRef.current.scrollIntoView === 'function') {
      caretRef.current.scrollIntoView({ block: 'nearest' });
    }
  }, [typed, selection.start, isFocused]);

  const syncSelectionFromEl = (target: HTMLInputElement) => {
    const start = target.selectionStart ?? target.value.length;
    const end = target.selectionEnd ?? start;
    setSelection({ start, end });
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onInput(e);
    syncSelectionFromEl(e.currentTarget);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      if (e.repeat) return;
      e.preventDefault();
      onSubmit();
    }
  };

  const isSilenceListening =
    speechCue?.phase === 'silence-listening' && typed.length === 0;

  const templateText =
    speechCue?.phase === 'dialogue' && speechCue.cueText && typed.length === 0
      ? speechCue.cueText
      : targetSentence;

  const inlineModel = useMemo(
    () => buildInlineTypingModel(templateText, typed),
    [templateText, typed]
  );

  const caretPos = isFocused
    ? Math.max(0, Math.min(typed.length, selection.start))
    : typed.length;
  const selStart = isFocused ? Math.min(selection.start, selection.end) : typed.length;
  const selEnd = isFocused ? Math.max(selection.start, selection.end) : typed.length;
  const hasSelection = isFocused && selStart < selEnd;

  const renderCaret = (key: string) => (
    <span
      key={key}
      ref={caretRef}
      data-inline-caret="true"
      aria-hidden="true"
      className={`inline-block w-[2px] h-[1.2em] -mx-[1px] align-middle rounded-full transition-opacity ${
        isFocused
          ? 'bg-brand-600 dark:bg-brand-400 animate-pulse opacity-100'
          : 'bg-zinc-400/50 dark:bg-zinc-500/50 opacity-70'
      }`}
    />
  );

  const renderTypedChar = (c: InlineTypedChar, isSpaceToken = false) => {
    const isSelected = hasSelection && c.charIndex >= selStart && c.charIndex < selEnd;
    const colorClass = isSpaceToken
      ? ''
      : c.status === 'correct'
        ? 'text-emerald-700 dark:text-emerald-400 font-medium'
        : 'text-rose-600 dark:text-rose-400 bg-rose-500/12 underline decoration-rose-500/80 rounded-[2px] font-medium';

    return (
      <React.Fragment key={`char-${c.charIndex}`}>
        {caretPos === c.charIndex && renderCaret(`caret-before-${c.charIndex}`)}
        <span
          data-inline-char={isSpaceToken ? 'space' : 'char'}
          data-inline-status={c.status}
          className={`inline-block w-[1ch] text-center ${colorClass} ${
            isSelected ? 'bg-brand-500/25 rounded-[2px]' : ''
          }`}
        >
          {/\s/.test(c.char) ? '\u00A0' : c.char}
        </span>
      </React.Fragment>
    );
  };

  const wordDotSummaryCount = inlineModel.wordSlots.filter((w) => !w.isExtraWord).length;
  const showCaretAfterLeadingOnly =
    inlineModel.leadingSpaces.length > 0 &&
    caretPos === inlineModel.leadingSpaces.length &&
    typed.length === inlineModel.leadingSpaces.length;

  return (
    <div
      className={`bg-white dark:bg-[#121218] rounded-xl border transition-all duration-150 md:flex-1 flex flex-col justify-between ${
        !isActive
          ? 'border-zinc-200/70 dark:border-white/[0.05] opacity-75'
          : 'border-zinc-200/90 dark:border-white/[0.09]'
      }`}
    >
      {/* Header Strip */}
      <div className="px-4 py-3 border-b border-zinc-200/70 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-brand-500/10 border border-brand-500/20 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0">
            <Headphones className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-bold uppercase tracking-[0.08em] text-zinc-900 dark:text-zinc-100">
                Dictation Workspace
              </h2>
              <span className="text-[10px] uppercase font-semibold px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 border border-zinc-200/70 dark:border-white/[0.07]">
                {mode}
              </span>
            </div>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-snug">
              {subtitleHint} · Capitalization and punctuation are optional.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onScrollToVideo && (
            <button
              type="button"
              onClick={onScrollToVideo}
              className="md:hidden inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium bg-zinc-50 dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-300"
              title="Jump back to video player"
            >
              <ArrowUp className="w-3 h-3" />
              <span>Video</span>
            </button>
          )}

          <button
            onClick={onToggleRevealTranscript}
            type="button"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors border shrink-0 ${
              isTranscriptRevealed
                ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30'
                : 'bg-zinc-50 dark:bg-white/[0.04] hover:bg-zinc-100 dark:hover:bg-white/[0.08] text-zinc-600 dark:text-zinc-300 border-zinc-200/80 dark:border-white/[0.08]'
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
      </div>

      {/* Body: Single Inline Typing Surface + Compact Toolbar */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-3 flex-1 flex flex-col">
          {/* Optional Revealed Transcript Hint */}
          {isTranscriptRevealed && (
            <div className="px-3.5 py-2.5 rounded-lg bg-amber-500/[0.08] border border-amber-500/25 text-amber-900 dark:text-amber-200 space-y-1 animate-fadeSlideUp">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                <AlertTriangle className="w-3 h-3" />
                <span>Transcript Hint Active</span>
              </div>
              <p className="font-mono text-sm leading-relaxed">{targetSentence}</p>
            </div>
          )}

          {/* ONE Unified Inline Interactive Dot-Typing Surface */}
          <div
            onClick={focusInput}
            data-speech-phase={isSilenceListening ? 'silence-listening' : 'dialogue'}
            className={`relative flex-1 min-h-[116px] max-h-[210px] md:max-h-none overflow-y-auto px-4 py-4 rounded-xl border transition-all duration-150 flex items-center ${
              !isActive
                ? 'bg-zinc-100/70 dark:bg-white/[0.02] border-zinc-200/60 dark:border-white/[0.05] cursor-not-allowed'
                : 'bg-zinc-50/90 dark:bg-[#0a0a0f] border-zinc-200 dark:border-white/[0.1] focus-within:border-brand-500/80 dark:focus-within:border-brand-400/70 focus-within:ring-2 focus-within:ring-brand-500/20 cursor-text'
            }`}
          >
            {/* Native Input Layer: single source of keyboard focus, selection, deletion, shortcuts & a11y */}
            <input
              ref={resolvedInputRef}
              type="text"
              value={typed}
              disabled={!isActive}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              onKeyUp={(e) => syncSelectionFromEl(e.currentTarget)}
              onMouseUp={(e) => syncSelectionFromEl(e.currentTarget)}
              onSelect={(e) => syncSelectionFromEl(e.currentTarget)}
              onFocus={(e) => {
                setIsFocused(true);
                syncSelectionFromEl(e.currentTarget);
              }}
              onBlur={() => setIsFocused(false)}
              aria-label={`Listen carefully and type ${wordDotSummaryCount} expected words directly on the word dot placeholders`}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck="false"
              className="absolute inset-0 w-full h-full opacity-0 cursor-text z-10"
            />

            {/* Visual Inline Rendering Layer */}
            {isSilenceListening ? (
              <div className="pointer-events-none select-none w-full flex flex-col items-center justify-center gap-2 py-2 animate-fadeSlideUp">
                <AudioWaveform active organic centered bars={17} className="h-5" />
                <span className="text-xs font-medium text-brand-600/90 dark:text-brand-300/90 tracking-wide">
                  Listening for the next dialogue...
                </span>
              </div>
            ) : (
              <div
                aria-hidden="true"
                data-inline-typing-surface="true"
                className="pointer-events-none select-none w-full font-mono text-[17px] sm:text-xl leading-[2.05] tracking-[0.02em] flex flex-wrap items-baseline"
              >
                {/* Leading optional spaces */}
                {inlineModel.leadingSpaces.map((spaceChar) => renderTypedChar(spaceChar, true))}
                {showCaretAfterLeadingOnly && renderCaret('caret-after-leading')}

                {/* Words rendered inline with progressive dot replacement */}
                {inlineModel.wordSlots.map((slot, slotIdx) => {
                  const lastTypedInSlot = slot.chars[slot.chars.length - 1];
                  const showCaretAtStartOfEmpty =
                    slotIdx === 0 &&
                    inlineModel.leadingSpaces.length === 0 &&
                    typed.length === 0 &&
                    caretPos === 0;
                  const showCaretBeforeDots =
                    slot.chars.length > 0 &&
                    slot.trailingSpaces.length === 0 &&
                    lastTypedInSlot?.charIndex === typed.length - 1 &&
                    caretPos === typed.length;
                  const lastSpaceInSlot = slot.trailingSpaces[slot.trailingSpaces.length - 1];
                  const showCaretAfterSpaces =
                    lastSpaceInSlot !== undefined &&
                    lastSpaceInSlot.charIndex === typed.length - 1 &&
                    caretPos === typed.length;

                  const wordTotalLength =
                    slot.chars.filter((c) => /[\p{L}\p{N}]/u.test(c.char)).length +
                    slot.remainingDots;

                  return (
                    <React.Fragment key={`slot-${slot.wordIndex}`}>
                      <span
                        data-word-dots={
                          !slot.isExtraWord && slot.remainingDots > 0 ? wordTotalLength : undefined
                        }
                        className="inline-flex items-baseline whitespace-nowrap"
                      >
                        {showCaretAtStartOfEmpty && renderCaret('caret-empty-start')}
                        {slot.chars.map((c) => renderTypedChar(c, false))}
                        {showCaretBeforeDots && renderCaret(`caret-word-end-${slot.wordIndex}`)}
                        {Array.from({ length: slot.remainingDots }).map((_, dotIdx) => (
                          <span
                            key={`dot-${slot.wordIndex}-${dotIdx}`}
                            data-placeholder-dot="true"
                            className="inline-block w-[1ch] text-center text-zinc-400/75 dark:text-zinc-500/80 transition-opacity duration-100"
                          >
                            &middot;
                          </span>
                        ))}
                      </span>

                      {/* Preserved word spacing */}
                      {slot.trailingSpaces.length > 0 ? (
                        <span className="inline-flex items-baseline">
                          {slot.trailingSpaces.map((s) => renderTypedChar(s, true))}
                          {showCaretAfterSpaces && renderCaret(`caret-space-end-${slot.wordIndex}`)}
                        </span>
                      ) : (
                        slotIdx < inlineModel.wordSlots.length - 1 && (
                          <span className="inline-block w-[1ch]" aria-hidden="true">
                            {'\u00A0'}
                          </span>
                        )
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Compact Toolbar Directly Below Inline Typing Surface */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <button
            type="button"
            onClick={onReplay}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] hover:bg-zinc-100 dark:hover:bg-white/[0.08] text-xs font-semibold text-zinc-700 dark:text-zinc-200 transition-colors"
            title="Replay audio (Ctrl+R)"
          >
            <RotateCcw className="w-3.5 h-3.5 text-brand-500" />
            <span>{replayLabel}</span>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono rounded bg-white dark:bg-white/[0.06] text-zinc-500 dark:text-zinc-400 border border-zinc-200/80 dark:border-white/[0.08]">
              Ctrl+R
            </kbd>
          </button>

          <button
            type="button"
            onClick={onSubmit}
            disabled={!isActive || (!allowEmptySubmit && typed.trim().length === 0)}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold transition-all active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <span>{submitLabel}</span>
            <span className="inline-flex items-center gap-0.5 text-[10px] font-mono text-white/80">
              <CornerDownLeft className="w-3 h-3" />
              Enter
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
