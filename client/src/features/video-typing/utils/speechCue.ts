/**
 * VocaLearn — Deterministic Speech / Silence State & Inline Dot-Typing Helpers
 * - Determines whether playback is currently inside active spoken dialogue or
 *   genuinely inside a pause/silence interval using existing transcript boundaries.
 * - Maps user input inline onto expected word-length dot placeholders while
 *   preserving optional capitalization, punctuation, and extra spaces.
 */

import type { ListeningPracticeMode, TranscriptSegment } from '../types';
import { normalizeWord, splitWords } from './wordDiff';

/**
 * Minimum pause gap in milliseconds between spoken segments (or intro/outro silence)
 * required to treat the interval as genuine silence rather than continuous speech rounding.
 */
export const MIN_SILENCE_GAP_MS = 250;

const ALNUM_CHAR_REGEX = /[\p{L}\p{N}]/u;

export type SpeechCuePhase = 'dialogue' | 'silence-listening';

export interface WordDotGroup {
  wordIndex: number;
  dotCount: number;
}

export interface SpeechCueResult {
  phase: SpeechCuePhase;
  activeSegment: TranscriptSegment | null;
  cueText: string;
  wordDots: WordDotGroup[];
}

export interface InlineTypedChar {
  char: string;
  charIndex: number;
  status: 'correct' | 'incorrect';
}

export interface InlineWordSlot {
  wordIndex: number;
  isExtraWord: boolean;
  chars: InlineTypedChar[];
  remainingDots: number;
  trailingSpaces: InlineTypedChar[];
}

export interface InlineTypingModel {
  leadingSpaces: InlineTypedChar[];
  wordSlots: InlineWordSlot[];
  totalLength: number;
}

/**
 * Builds an inline typing model aligning typed words directly onto expected word-length dot placeholders.
 * - Capitalization, punctuation, special characters, and extra spaces never count as errors.
 * - Untyped characters retain exact expected word-length dot placeholders (`·`).
 * - Spelling errors, extra letters, and word-order mismatches are highlighted inline per word.
 */
export function buildInlineTypingModel(
  targetText: string,
  typedText: string
): InlineTypingModel {
  const targetWords = splitWords(targetText);
  const leadingSpaces: InlineTypedChar[] = [];

  interface TypedWordEntry {
    rawChars: { char: string; charIndex: number }[];
    trailingSpaces: InlineTypedChar[];
  }

  const typedWordEntries: TypedWordEntry[] = [];
  let idx = 0;
  const len = typedText.length;

  // Collect optional leading spaces before word 0
  while (idx < len && /\s/.test(typedText[idx])) {
    leadingSpaces.push({
      char: typedText[idx],
      charIndex: idx,
      status: 'correct',
    });
    idx++;
  }

  // Group non-space word runs and trailing whitespace chunks preserving exact indices
  while (idx < len) {
    const rawChars: { char: string; charIndex: number }[] = [];
    while (idx < len && !/\s/.test(typedText[idx])) {
      rawChars.push({ char: typedText[idx], charIndex: idx });
      idx++;
    }

    const trailingSpaces: InlineTypedChar[] = [];
    while (idx < len && /\s/.test(typedText[idx])) {
      trailingSpaces.push({
        char: typedText[idx],
        charIndex: idx,
        status: 'correct',
      });
      idx++;
    }

    if (rawChars.length > 0 || trailingSpaces.length > 0) {
      typedWordEntries.push({ rawChars, trailingSpaces });
    }
  }

  const totalSlots = Math.max(targetWords.length, typedWordEntries.length);
  const wordSlots: InlineWordSlot[] = [];

  for (let w = 0; w < totalSlots; w++) {
    const targetRaw = targetWords[w];
    const isExtraWord = targetRaw === undefined;
    const targetNorm = targetRaw ? normalizeWord(targetRaw) : '';
    const expectedDots = targetRaw
      ? targetNorm.length > 0
        ? targetNorm.length
        : targetRaw.length
      : 0;

    const entry = typedWordEntries[w];
    const chars: InlineTypedChar[] = [];
    let alnumCount = 0;

    if (entry) {
      for (const item of entry.rawChars) {
        if (ALNUM_CHAR_REGEX.test(item.char)) {
          const expectedChar = targetNorm[alnumCount];
          const isMatch =
            !isExtraWord &&
            expectedChar !== undefined &&
            item.char.toLowerCase() === expectedChar;
          chars.push({
            char: item.char,
            charIndex: item.charIndex,
            status: isMatch ? 'correct' : 'incorrect',
          });
          alnumCount++;
        } else {
          // Optional punctuation / special characters do not mark errors on target words
          chars.push({
            char: item.char,
            charIndex: item.charIndex,
            status: isExtraWord ? 'incorrect' : 'correct',
          });
        }
      }
    }

    const remainingDots = isExtraWord ? 0 : Math.max(0, expectedDots - alnumCount);

    wordSlots.push({
      wordIndex: w,
      isExtraWord,
      chars,
      remainingDots,
      trailingSpaces: entry ? entry.trailingSpaces : [],
    });
  }

  return {
    leadingSpaces,
    wordSlots,
    totalLength: typedText.length,
  };
}

