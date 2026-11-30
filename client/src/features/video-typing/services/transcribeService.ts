/**
 * VocaLearn — Client Transcribe Service
 * Communicates with backend endpoints for video upload, audio extraction,
 * Whisper speech-to-text recognition, and temporary asset lifecycle management.
 */

import type { TranscriptSegment } from '../types';

export interface TranscribeStatusResponse {
  success: boolean;
  asr: {
    activeProvider: string;
    isOpenAiConfigured: boolean;
    isGroqConfigured: boolean;
  };
  limits: {
    maxUploadSizeMb: number;
    supportedFormats: string[];
  };
}

export interface TranscribeUploadResponse {
  success: boolean;
  videoId: string;
  videoUrl: string;
  title: string;
  language: string;
  provider: string;
  durationMs: number;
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

export class TranscribeService {
  /**
   * Diagnostic check of backend speech recognition status & limits
   */
  public async getStatus(): Promise<TranscribeStatusResponse> {
    const res = await fetch('/api/transcribe/status');
    if (!res.ok) {
      throw new Error(`Failed to fetch ASR service status: HTTP ${res.status}`);
    }
    return res.json();
  }

  /**
   * Uploads video file and triggers backend audio extraction & Whisper speech-to-text
   */
  public uploadAndTranscribe(
    file: File,
    options: UploadOptions = {}
  ): {
    promise: Promise<TranscribeUploadResponse>;
    cancel: () => void;
  } {
    let xhr: XMLHttpRequest | null = new XMLHttpRequest();

    const cancel = () => {
      if (xhr) {
        xhr.abort();
        xhr = null;
      }
    };

    const promise = new Promise<TranscribeUploadResponse>((resolve, reject) => {
      if (!xhr) {
        return reject(new Error('Upload was cancelled.'));
      }

      const formData = new FormData();
      formData.append('video', file);
      if (options.title) {
        formData.append('title', options.title);
      }
      if (options.language) {
        formData.append('language', options.language);
      }
      if (typeof options.startSec === 'number') {
        formData.append('startSec', String(options.startSec));
      }
      if (typeof options.endSec === 'number') {
        formData.append('endSec', String(options.endSec));
      }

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

          if (status >= 200 && status < 300 && json.success) {
            resolve(json as TranscribeUploadResponse);
          } else {
            const rawError = json.error || xhr.statusText || 'Upload or transcription failed.';
            if (rawError.includes('NO_AUDIO_STREAM')) {
              reject(
                new Error(
                  'No audio track was detected in this video. Please upload a video with audible English speech.'
                )
              );
            } else if (rawError.includes('INVALID_FILE_TYPE')) {
              reject(
                new Error('Unsupported video format. Please upload an MP4, WebM, or MOV video.')
              );
            } else {
              reject(new Error(rawError));
            }
          }
        } catch {
          reject(new Error(`Server response error (HTTP ${status}): ${xhr.responseText}`));
        }
      };

      xhr.onerror = () => {
        reject(
          new Error('Network error during video upload. Please check your internet connection and backend status.')
        );
      };

      xhr.onabort = () => {
        reject(new Error('Video upload was cancelled by user.'));
      };

      if (options.onStageChange) {
        options.onStageChange('uploading');
      }

      xhr.open('POST', '/api/transcribe/upload');
      xhr.send(formData);
    });

    return { promise, cancel };
  }

  /**
   * Cleanup uploaded temporary video on backend when session completes
   */
  public async cleanup(videoId: string): Promise<void> {
    try {
      await fetch(`/api/transcribe/cleanup/${encodeURIComponent(videoId)}`, {
        method: 'DELETE',
      });
    } catch {
      // Best-effort cleanup, ignore network errors
    }
  }
}

export const transcribeService = new TranscribeService();

