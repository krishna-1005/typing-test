/**
 * VocaLearn — Backend Audio Extraction Service
 * Uses standalone cross-platform FFmpeg to detect audio tracks, validate audible signal,
 * and extract accurate timestamp-preserved audio for speech recognition.
 */

import { execFile } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import fs from 'fs';
import ffmpegPath from 'ffmpeg-static';
import { config } from '../config/env';
import type { BoundaryDetectionMethod, SubtitleSegment } from './speechToTextService';

const execFileAsync = promisify(execFile);
const FFMPEG_TIMEOUT_MS = 120_000;
const FFMPEG_MAX_BUFFER_BYTES = 10 * 1024 * 1024;

export interface AudioRangeOptions {
  startSec?: number;
  endSec?: number;
}

export interface AudioExtractionResult {
  audioPath: string;
  hasAudio: boolean;
  durationSeconds: number;
  sourceDurationSeconds: number;
  meanVolumeDb: number | null;
  maxVolumeDb: number | null;
}

export interface SegmentBoundaryAnalysis {
  id: string;
  originalEndMs: number;
  playbackEndMs: number;
  detectionMethod: BoundaryDetectionMethod;
  confidence: number;
  needsReview: boolean;
  silenceStartMs?: number;
  nextSpeechStartMs?: number;
}

const FRAME_DURATION_MS = 25;
const MIN_PRIMARY_SILENCE_FRAMES = 7; // 175ms phrase-ending pause (avoids <150ms stop consonants)
const MIN_FALLBACK_SILENCE_FRAMES = 6; // 150ms fallback pause for fast-paced turns
const MIN_SPLIT_PAUSE_FRAMES = 8; // 200ms inter-clause pause required before splitting a segment

interface SpeechBurst {
  startMs: number;
  endMs: number;
  activeSpeechMs: number;
  silenceEndMs: number;
}

/**
 * Splits a transcript segment into candidate spoken clauses ONLY at clear sentence
 * boundaries or major punctuation breaks with substantial phrases (>= 3 words) on both sides.
 */