/**
 * Resolves the effective end of spoken audio for a segment without altering stored timestamps.
 * Respects acoustic/word-aligned `playbackEndMs` and manual overrides, capped before the next
 * segment's `startMs` when segments do not overlap intentionally.
 */
export function resolveSegmentSpeechWindow(
  segment: TranscriptSegment,
  nextSegment?: TranscriptSegment
): { startMs: number; endMs: number } {
  const startMs = Math.max(0, segment.startMs);
  let endMs = Math.max(startMs, segment.endMs);

  if (
    typeof segment.playbackEndMs === 'number' &&
    Number.isFinite(segment.playbackEndMs) &&
    segment.playbackEndMs > startMs
  ) {
    endMs =
      segment.boundaryDetectionMethod === 'manual-override'
        ? segment.playbackEndMs
        : Math.max(segment.endMs, segment.playbackEndMs);
  }

  if (nextSegment && nextSegment.startMs >= endMs) {
    endMs = Math.min(endMs, nextSegment.startMs);
  } else if (nextSegment && nextSegment.startMs > startMs && nextSegment.startMs < endMs) {
    endMs = nextSegment.startMs;
  }

  return { startMs, endMs };
}

/**
 * Computes word-length dot groups from target dialogue without exposing letters or requiring punctuation.
 */
export function buildWordDotGroups(transcriptText: string): WordDotGroup[] {
  const words = splitWords(transcriptText);
  return words.map((word, wordIndex) => {
    const normalized = normalizeWord(word);
    return {
      wordIndex,
      dotCount: normalized.length > 0 ? normalized.length : Math.max(1, word.length),
    };
  });
}

/**
 * Deterministically evaluates whether the current video position represents
 * active spoken dialogue (`dialogue` -> word dots) or genuine inter-segment silence
 * (`silence-listening` -> animated waveform).
 *
 * Never triggers `silence-listening` when video is paused or idle.
 */
export function evaluateSpeechCueState(params: {
  segments: TranscriptSegment[];
  currentTimeMs: number;
  isPlaying: boolean;
  activeSegmentIndex: number;
  listeningMode: ListeningPracticeMode;
  continuousFallbackText?: string;
}): SpeechCueResult {
  const {
    segments,
    currentTimeMs,
    isPlaying,
    activeSegmentIndex,
    listeningMode,
    continuousFallbackText,
  } = params;

  const fallbackSegment = segments[activeSegmentIndex] ?? segments[0] ?? null;

  // Rule: Never display listening waveform when the video is intentionally paused or idle.
  if (!isPlaying) {
    const pausedText =
      listeningMode === 'continuous' && continuousFallbackText
        ? continuousFallbackText
        : fallbackSegment?.text || '';
    return {
      phase: 'dialogue',
      activeSegment: fallbackSegment,
      cueText: pausedText,
      wordDots: buildWordDotGroups(pausedText),
    };
  }

  if (segments.length === 0) {
    const text = continuousFallbackText || '';
    return {
      phase: text ? 'dialogue' : 'silence-listening',
      activeSegment: null,
      cueText: text,
      wordDots: buildWordDotGroups(text),
    };
  }

  const timeMs = Math.max(0, currentTimeMs);

  // 1. Check leading silence before the very first spoken dialogue segment begins
  const firstSegment = segments[0];
  if (timeMs < firstSegment.startMs) {
    if (
      firstSegment.startMs - timeMs >= MIN_SILENCE_GAP_MS &&
      firstSegment.startMs >= MIN_SILENCE_GAP_MS
    ) {
      return {
        phase: 'silence-listening',
        activeSegment: null,
        cueText: '',
        wordDots: [],
      };
    }
    return {
      phase: 'dialogue',
      activeSegment: firstSegment,
      cueText: firstSegment.text,
      wordDots: buildWordDotGroups(firstSegment.text),
    };
  }

  // 2. Locate spoken dialogue windows or genuine inter-segment pauses
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const nextSeg = segments[i + 1];
    const window = resolveSegmentSpeechWindow(seg, nextSeg);

    const withinWindow = nextSeg
      ? timeMs >= window.startMs && timeMs < window.endMs
      : timeMs >= window.startMs && timeMs <= window.endMs;

    if (withinWindow) {
      return {
        phase: 'dialogue',
        activeSegment: seg,
        cueText: seg.text,
        wordDots: buildWordDotGroups(seg.text),
      };
    }

    if (nextSeg && timeMs >= window.endMs && timeMs < nextSeg.startMs) {
      const pauseDurationMs = nextSeg.startMs - window.endMs;
      if (pauseDurationMs >= MIN_SILENCE_GAP_MS) {
        return {
          phase: 'silence-listening',
          activeSegment: null,
          cueText: '',
          wordDots: [],
        };
      }
      return {
        phase: 'dialogue',
        activeSegment: seg,
        cueText: seg.text,
        wordDots: buildWordDotGroups(seg.text),
      };
    }
  }

  // 3. Past last segment's speech end while video still plays (outro silence)
  return {
    phase: 'silence-listening',
    activeSegment: null,
    cueText: '',
    wordDots: [],
  };
}
