/**
 * VocaLearn — Client Transcribe Service
 * Communicates with backend endpoints for two-stage video upload + FFmpeg audio extraction,
 * real Speech-to-Text recognition, explicit timeout/error handling, and file cleanup.
 */

import type { BoundaryDetectionMethod, TranscriptSegment } from '../types';
import { resolveApiUrl } from '../../../services/api';

export interface AnalyzedSegmentBoundary {
  id: string;
  originalEndMs: number;
  playbackEndMs: number;
  detectionMethod: BoundaryDetectionMethod;
  silenceStartMs?: number;
  nextSpeechStartMs?: number;
}

export const KNOWN_PLACEHOLDER_SENTENCES = [
  'Welcome to this video learning session on English listening and typing practice.',
  'Active listening enables you to comprehend natural conversational rhythm and tone.',
  'Typing what you hear strengthens vocabulary retention and syntactic accuracy.',
  'Practice every sentence carefully to maximize both speed and precision.',
];

export function hasPlaceholderTranscript(segments: TranscriptSegment[]): boolean {
  return segments.some((seg) =>
    KNOWN_PLACEHOLDER_SENTENCES.includes(seg.text.trim())
  );
}

export interface TranscribeStatusResponse {
  success: boolean;
  asr: {
    configured?: boolean;
    activeProvider: string | null;
    model?: string | null;
    isGeminiConfigured?: boolean;
    isOpenAiConfigured: boolean;
    isGroqConfigured: boolean;
    missingEnvVars?: string[];
  };
  limits: {
    maxUploadSizeMb: number;
    supportedFormats: string[];
  };
}

export interface ExtractAudioResponse {
  success: boolean;
  videoId: string;
  videoUrl: string;
  deleteToken?: string;
  audioId: string;
  title: string;
  durationMs: number;
  sourceDurationSeconds?: number;
  clipStartMs?: number;
  clipEndMs?: number;
  audioBytes?: number;
}

export interface TranscribeUploadResponse {
  success: boolean;
  videoId: string;
  videoUrl: string;
  deleteToken?: string;
  title: string;
  language: string;
  provider: string;
  model?: string;
  durationMs: number;
  clipStartMs?: number;
  clipEndMs?: number;
  rawText: string;
  segments: TranscriptSegment[];
  clips?: Array<{
    id: string;
    title: string;
    clipStartMs: number;
    clipEndMs: number;
    durationMs: number;
    segments: TranscriptSegment[];
    estimatedMinutes: number;
  }>;
}

export interface UploadOptions {
  title?: string;
  language?: string;
  startSec?: number;
  endSec?: number;
  onProgress?: (percent: number) => void;
  onStageChange?: (stage: 'uploading' | 'extracting' | 'transcribing') => void;
}

const EXTRACT_TIMEOUT_MS = 180_000;
const RECOGNIZE_TIMEOUT_MS = 135_000;

function formatUploadError(rawError: string): string {
  if (rawError.includes('ASR_NOT_CONFIGURED')) {
    return 'Speech-to-text is not configured on the backend server. Add GEMINI_API_KEY, OPENAI_API_KEY, or GROQ_API_KEY to server/.env and restart the backend.';
  }
  if (rawError.includes('NO_AUDIO_STREAM')) {
    return 'No audio track was detected in this video. Please upload a video with audible English speech.';
  }
  if (rawError.includes('SILENT_AUDIO_STREAM')) {
    return 'The extracted audio track is silent and contains no audible speech. Please upload a video with spoken dialogue.';
  }
  if (rawError.includes('EMPTY_TRANSCRIPT')) {
    return 'No spoken dialogue could be recognized in the extracted audio track.';
  }
  if (rawError.includes('GEMINI_ASR_TIMEOUT')) {
    return 'Speech recognition timed out after 90 seconds. Please try selecting a shorter clip range or retry.';
  }
  if (rawError.includes('AUDIO_TOO_LARGE')) {
    return 'Extracted audio exceeds the size limit. Enable Short Clip Selection to transcribe a shorter section.';
  }
  if (rawError.includes('INVALID_MEDIA_FILE')) {
    return 'The uploaded file appears corrupted or unreadable. Please upload a valid MP4, WebM, MOV, or MKV video.';
  }
  if (rawError.includes('FFMPEG_UNAVAILABLE')) {
    return 'Video processing engine (FFmpeg) is currently unavailable on the server.';
  }
  if (rawError.includes('GEMINI_RATE_LIMIT') || rawError.includes('RATE_LIMITED')) {
    return 'Too many transcription requests right now. Please wait a moment and try again.';
  }
  if (rawError.includes('EMPTY_FILE')) {
    return 'The selected video file is empty (0 bytes).';
  }
  if (rawError.includes('UPLOAD_EXPIRED') || rawError.includes('AUDIO_NOT_FOUND')) {
    return 'UPLOAD_EXPIRED: Your temporary uploaded video/audio expired or is no longer available. Please re-upload your video to continue.';
  }
  if (rawError.includes('INVALID_FILE_TYPE')) {
    return 'Unsupported video format. Please upload an MP4, WebM, MOV, or MKV video.';
  }
  return rawError;
}

