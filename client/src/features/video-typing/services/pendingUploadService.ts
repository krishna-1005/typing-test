/**
 * VocaLearn — Session-Scoped Pending Upload Store
 * Preserves an unauthenticated visitor's successfully uploaded & FFmpeg-extracted clip reference
 * across login/register route transitions without storing passwords, Firebase tokens, or binary video files.
 */

import type {
  AnimeThemeTag,
  AudioLanguage,
  LessonDifficulty,
  TranscriptLanguage,
  VideoLessonCategory,
} from '../types';
import type { ExtractAudioResponse } from './transcribeService';

export const PENDING_UPLOAD_SESSION_KEY = 'vocalearn_pending_upload_v1';

export type PendingUploadStatus = 'awaiting_auth' | 'transcribing';

export interface PendingUploadFormMetadata {
  title: string;
  contentTitle: string;
  releaseYear: string;
  description: string;
  category: VideoLessonCategory;
  animeTitle: string;
  animeTheme: AnimeThemeTag;
  difficulty: LessonDifficulty;
  audioLanguage: AudioLanguage;
  transcriptLanguage: TranscriptLanguage;
  language: string;
  useClipRange: boolean;
  clipStartSec: number;
  clipEndSec: number;
}

export interface PendingUploadRecord {
  pendingId: string;
  fileName: string;
  fileSizeBytes: number;
  extracted: ExtractAudioResponse;
  formMetadata: PendingUploadFormMetadata;
  status: PendingUploadStatus;
  createdAt: string;
}

let inMemoryPendingUpload: PendingUploadRecord | null = null;

function getSafeSessionStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function syncToSessionStorage(record: PendingUploadRecord | null): void {
  const storage = getSafeSessionStorage();
  if (!storage) return;
  try {
    if (!record) {
      storage.removeItem(PENDING_UPLOAD_SESSION_KEY);
    } else {
      storage.setItem(PENDING_UPLOAD_SESSION_KEY, JSON.stringify(record));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function savePendingUpload(params: {
  fileName: string;
  fileSizeBytes: number;
  extracted: ExtractAudioResponse;
  formMetadata: PendingUploadFormMetadata;
}): PendingUploadRecord {
  const record: PendingUploadRecord = {
    pendingId: `pending-${params.extracted.videoId}-${Date.now()}`,
    fileName: params.fileName,
    fileSizeBytes: params.fileSizeBytes,
    extracted: params.extracted,
    formMetadata: params.formMetadata,
    status: 'awaiting_auth',
    createdAt: new Date().toISOString(),
  };
  inMemoryPendingUpload = record;
  syncToSessionStorage(record);
  return record;
}

export function getPendingUpload(): PendingUploadRecord | null {
  if (inMemoryPendingUpload) {
    return inMemoryPendingUpload;
  }

  const storage = getSafeSessionStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(PENDING_UPLOAD_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingUploadRecord;
    if (!parsed?.pendingId || !parsed.extracted?.videoId || !parsed.extracted?.audioId) {
      return null;
    }
    inMemoryPendingUpload = parsed;
    return parsed;
  } catch {
    return null;
  }
}

export function hasPendingUpload(): boolean {
  return getPendingUpload() !== null;
}

/**
 * Atomically transitions an `awaiting_auth` upload into `transcribing` so post-login
 * recovery never launches duplicate transcription requests across renders or effects.
 */
export function claimPendingUploadForTranscription(pendingId: string): PendingUploadRecord | null {
  const current = getPendingUpload();
  if (!current || current.pendingId !== pendingId || current.status !== 'awaiting_auth') {
    return null;
  }
  const claimed: PendingUploadRecord = {
    ...current,
    status: 'transcribing',
  };
  inMemoryPendingUpload = claimed;
  syncToSessionStorage(claimed);
  return claimed;
}

/**
 * Reverts status back to `awaiting_auth` cleanly if a recoverable transcription error occurs.
 */
export function resetPendingUploadStatus(pendingId: string): void {
  const current = getPendingUpload();
  if (!current || current.pendingId !== pendingId) return;
  const reverted: PendingUploadRecord = {
    ...current,
    status: 'awaiting_auth',
  };
  inMemoryPendingUpload = reverted;
  syncToSessionStorage(reverted);
}

export function clearPendingUpload(): void {
  inMemoryPendingUpload = null;
  syncToSessionStorage(null);
}