export function splitTextIntoPhraseClauses(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const sentenceChunks = trimmed
    .split(/(?<=[.!?]["'”’)]*)\s+(?=[A-Z0-9"“‘'])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  const clauses: string[] = [];
  for (const chunk of sentenceChunks) {
    const words = chunk.split(/\s+/).filter(Boolean);
    if (words.length < 7) {
      clauses.push(chunk);
      continue;
    }

    // Split on comma/semicolon/colon boundaries when both sides form >= 3-word phrases (>= 12 chars)
    const parts = chunk.split(/(?<=[,;:])\s+/);
    if (parts.length <= 1) {
      clauses.push(chunk);
      continue;
    }

    let current = '';
    for (let i = 0; i < parts.length; i++) {
      current = current ? `${current} ${parts[i]}` : parts[i];
      const leftWords = current.split(/\s+/).filter(Boolean).length;
      const remaining = parts.slice(i + 1).join(' ').trim();
      const rightWords = remaining ? remaining.split(/\s+/).filter(Boolean).length : 0;

      if (
        remaining.length >= 12 &&
        current.length >= 12 &&
        leftWords >= 3 &&
        rightWords >= 3
      ) {
        clauses.push(current.trim());
        current = '';
      }
    }

    if (current.trim().length > 0) {
      clauses.push(current.trim());
    }
  }

  return clauses.length > 0 ? clauses : [trimmed];
}

function percentile(sortedValues: number[], p: number): number {
  if (sortedValues.length === 0) return -60;
  const idx = Math.min(
    sortedValues.length - 1,
    Math.max(0, Math.floor((sortedValues.length - 1) * p))
  );
  return sortedValues[idx];
}

function computeAdaptiveSilenceThresholdInfo(
  framesDb: number[],
  frameDurationMs: number,
  timelineOriginMs: number,
  winStartMs: number,
  winEndMs: number
): { thresholdDb: number; dynamicContrast: number } | null {
  const toIdx = (ms: number) => Math.floor((ms - timelineOriginMs) / Math.max(1, frameDurationMs));
  const startIdx = Math.max(0, toIdx(winStartMs));
  const endIdx = Math.min(framesDb.length - 1, toIdx(winEndMs));

  const localDbs: number[] = [];
  for (let f = startIdx; f <= endIdx; f++) {
    if (Number.isFinite(framesDb[f])) {
      localDbs.push(framesDb[f]);
    }
  }

  if (localDbs.length < 12) return null;

  const sorted = [...localDbs].sort((a, b) => a - b);
  const ambientFloorDb = percentile(sorted, 0.15);
  const speechLevelDb = percentile(sorted, 0.85);
  const dynamicContrast = speechLevelDb - ambientFloorDb;

  if (dynamicContrast < 4) return null;

  return {
    thresholdDb: Math.max(-46, Math.min(-24, ambientFloorDb + dynamicContrast * 0.35)),
    dynamicContrast,
  };
}

function scoreAcousticConfidence(
  dynamicContrast: number,
  nonSpaceChars: number,
  durationMs: number
): { confidence: number; needsReview: boolean } {
  const seconds = Math.max(0.25, durationMs / 1000);
  const charsPerSec = nonSpaceChars / seconds;
  if (charsPerSec > 28 || (nonSpaceChars >= 6 && charsPerSec < 3)) {
    return { confidence: 0.55, needsReview: true };
  }
  const raw = Math.min(0.94, Math.max(0.62, 0.58 + dynamicContrast * 0.025));
  const confidence = Number(raw.toFixed(2));
  return { confidence, needsReview: confidence < 0.7 };
}

function extractAcousticSpeechBursts(
  framesDb: number[],
  frameDurationMs: number,
  timelineOriginMs: number,
  startMs: number,
  endMs: number,
  thresholdDb: number,
  minPauseFrames = MIN_SPLIT_PAUSE_FRAMES
): SpeechBurst[] {
  const toIdx = (ms: number) => Math.floor((ms - timelineOriginMs) / Math.max(1, frameDurationMs));
  const startIdx = Math.max(0, toIdx(startMs));
  const endIdx = Math.min(framesDb.length - 1, toIdx(endMs));

  const bursts: SpeechBurst[] = [];
  let inSpeech = false;
  let burstStartIdx = 0;
  let activeSpeechFrames = 0;
  let quietRun = 0;
  let pauseStartIdx = 0;

  for (let f = startIdx; f <= endIdx; f++) {
    if (framesDb[f] > thresholdDb) {
      if (!inSpeech) {
        inSpeech = true;
        burstStartIdx = f;
        activeSpeechFrames = 0;
      }
      activeSpeechFrames++;
      quietRun = 0;
    } else if (inSpeech) {
      if (quietRun === 0) {
        pauseStartIdx = f;
      }
      quietRun++;
      if (quietRun >= minPauseFrames) {
        const sMs = timelineOriginMs + burstStartIdx * frameDurationMs;
        const eMs = timelineOriginMs + pauseStartIdx * frameDurationMs;
        const silenceEndMs = timelineOriginMs + f * frameDurationMs;
        if (eMs - sMs >= 250 && activeSpeechFrames * frameDurationMs >= 200) {
          bursts.push({
            startMs: sMs,
            endMs: eMs,
            activeSpeechMs: activeSpeechFrames * frameDurationMs,
            silenceEndMs,
          });
        }
        inSpeech = false;
        quietRun = 0;
      }
    }
  }

  if (inSpeech) {
    const sMs = timelineOriginMs + burstStartIdx * frameDurationMs;
    const eMs = quietRun > 0 ? timelineOriginMs + pauseStartIdx * frameDurationMs : timelineOriginMs + endIdx * frameDurationMs;
    if (eMs - sMs >= 250 && activeSpeechFrames * frameDurationMs >= 200) {
      bursts.push({
        startMs: sMs,
        endMs: eMs,
        activeSpeechMs: activeSpeechFrames * frameDurationMs,
        silenceEndMs: timelineOriginMs + endIdx * frameDurationMs,
      });
    }
  }

  return bursts;
}

/**
 * Aligns transcript segments with real acoustic speech intervals from 25ms RMS dB frames:
 * - Splits single segments containing multiple distinct spoken clauses separated by a real pause.
 * - Snaps drifted boundaries and sets accurate `playbackEndMs` so every spoken word is audible
 *   without bleeding into the next phrase.
 */
export function alignSegmentsWithAcousticFrames(
  framesDb: number[],
  frameDurationMs: number,
  timelineOriginMs: number,
  segments: SubtitleSegment[]
): SubtitleSegment[] {
  const toFrameIndex = (ms: number) =>
    Math.floor((ms - timelineOriginMs) / Math.max(1, frameDurationMs));

  const aligned: SubtitleSegment[] = [];
  let cursorMinStartMs = 0;

  for (let index = 0; index < segments.length; index++) {
    const seg = segments[index];
    const nextSeg = segments[index + 1];
    const effectiveStartMs = Math.max(seg.startMs, cursorMinStartMs);

    if (seg.hasWordTimestamps) {
      const decayedEndMs = seg.endMs + 120;
      const playbackEndMs = nextSeg
        ? Math.min(decayedEndMs, Math.max(seg.endMs, nextSeg.startMs - 40))
        : decayedEndMs;
      aligned.push({
        ...seg,
        sentenceIndex: aligned.length,
        startMs: effectiveStartMs,
        endMs: Math.max(effectiveStartMs + 200, seg.endMs),
        playbackEndMs,
        boundaryDetectionMethod: 'word-timestamp',
        confidence: 0.95,
        needsReview: false,
      });
      cursorMinStartMs = nextSeg ? Math.max(effectiveStartMs + 200, nextSeg.startMs) : playbackEndMs;
      continue;
    }

    const nonSpaceLen = seg.text.replace(/\s+/g, '').length;
    const minWindowTailMs = Math.max(seg.endMs + 3200, effectiveStartMs + nonSpaceLen * 95 + 600);
    const thresholdWinStart = Math.max(timelineOriginMs, effectiveStartMs - 400);
    const thresholdWinEnd = nextSeg
      ? Math.max(minWindowTailMs, nextSeg.endMs - 200)
      : minWindowTailMs;
    const thresholdInfo =
      computeAdaptiveSilenceThresholdInfo(
        framesDb,
        frameDurationMs,
        timelineOriginMs,
        thresholdWinStart,
        thresholdWinEnd
      ) ??
      computeAdaptiveSilenceThresholdInfo(
        framesDb,
        frameDurationMs,
        timelineOriginMs,
        timelineOriginMs,
        timelineOriginMs + framesDb.length * frameDurationMs
      );

    if (thresholdInfo === null) {
      const fallbackEndMs = Math.max(effectiveStartMs + 250, seg.endMs) + 500;
      aligned.push({
        ...seg,
        sentenceIndex: aligned.length,
        startMs: effectiveStartMs,
        endMs: Math.max(effectiveStartMs + 250, seg.endMs),
        playbackEndMs: fallbackEndMs,
        boundaryDetectionMethod: 'fallback',
        confidence: 0.4,
        needsReview: true,
      });
      cursorMinStartMs = Math.max(effectiveStartMs + 250, seg.endMs);
      continue;
    }
    const { thresholdDb: silenceThresholdDb, dynamicContrast } = thresholdInfo;

    // Attempt multi-phrase acoustic split ONLY when confidence contrast >= 6dB and real pauses match
    const clauses = splitTextIntoPhraseClauses(seg.text);
    if (clauses.length >= 2 && dynamicContrast >= 6) {
      const splitSearchEndMs = nextSeg
        ? Math.min(seg.endMs + 4200, Math.max(seg.endMs + 2200, nextSeg.endMs + 1200))
        : seg.endMs + 4200;

      const rawBursts = extractAcousticSpeechBursts(
        framesDb,
        frameDurationMs,
        timelineOriginMs,
        Math.max(timelineOriginMs, effectiveStartMs - 100),
        splitSearchEndMs,
        silenceThresholdDb,
        MIN_SPLIT_PAUSE_FRAMES
      );
      const speechBursts = rawBursts.filter(
        (b) => b.endMs - b.startMs >= 450 && b.endMs >= effectiveStartMs + 350
      );

      if (speechBursts.length >= clauses.length) {
        const lastUsedBurst = speechBursts[clauses.length - 1];
        const firstBurst = speechBursts[0];
        const nonSpaceTotal = seg.text.replace(/\s+/g, '').length;
        const firstBurstDuration = firstBurst.endMs - firstBurst.startMs;

        // Verify nextSeg still retains sufficient spoken audio after the last split burst
        let nextSegmentHasOwnAudio = !nextSeg || lastUsedBurst.endMs <= seg.endMs + 450;
        if (nextSeg && !nextSegmentHasOwnAudio) {
          const nextAudioBursts = extractAcousticSpeechBursts(
            framesDb,
            frameDurationMs,
            timelineOriginMs,
            lastUsedBurst.silenceEndMs,
            Math.max(nextSeg.endMs + 2500, lastUsedBurst.silenceEndMs + 2500),
            silenceThresholdDb,
            MIN_SPLIT_PAUSE_FRAMES
          );
          const remainingSpeechMs = nextAudioBursts.reduce(
            (sum, b) => sum + b.activeSpeechMs,
            0
          );
          nextSegmentHasOwnAudio = remainingSpeechMs >= 700;
        }

        const secondBurstHasRealSpeech =
          speechBursts[1] && speechBursts[1].activeSpeechMs >= 500;
        const likelySpansMultipleBursts =
          firstBurstDuration < nonSpaceTotal * 55 ||
          (firstBurst.endMs <= seg.endMs + 350 && Boolean(secondBurstHasRealSpeech));

        if (nextSegmentHasOwnAudio && likelySpansMultipleBursts) {
          let splitCursorStart = effectiveStartMs;
          let burstCursor = 0;
          let lastConsumedBurst = firstBurst;

          for (let c = 0; c < clauses.length; c++) {
            const clauseText = clauses[c];
            const clauseChars = clauseText.replace(/\s+/g, '').length;
            const startBurst = speechBursts[burstCursor];
            const isFirst = c === 0;
            const isLast = c === clauses.length - 1;
            const partStartMs = isFirst
              ? effectiveStartMs
              : Math.max(splitCursorStart, startBurst.startMs - 40);

            const remainingClausesAfter = clauses.length - 1 - c;
            const maxAllowedBurstIdx = speechBursts.length - 1 - remainingClausesAfter;
            const clauseMinEndMs = partStartMs + Math.round(clauseChars * 38);

            let endBurstIdx = burstCursor;
            if (!isLast) {
              while (
                endBurstIdx < maxAllowedBurstIdx &&
                speechBursts[endBurstIdx].endMs < clauseMinEndMs
              ) {
                endBurstIdx++;
              }
            } else {
              // Last clause spans remaining bursts inside the original segment boundary before nextSeg
              const maxLastClauseEndMs = nextSeg
                ? Math.max(seg.endMs + 450, nextSeg.startMs + 250)
                : seg.endMs + 3500;
              while (
                endBurstIdx < maxAllowedBurstIdx &&
                speechBursts[endBurstIdx + 1].endMs <= maxLastClauseEndMs
              ) {
                endBurstIdx++;
              }
            }

            const endBurst = speechBursts[endBurstIdx];
            lastConsumedBurst = endBurst;
            const partEndMs = Math.max(partStartMs + 250, endBurst.endMs);
            const nextBurst = speechBursts[endBurstIdx + 1];
            const partPlaybackEndMs = nextBurst
              ? Math.min(partEndMs + 260, Math.max(partEndMs + 80, nextBurst.startMs - 50))
              : partEndMs + 260;

            const partQuality = scoreAcousticConfidence(
              dynamicContrast,
              clauseChars,
              partEndMs - partStartMs
            );

            aligned.push({
              ...seg,
              id: `${seg.id}-part-${c}`,
              sentenceIndex: aligned.length,
              startMs: partStartMs,
              endMs: partEndMs,
              playbackEndMs: partPlaybackEndMs,
              boundaryDetectionMethod: 'audio-silence',
              confidence: partQuality.confidence,
              needsReview: partQuality.needsReview,
              text: clauseText,
            });

            burstCursor = endBurstIdx + 1;
            splitCursorStart = nextBurst
              ? Math.max(partEndMs + 40, nextBurst.startMs - 40)
              : partPlaybackEndMs;
          }

          const nextRawBurst = rawBursts.find(
            (b) => b.endMs > lastConsumedBurst.endMs + 250 && b.startMs >= lastConsumedBurst.endMs
          );
          cursorMinStartMs = nextRawBurst
            ? Math.max(lastConsumedBurst.endMs + 40, nextRawBurst.startMs - 80)
            : lastConsumedBurst.silenceEndMs - 80;
          continue;
        }
      }
    }

    // Single phrase or contiguous unsplit segment: locate the true phrase-ending silence
    const nonSpaceChars = seg.text.replace(/\s+/g, '').length;
    const minDurationForCharsMs = Math.max(350, Math.round(nonSpaceChars * 45));
    const maxLookaheadMs = 2800;
    const nextNonSpaceChars = nextSeg ? nextSeg.text.replace(/\s+/g, '').length : 0;
    const nextMinDurationMs = nextSeg ? Math.max(400, Math.round(nextNonSpaceChars * 48)) : 0;
    const searchLimitMs = nextSeg
      ? nextSeg.startMs > seg.endMs + 400
        ? Math.min(
            Math.max(seg.endMs + maxLookaheadMs, effectiveStartMs + minDurationForCharsMs + 1000),
            nextSeg.startMs
          )
        : Math.min(
            Math.max(seg.endMs + 3500, effectiveStartMs + Math.max(minDurationForCharsMs + 1500, nonSpaceChars * 90)),
            Math.max(seg.endMs + 1500, nextSeg.endMs + 1500 - nextMinDurationMs)
          )
      : Math.max(
          seg.endMs + maxLookaheadMs,
          effectiveStartMs + Math.max(minDurationForCharsMs + 1500, nonSpaceChars * 90)
        );

    const minSpeechFinishMs = Math.min(
      searchLimitMs - 150,
      Math.max(effectiveStartMs + minDurationForCharsMs, seg.endMs - 250)
    );
    const scanStartIdx = Math.max(0, toFrameIndex(minSpeechFinishMs));
    const searchEndIdx = Math.min(framesDb.length - 1, toFrameIndex(searchLimitMs));

    const findPauseCandidate = (minFrames: number) => {
      let quietRun = 0;
      let pauseStartIdx: number | null = null;
      let nextSpeechStartIdx: number | null = null;
      let seenSpeechInWindow = false;

      for (let f = scanStartIdx; f <= searchEndIdx; f++) {
        const frameTimeMs = timelineOriginMs + f * frameDurationMs;
        const isSpeech = framesDb[f] > silenceThresholdDb;

        if (isSpeech) {
          if (pauseStartIdx !== null && quietRun >= minFrames) {
            nextSpeechStartIdx = f;
            break;
          }
          seenSpeechInWindow = true;
          quietRun = 0;
          pauseStartIdx = null;
        } else {
          if (quietRun === 0) {
            pauseStartIdx = f;
          }
          quietRun++;

          if (
            quietRun >= minFrames &&
            pauseStartIdx !== null &&
            timelineOriginMs + pauseStartIdx * frameDurationMs < seg.endMs - 180 &&
            frameTimeMs < seg.endMs - 50
          ) {
            quietRun = 0;
            pauseStartIdx = null;
          }
        }
      }

      if (
        pauseStartIdx !== null &&
        quietRun >= minFrames &&
        (seenSpeechInWindow || pauseStartIdx > scanStartIdx)
      ) {
        return { pauseStartIdx, nextSpeechStartIdx };
      }
      return null;
    };

    const candidate =
      findPauseCandidate(MIN_PRIMARY_SILENCE_FRAMES) ??
      findPauseCandidate(MIN_FALLBACK_SILENCE_FRAMES);

    if (candidate) {
      const silenceStartMs = timelineOriginMs + candidate.pauseStartIdx * frameDurationMs;
      const nextSpeechStartMs =
        candidate.nextSpeechStartIdx !== null
          ? timelineOriginMs + candidate.nextSpeechStartIdx * frameDurationMs
          : undefined;

      let playbackEndMs = silenceStartMs + 280;
      if (typeof nextSpeechStartMs === 'number') {
        playbackEndMs = Math.min(playbackEndMs, Math.max(silenceStartMs + 100, nextSpeechStartMs - 50));
      }
      const alignedEndMs = Math.max(effectiveStartMs + 250, seg.endMs, silenceStartMs);
      playbackEndMs = Math.max(alignedEndMs, Math.min(searchLimitMs, playbackEndMs));
      const quality = scoreAcousticConfidence(
        dynamicContrast,
        nonSpaceChars,
        alignedEndMs - effectiveStartMs
      );

      aligned.push({
        ...seg,
        sentenceIndex: aligned.length,
        startMs: effectiveStartMs,
        endMs: alignedEndMs,
        playbackEndMs,
        boundaryDetectionMethod: 'audio-silence',
        confidence: quality.confidence,
        needsReview: quality.needsReview,
      });

      cursorMinStartMs =
        typeof nextSpeechStartMs === 'number'
          ? Math.max(effectiveStartMs + 250, nextSpeechStartMs - 40)
          : playbackEndMs;
    } else {
      const fallbackEndMs = Math.max(effectiveStartMs + 250, Math.min(searchLimitMs, seg.endMs + 500));
      aligned.push({
        ...seg,
        sentenceIndex: aligned.length,
        startMs: effectiveStartMs,
        endMs: Math.max(effectiveStartMs + 250, seg.endMs),
        playbackEndMs: fallbackEndMs,
        boundaryDetectionMethod: 'fallback',
        confidence: 0.45,
        needsReview: true,
      });
      cursorMinStartMs = Math.max(effectiveStartMs + 250, seg.endMs);
    }
  }

  return aligned;
}

/**
 * Legacy-compatible boundary summary wrapper over `alignSegmentsWithAcousticFrames`.
 */
export function findAcousticSegmentPlaybackEnds(
  framesDb: number[],
  frameDurationMs: number,
  timelineOriginMs: number,
  segments: SubtitleSegment[]
): SegmentBoundaryAnalysis[] {
  const aligned = alignSegmentsWithAcousticFrames(
    framesDb,
    frameDurationMs,
    timelineOriginMs,
    segments
  );
  return aligned.map((seg) => ({
    id: seg.id,
    originalEndMs: seg.endMs,
    playbackEndMs: seg.playbackEndMs ?? seg.endMs + 500,
    detectionMethod: seg.boundaryDetectionMethod ?? 'fallback',
    confidence: seg.confidence ?? 0.5,
    needsReview: Boolean(seg.needsReview),
  }));
}

export interface FfmpegAvailabilityStatus {
  available: boolean;
  binaryPath: string;
  error?: string;
}

export class AudioExtractionService {
  private binaryPath: string;
  private cachedAvailability: FfmpegAvailabilityStatus | null = null;

  constructor(binaryPathOverride?: string) {
    this.binaryPath =
      binaryPathOverride || config.ffmpegPath || (ffmpegPath as unknown as string) || 'ffmpeg';
  }

  /**
   * Verifies FFmpeg binary presence and execution permissions cleanly.
   */
  public async checkAvailability(): Promise<FfmpegAvailabilityStatus> {
    if (this.cachedAvailability) {
      return this.cachedAvailability;
    }

    try {
      await execFileAsync(this.binaryPath, ['-version'], {
        timeout: 5000,
        maxBuffer: 1024 * 1024,
      });
      this.cachedAvailability = { available: true, binaryPath: this.binaryPath };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      this.cachedAvailability = {
        available: false,
        binaryPath: this.binaryPath,
        error: `FFMPEG_UNAVAILABLE: ${message}`,
      };
    }

    return this.cachedAvailability;
  }

  /**
   * Probes video file to inspect streams, check corruption, and verify an audio track exists.
   */
  public async probeMedia(videoPath: string): Promise<{ hasAudio: boolean; durationSeconds: number }> {
    if (!fs.existsSync(videoPath)) {
      throw new Error(`FILE_NOT_FOUND: Video file does not exist at ${videoPath}`);
    }

    try {
      let output = '';
      let spawnErrorCode = '';

      await execFileAsync(this.binaryPath, ['-i', videoPath], {
        timeout: FFMPEG_TIMEOUT_MS,
        maxBuffer: FFMPEG_MAX_BUFFER_BYTES,
      }).then(
        (res) => {
          output = res.stderr || '';
        },
        (err: NodeJS.ErrnoException & { stderr?: string }) => {
          spawnErrorCode = err?.code || '';
          output = err?.stderr || '';
          if (spawnErrorCode === 'ENOENT' || spawnErrorCode === 'EACCES') {
            throw new Error(
              `FFMPEG_UNAVAILABLE: FFmpeg binary is not accessible on the server (${spawnErrorCode}).`
            );
          }
        }
      );

      const hasAnyStream = /Stream #\d+:\d+/.test(output);
      const isCorruptContainer =
        /Invalid data found when processing input|moov atom not found|Error opening input/i.test(
          output
        );
      if (isCorruptContainer || !hasAnyStream) {
        throw new Error(
          'INVALID_MEDIA_FILE: Uploaded file is corrupted, truncated, or not a valid video container.'
        );
      }

      const hasAudio = /Stream #\d+:\d+(?:\[[^\]]+\])?(?:\([^)]+\))?: Audio:/.test(output);

      let durationSeconds = 0;
      const durationMatch = /Duration:\s*(\d{2}):(\d{2}):(\d{2}\.\d+)/.exec(output);
      if (durationMatch) {
        const hours = parseFloat(durationMatch[1]);
        const minutes = parseFloat(durationMatch[2]);
        const seconds = parseFloat(durationMatch[3]);
        durationSeconds = hours * 3600 + minutes * 60 + seconds;
      }

      return { hasAudio, durationSeconds };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      if (
        message.includes('FFMPEG_UNAVAILABLE') ||
        message.includes('INVALID_MEDIA_FILE')
      ) {
        throw err;
      }
      throw new Error(`MEDIA_PROBE_ERROR: Failed to inspect video file: ${message}`);
    }
  }

  /**
   * Measures audio signal volume using FFmpeg volumedetect filter to reject silent audio tracks.
   */
  public async detectAudioVolume(
    audioPath: string
  ): Promise<{ meanVolumeDb: number | null; maxVolumeDb: number | null }> {
    const nullTarget = process.platform === 'win32' ? 'NUL' : '/dev/null';
    const { stderr } = await execFileAsync(
      this.binaryPath,
      ['-i', audioPath, '-af', 'volumedetect', '-f', 'null', nullTarget],
      {
        timeout: FFMPEG_TIMEOUT_MS,
        maxBuffer: FFMPEG_MAX_BUFFER_BYTES,
      }
    ).catch((err) => {
      return err as { stdout: string; stderr: string };
    });

    const output = stderr || '';
    const meanMatch = /mean_volume:\s*(-?\d+(?:\.\d+)?|-inf)\s*dB/.exec(output);
    const maxMatch = /max_volume:\s*(-?\d+(?:\.\d+)?|-inf)\s*dB/.exec(output);

    const parseDb = (raw?: string): number | null => {
      if (!raw) return null;
      if (raw === '-inf') return -Infinity;
      const parsed = parseFloat(raw);
      return Number.isFinite(parsed) ? parsed : null;
    };

    return {
      meanVolumeDb: parseDb(meanMatch?.[1]),
      maxVolumeDb: parseDb(maxMatch?.[1]),
    };
  }

  /**
   * Extracts the original audio track from the video into an optimized 16kHz mono MP3 file.
   * Preserves sample-accurate A/V alignment when a range (startSec, endSec) is requested
   * and validates that the extracted audio is neither empty nor silent.
   */
  public async extractAudio(
    videoPath: string,
    outputDirectory?: string,
    range?: AudioRangeOptions
  ): Promise<AudioExtractionResult> {
    const { hasAudio, durationSeconds } = await this.probeMedia(videoPath);

    if (!hasAudio) {
      throw new Error(
        'NO_AUDIO_STREAM: The uploaded video does not contain an audio track. Please upload a video with spoken audio.'
      );
    }

    const outDir = outputDirectory || path.dirname(videoPath);
    if (!fs.existsSync(outDir)) {
      fs.mkdirSync(outDir, { recursive: true });
    }

    const baseName = path.basename(videoPath, path.extname(videoPath));
    const audioPath = path.join(outDir, `${baseName}_audio_${Date.now()}.mp3`);

    const encodeAtBitrate = async (bitrate: string): Promise<void> => {
      const ffmpegArgs: string[] = ['-i', videoPath];

      // Place -ss after -i for sample-accurate trimming so 0.00s in audio matches exact startSec in video
      if (range && typeof range.startSec === 'number' && range.startSec > 0) {
        ffmpegArgs.push('-ss', String(range.startSec));
      }

      if (
        range &&
        typeof range.endSec === 'number' &&
        typeof range.startSec === 'number' &&
        range.endSec > range.startSec
      ) {
        const clipDuration = range.endSec - range.startSec;
        ffmpegArgs.push('-t', String(clipDuration));
      }

      ffmpegArgs.push(
        '-vn',
        '-acodec',
        'libmp3lame',
        '-ar',
        '16000',
        '-ac',
        '1',
        '-b:a',
        bitrate,
        audioPath,
        '-y'
      );

      await execFileAsync(this.binaryPath, ffmpegArgs, {
        timeout: FFMPEG_TIMEOUT_MS,
        maxBuffer: FFMPEG_MAX_BUFFER_BYTES,
      });
    };

    try {
      await encodeAtBitrate('64k');

      // Re-encode at 32k mono if > 24MB to stay safely within Whisper's 25MB payload limit
      if (fs.existsSync(audioPath) && fs.statSync(audioPath).size > 24 * 1024 * 1024) {
        await encodeAtBitrate('32k');
      }

      if (!fs.existsSync(audioPath) || fs.statSync(audioPath).size === 0) {
        throw new Error('Audio extraction generated an empty file.');
      }

      const { meanVolumeDb, maxVolumeDb } = await this.detectAudioVolume(audioPath);
      if (maxVolumeDb !== null && (maxVolumeDb === -Infinity || maxVolumeDb < -65)) {
        if (fs.existsSync(audioPath)) {
          fs.unlinkSync(audioPath);
        }
        throw new Error(
          'SILENT_AUDIO_STREAM: The extracted audio track is silent and contains no audible speech.'
        );
      }

      const effectiveDuration =
        range && typeof range.endSec === 'number' && typeof range.startSec === 'number'
          ? Math.max(0.5, range.endSec - range.startSec)
          : durationSeconds;

      return {
        audioPath,
        hasAudio: true,
        durationSeconds: effectiveDuration,
        sourceDurationSeconds: durationSeconds,
        meanVolumeDb,
        maxVolumeDb,
      };
    } catch (err: unknown) {
      if (fs.existsSync(audioPath)) {
        try {
          fs.unlinkSync(audioPath);
        } catch {
          // ignore cleanup failure
        }
      }
      const message = err instanceof Error ? err.message : String(err);
      if (
        message.includes('SILENT_AUDIO_STREAM') ||
        message.includes('NO_AUDIO_STREAM') ||
        message.includes('INVALID_MEDIA_FILE') ||
        message.includes('FFMPEG_UNAVAILABLE')
      ) {
        throw err;
      }
      throw new Error(`AUDIO_EXTRACTION_FAILED: Failed to extract audio track: ${message}`);
    }
  }

  private async decodePcmFramesDb(
    mediaPath: string,
    fromMs: number,
    toMs: number
  ): Promise<number[]> {
    const startSec = Math.max(0, fromMs) / 1000;
    const durationSec = Math.max(0.5, (toMs - Math.max(0, fromMs)) / 1000);

    const args: string[] = ['-hide_banner', '-loglevel', 'error'];
    if (startSec > 0) {
      args.push('-ss', startSec.toFixed(3));
    }
    args.push(
      '-t',
      durationSec.toFixed(3),
      '-i',
      mediaPath,
      '-ac',
      '1',
      '-ar',
      '16000',
      '-f',
      's16le',
      '-'
    );

    const pcmBuffer = await new Promise<Buffer>((resolve, reject) => {
      execFile(
        this.binaryPath,
        args,
        { encoding: 'buffer', timeout: 60_000, maxBuffer: 64 * 1024 * 1024 },
        (err, stdout) => {
          if (err) {
            reject(err);
            return;
          }
          resolve(stdout);
        }
      );
    });

    const samplesPerFrame = (16000 * FRAME_DURATION_MS) / 1000; // 400 samples
    const bytesPerFrame = samplesPerFrame * 2;
    const framesDb: number[] = [];

    for (let offset = 0; offset + bytesPerFrame <= pcmBuffer.length; offset += bytesPerFrame) {
      let sumSq = 0;
      for (let j = 0; j < samplesPerFrame; j++) {
        const sample = pcmBuffer.readInt16LE(offset + j * 2) / 32768;
        sumSq += sample * sample;
      }
      const rms = Math.sqrt(sumSq / samplesPerFrame);
      framesDb.push(rms > 1e-6 ? 20 * Math.log10(rms) : -96);
    }

    return framesDb;
  }

  /**
   * Decodes PCM RMS frames from an audio/video file to split multi-phrase segments
   * at real pauses and align each segment's playable audio interval with its text.
   */
  public async alignAndSplitSegments(
    mediaPath: string,
    segments: SubtitleSegment[],
    timelineOffsetMs = 0
  ): Promise<SubtitleSegment[]> {
    if (!fs.existsSync(mediaPath) || segments.length === 0) {
      return segments.map((s, idx) => ({
        ...s,
        sentenceIndex: idx,
        playbackEndMs: s.playbackEndMs ?? s.endMs + 500,
        boundaryDetectionMethod: s.boundaryDetectionMethod ?? 'fallback',
      }));
    }

    const minStartMs = Math.max(0, Math.min(...segments.map((s) => s.startMs - timelineOffsetMs)) - 500);
    const maxEndMs = Math.max(
      ...segments.map((s) => {
        const chars = s.text.replace(/\s+/g, '').length;
        return Math.max(s.endMs - timelineOffsetMs + 3600, s.startMs - timelineOffsetMs + chars * 95 + 1500);
      })
    );
    const framesDb = await this.decodePcmFramesDb(mediaPath, minStartMs, maxEndMs);

    return alignSegmentsWithAcousticFrames(
      framesDb,
      FRAME_DURATION_MS,
      minStartMs + timelineOffsetMs,
      segments
    );
  }

  /**
   * Decodes PCM RMS frames from an audio/video file around transcript segments
   * to detect acoustic speech-end boundaries.
   */
  public async analyzeSegmentBoundaries(
    mediaPath: string,
    segments: SubtitleSegment[],
    timelineOffsetMs = 0
  ): Promise<SegmentBoundaryAnalysis[]> {
    const aligned = await this.alignAndSplitSegments(mediaPath, segments, timelineOffsetMs);
    return aligned.map((seg) => ({
      id: seg.id,
      originalEndMs: seg.endMs,
      playbackEndMs: seg.playbackEndMs ?? seg.endMs + 500,
      detectionMethod: seg.boundaryDetectionMethod ?? 'fallback',
      confidence: seg.confidence ?? 0.5,
      needsReview: Boolean(seg.needsReview),
    }));
  }
}

export const audioExtractionService = new AudioExtractionService();