export function extractUploadedVideoId(videoIdOrUrl: string): string | null {
  if (!videoIdOrUrl || typeof videoIdOrUrl !== 'string') return null;
  const cleaned = videoIdOrUrl.split('?')[0].trim();
  if (!cleaned) return null;
  if (cleaned.startsWith('/api/transcribe/video/')) {
    const id = cleaned.slice('/api/transcribe/video/'.length).trim();
    return id && !id.includes('/') && !id.includes('\\') ? id : null;
  }
  if (!cleaned.includes('/') && !cleaned.includes('\\') && !cleaned.startsWith('blob:')) {
    return cleaned;
  }
  return null;
}

export class TranscribeService {
  /**
   * Diagnostic check of backend speech recognition status & limits
   */
  public async getStatus(): Promise<TranscribeStatusResponse> {
    const res = await fetch(resolveApiUrl('/transcribe/status'));
    if (!res.ok) {
      throw new Error(`Failed to fetch ASR service status: HTTP ${res.status}`);
    }
    return res.json();
  }

  /**
   * Stage 1: Upload video file and extract audible track via FFmpeg without starting ASR yet.
   * Allows guest visitors to upload a video cleanly and pause at the Auth Gate before transcription.
   */
  public uploadAndExtractVideo(
    file: File,
    options: UploadOptions = {}
  ): {
    promise: Promise<ExtractAudioResponse>;
    cancel: () => void;
  } {
    let xhr: XMLHttpRequest | null = new XMLHttpRequest();
    let isCancelled = false;

    const cancel = () => {
      isCancelled = true;
      if (xhr) {
        xhr.abort();
        xhr = null;
      }
    };

    const promise = new Promise<ExtractAudioResponse>((resolve, reject) => {
      if (!xhr || isCancelled) {
        return reject(new Error('Video upload was cancelled by user.'));
      }

      const formData = new FormData();
      formData.append('video', file);
      if (options.title) {
        formData.append('title', options.title);
      }
      if (typeof options.startSec === 'number') {
        formData.append('startSec', String(options.startSec));
      }
      if (typeof options.endSec === 'number') {
        formData.append('endSec', String(options.endSec));
      }

      xhr.timeout = EXTRACT_TIMEOUT_MS;

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && options.onProgress) {
          const percent = Math.min(100, Math.round((e.loaded / e.total) * 100));
          options.onProgress(percent);

          if (percent >= 100 && options.onStageChange) {
            options.onStageChange('extracting');
          }
        }
      };

      xhr.onload = () => {
        if (!xhr) return;
        const status = xhr.status;
        try {
          const json = JSON.parse(xhr.responseText);
          if (status >= 200 && status < 300 && json.success && json.audioId) {
            resolve(json as ExtractAudioResponse);
          } else {
            const rawError =
              json.error || json.message || xhr.statusText || 'Audio extraction failed.';
            reject(new Error(formatUploadError(rawError)));
          }
        } catch {
          reject(new Error(`Server response error (HTTP ${status}): ${xhr.responseText}`));
        }
      };

      xhr.ontimeout = () => {
        reject(new Error('Video upload or FFmpeg audio extraction timed out.'));
      };

      xhr.onerror = () => {
        reject(
          new Error(
            'Network error during video upload. Please check your internet connection and backend status.'
          )
        );
      };

      xhr.onabort = () => {
        reject(new Error('Video upload was cancelled by user.'));
      };

      if (options.onStageChange) {
        options.onStageChange('uploading');
      }

      xhr.open('POST', resolveApiUrl('/transcribe/extract'));
      xhr.send(formData);
    });

    return { promise, cancel };
  }

  /**
   * Stage 2: Transcribe an already-uploaded and FFmpeg-extracted audio track without re-uploading.
   */
  public transcribeExtractedAudio(
    extracted: ExtractAudioResponse,
    options: Pick<UploadOptions, 'title' | 'language' | 'startSec' | 'endSec' | 'onStageChange'> = {}
  ): {
    promise: Promise<TranscribeUploadResponse>;
    cancel: () => void;
  } {
    let recognizeAbortController: AbortController | null = new AbortController();
    let isCancelled = false;

    const cancel = () => {
      isCancelled = true;
      if (recognizeAbortController) {
        recognizeAbortController.abort();
        recognizeAbortController = null;
      }
    };

    const run = async (): Promise<TranscribeUploadResponse> => {
      if (isCancelled || !recognizeAbortController) {
        throw new Error('Video upload was cancelled by user.');
      }

      if (options.onStageChange) {
        options.onStageChange('transcribing');
      }

      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        recognizeAbortController?.abort();
      }, RECOGNIZE_TIMEOUT_MS);

      try {
        const res = await fetch(resolveApiUrl('/transcribe/recognize'), {
          method: 'POST',
          signal: recognizeAbortController.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            videoId: extracted.videoId,
            audioId: extracted.audioId,
            title: extracted.title || options.title,
            language: options.language,
            startSec: options.startSec,
            endSec: options.endSec,
            sourceDurationSeconds: extracted.sourceDurationSeconds,
          }),
        });

        const rawText = await res.text();
        let json: Record<string, unknown>;
        try {
          json = JSON.parse(rawText) as Record<string, unknown>;
        } catch {
          throw new Error(`Speech-to-text server error (HTTP ${res.status}): ${rawText}`);
        }

        if (!res.ok || !json.success) {
          const rawError = String(
            json.error || json.message || res.statusText || 'Speech-to-text failed.'
          );
          throw new Error(formatUploadError(rawError));
        }

        const payload = json as unknown as TranscribeUploadResponse;
        if (!Array.isArray(payload.segments) || payload.segments.length === 0) {
          throw new Error('Speech recognition returned an empty transcript.');
        }
        if (hasPlaceholderTranscript(payload.segments)) {
          throw new Error(
            'Rejected placeholder mock transcript. Real speech-to-text output is required.'
          );
        }

        return payload;
      } catch (err: unknown) {
        if (timedOut) {
          throw new Error(
            'Speech recognition timed out waiting for the AI model response. Please try again or choose a shorter clip.'
          );
        }
        if (isCancelled) {
          throw new Error('Video upload was cancelled by user.');
        }
        throw err;
      } finally {
        clearTimeout(timer);
        recognizeAbortController = null;
      }
    };

    return { promise: run(), cancel };
  }

  /**
   * Two-stage video upload + FFmpeg extraction followed by real Speech-to-Text recognition.
   * Transitions to 'transcribing' ONLY after FFmpeg extraction completes successfully.
   */
  public uploadAndTranscribe(
    file: File,
    options: UploadOptions = {}
  ): {
    promise: Promise<TranscribeUploadResponse>;
    cancel: () => void;
  } {
    let cancelCurrent: (() => void) | null = null;
    let cancelled = false;

    const extractStage = this.uploadAndExtractVideo(file, options);
    cancelCurrent = extractStage.cancel;

    const promise = extractStage.promise.then((extracted) => {
      if (cancelled) {
        throw new Error('Video upload was cancelled by user.');
      }
      const recognizeStage = this.transcribeExtractedAudio(extracted, options);
      cancelCurrent = recognizeStage.cancel;
      return recognizeStage.promise;
    });

    const cancel = () => {
      cancelled = true;
      cancelCurrent?.();
    };

    return { promise, cancel };
  }

  /**
   * Analyzes an uploaded video's original audio track around segment boundaries to align/split
   * segments cleanly with spoken phrase pauses.
   */
  public async analyzeBoundaries(
    videoUrl: string,
    segments: TranscriptSegment[]
  ): Promise<{ segments: TranscriptSegment[]; boundaries: AnalyzedSegmentBoundary[] }> {
    try {
      const res = await fetch(resolveApiUrl('/transcribe/boundaries'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoUrl, segments }),
      });
      if (!res.ok) return { segments: [], boundaries: [] };
      const data = (await res.json()) as {
        success?: boolean;
        segments?: TranscriptSegment[];
        boundaries?: AnalyzedSegmentBoundary[];
      };
      return {
        segments: Array.isArray(data.segments) ? data.segments : [],
        boundaries: Array.isArray(data.boundaries) ? data.boundaries : [],
      };
    } catch {
      return { segments: [], boundaries: [] };
    }
  }

  /**
   * Deletes a user-uploaded video and its temporary server files.
   * Throws an explicit error if the server reports failure so the UI retains the card.
   */
  public async deleteUploadedVideo(videoIdOrUrl: string, deleteToken?: string): Promise<void> {
    const videoId = extractUploadedVideoId(videoIdOrUrl);
    if (!videoId) {
      throw new Error('Invalid uploaded video identifier for deletion.');
    }

    const headers: Record<string, string> = {};
    if (deleteToken) {
      headers['x-upload-delete-token'] = deleteToken;
    }

    const res = await fetch(resolveApiUrl(`/transcribe/video/${encodeURIComponent(videoId)}`), {
      method: 'DELETE',
      headers,
    });

    let json: { success?: boolean; error?: string } | null = null;
    try {
      json = (await res.json()) as { success?: boolean; error?: string };
    } catch {
      json = null;
    }

    if (!res.ok || json?.success === false) {
      throw new Error(
        json?.error || `Failed to delete video from server (HTTP ${res.status}).`
      );
    }
  }

  /**
   * Cleanup uploaded temporary video on backend when session completes
   */
  public async cleanup(videoId: string, deleteToken?: string): Promise<void> {
    try {
      const headers: Record<string, string> = {};
      if (deleteToken) {
        headers['x-upload-delete-token'] = deleteToken;
      }
      await fetch(resolveApiUrl(`/transcribe/cleanup/${encodeURIComponent(videoId)}`), {
        method: 'DELETE',
        ...(deleteToken ? { headers } : {}),
      });
    } catch {
      // Best-effort cleanup, ignore network errors
    }
  }
}

export const transcribeService = new TranscribeService();
