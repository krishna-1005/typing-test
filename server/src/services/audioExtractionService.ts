/**
 * VocaLearn — Backend Audio Extraction Service
 * Uses standalone cross-platform FFmpeg to detect audio tracks and extract audio for ASR.
 */

import { execFile } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import fs from 'fs';
import ffmpegPath from 'ffmpeg-static';

const execFileAsync = promisify(execFile);

export interface AudioRangeOptions {
  startSec?: number;
  endSec?: number;
}

export interface AudioExtractionResult {
  audioPath: string;
  hasAudio: boolean;
  durationSeconds: number;
}

export class AudioExtractionService {
  private binaryPath: string;

  constructor() {
    this.binaryPath = (ffmpegPath as unknown as string) || 'ffmpeg';
  }

  /**
   * Probes video file to inspect streams and check if audio track exists.
   */
  public async probeMedia(videoPath: string): Promise<{ hasAudio: boolean; durationSeconds: number }> {
    if (!fs.existsSync(videoPath)) {
      throw new Error(`FILE_NOT_FOUND: Video file does not exist at ${videoPath}`);
    }

    try {
      // Run ffmpeg -i to inspect media information (ffmpeg outputs stream info to stderr with exit code 1)
      const { stderr } = await execFileAsync(this.binaryPath, ['-i', videoPath]).catch((err) => {
        // FFmpeg exits with 1 when no output file is provided; stdout/stderr still contains file metadata
        return err as { stdout: string; stderr: string };
      });

      const output = stderr || '';
      const hasAudio = /Stream #\d+:\d+(?:\[[^\]]+\])?(?:\([^)]+\))?: Audio:/.test(output);

      // Extract duration (Duration: 00:00:10.50)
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
      throw new Error(`MEDIA_PROBE_ERROR: Failed to inspect video file: ${message}`);
    }
  }

  /**
   * Extracts the audio track from the video into an optimized MP3 file (16kHz mono).
   * Supports optional range trimming (startSec, endSec) for focused short clip practice.
   */
  public async extractAudio(
    videoPath: string,
    outputDirectory?: string,
    range?: AudioRangeOptions
  ): Promise<AudioExtractionResult> {
    const { hasAudio, durationSeconds } = await this.probeMedia(videoPath);

    if (!hasAudio) {
      throw new Error('NO_AUDIO_STREAM: The uploaded video does not contain an audio track. Please upload a video with spoken audio.');
    }

    const outDir = outputDirectory || path.dirname(videoPath);
    if (!fs.existsSync(outDir)) {
      fs.mkdirSync(outDir, { recursive: true });
    }

    const baseName = path.basename(videoPath, path.extname(videoPath));
    const audioPath = path.join(outDir, `${baseName}_audio_${Date.now()}.mp3`);

    try {
      const ffmpegArgs: string[] = [];

      // If trimming to a specific clip range
      if (range && typeof range.startSec === 'number' && range.startSec > 0) {
        ffmpegArgs.push('-ss', String(range.startSec));
      }

      ffmpegArgs.push('-i', videoPath);

      if (range && typeof range.endSec === 'number' && typeof range.startSec === 'number' && range.endSec > range.startSec) {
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
        '128k',
        audioPath,
        '-y'
      );

      await execFileAsync(this.binaryPath, ffmpegArgs);

      if (!fs.existsSync(audioPath) || fs.statSync(audioPath).size === 0) {
        throw new Error('Audio extraction generated an empty file.');
      }

      const effectiveDuration =
        range && range.endSec && range.startSec !== undefined
          ? Math.max(1, range.endSec - range.startSec)
          : durationSeconds;

      return {
        audioPath,
        hasAudio: true,
        durationSeconds: effectiveDuration,
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      throw new Error(`AUDIO_EXTRACTION_FAILED: Failed to extract audio track: ${message}`);
    }
  }
}

export const audioExtractionService = new AudioExtractionService();

