/**
 * VocaLearn — SRT / WebVTT Subtitle & Transcript Parser
 * Pure deterministic parser for subtitle files and manual transcripts.
 */

import type { TranscriptSegment } from '../types';

/**
 * Converts a timestamp string (HH:MM:SS,mmm or HH:MM:SS.mmm or MM:SS.mmm) into milliseconds.
 */
export function parseTimestampToMs(timeStr: string): number {
  if (!timeStr) return 0;

  // Clean any trailing whitespace or formatting tags
  const cleanStr = timeStr.trim().replace(',', '.');
  const parts = cleanStr.split(':');

  if (parts.length === 3) {
    const hours = parseFloat(parts[0]);
    const minutes = parseFloat(parts[1]);
    const seconds = parseFloat(parts[2]);
    return Math.round((hours * 3600 + minutes * 60 + seconds) * 1000);
  }

  if (parts.length === 2) {
    const minutes = parseFloat(parts[0]);
    const seconds = parseFloat(parts[1]);
    return Math.round((minutes * 60 + seconds) * 1000);
  }

  const seconds = parseFloat(cleanStr);
  return isNaN(seconds) ? 0 : Math.round(seconds * 1000);
}

/**
 * Strips HTML and VTT styling tags like <c>, </c>, <b>, <i>, <00:00:01.000>
 */
export function cleanSubtitleText(rawText: string): string {
  return rawText
    .replace(/<[^>]+>/g, '') // remove HTML/VTT tags
    .replace(/\{[^}]+\}/g, '') // remove SSA/ASS style tags
    .replace(/\s+/g, ' ') // collapse multiple spaces
    .trim();
}

/**
 * Parses an SRT or WebVTT formatted string into an array of TranscriptSegments.
 */
export function parseSrtOrVtt(content: string, lessonId = 'custom'): TranscriptSegment[] {
  if (!content || content.trim().length === 0) {
    return [];
  }

  const lines = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const segments: TranscriptSegment[] = [];

  let currentStartMs = -1;
  let currentEndMs = -1;
  let currentTextLines: string[] = [];
  let sentenceCounter = 0;

  const timestampRegex = /(\d{1,2}:(?:\d{2}:)?\d{2}[,.]\d{2,3})\s*-->\s*(\d{1,2}:(?:\d{2}:)?\d{2}[,.]\d{2,3})/;

  const flushSegment = () => {
    if (currentStartMs >= 0 && currentEndMs > currentStartMs) {
      const fullText = cleanSubtitleText(currentTextLines.join(' '));
      // Ignore empty or non-speech music notes like [Music] or [Applause] if they're the only content
      if (fullText.length > 0 && !/^\[.+\]$/.test(fullText)) {
        segments.push({
          id: `${lessonId}-seg-${sentenceCounter}`,
          sentenceIndex: sentenceCounter,
          startMs: currentStartMs,
          endMs: currentEndMs,
          text: fullText,
        });
        sentenceCounter++;
      }
    }
    currentStartMs = -1;
    currentEndMs = -1;
    currentTextLines = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();

    // Skip WEBVTT header, NOTE comments, or cue counter lines
    if (trimmed.startsWith('WEBVTT') || trimmed.startsWith('NOTE') || trimmed.startsWith('Kind:') || trimmed.startsWith('Language:')) {
      continue;
    }

    const match = timestampRegex.exec(trimmed);
    if (match) {
      // Flush previous block if any
      flushSegment();
      currentStartMs = parseTimestampToMs(match[1]);
      currentEndMs = parseTimestampToMs(match[2]);
    } else if (currentStartMs >= 0) {
      if (trimmed.length > 0) {
        // Line number check: ignore standalone numeric line identifiers before timestamps
        if (!/^\d+$/.test(trimmed)) {
          currentTextLines.push(trimmed);
        }
      } else {
        // Blank line marks end of block
        flushSegment();
      }
    }
  }

  // Flush final block
  flushSegment();

  return segments;
}

/**
 * Parses raw text/transcript when no timestamped subtitle file is provided.
 * Distributes sentences evenly across the video duration.
 */
export function parseManualTranscript(
  rawTranscript: string,
  videoDurationMs: number,
  lessonId = 'custom'
): TranscriptSegment[] {
  if (!rawTranscript || rawTranscript.trim().length === 0) {
    return [];
  }

  // Split by line breaks first, or by sentence boundaries (. ! ?)
  const rawSentences = rawTranscript
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split(/\n+/)
    .flatMap((line) => line.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [line])
    .map((s) => cleanSubtitleText(s))
    .filter((s) => s.length > 3);

  if (rawSentences.length === 0) {
    return [];
  }

  const duration = videoDurationMs > 0 ? videoDurationMs : rawSentences.length * 6000;
  const segmentDuration = Math.max(3000, Math.floor(duration / rawSentences.length));

  return rawSentences.map((sentence, idx) => {
    const startMs = idx * segmentDuration;
    const endMs = Math.min(duration, startMs + segmentDuration - 500);

    return {
      id: `${lessonId}-seg-${idx}`,
      sentenceIndex: idx,
      startMs,
      endMs: Math.max(endMs, startMs + 2000),
      text: sentence,
    };
  });
}

/**
 * Formats milliseconds to HH:MM:SS,mmm or HH:MM:SS.mmm string
 */
export function formatMsToTimestamp(ms: number, delimiter: ',' | '.' = '.'): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const milliseconds = Math.max(0, Math.floor(ms % 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  const mmm = String(milliseconds).padStart(3, '0');

  return `${hh}:${mm}:${ss}${delimiter}${mmm}`;
}

/**
 * Exports transcript segments as an SRT subtitle formatted string
 */
export function exportToSrt(segments: TranscriptSegment[]): string {
  return segments
    .map((seg, idx) => {
      const index = idx + 1;
      const start = formatMsToTimestamp(seg.startMs, ',');
      const end = formatMsToTimestamp(seg.endMs, ',');
      return `${index}\n${start} --> ${end}\n${seg.text.trim()}\n`;
    })
    .join('\n');
}

/**
 * Exports transcript segments as a WebVTT subtitle formatted string
 */
export function exportToVtt(segments: TranscriptSegment[]): string {
  const body = segments
    .map((seg) => {
      const start = formatMsToTimestamp(seg.startMs, '.');
      const end = formatMsToTimestamp(seg.endMs, '.');
      return `${start} --> ${end}\n${seg.text.trim()}\n`;
    })
    .join('\n');
  return `WEBVTT\n\n${body}`;
}

/**
 * Helper to download text content as a file in the browser
 */
export function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}


