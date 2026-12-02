/**
 * VocaLearn — Video Lesson Ownership & Persisted Library Utilities
 * Manages ownership checks, localStorage persistence, and safe server-backed deletion
 * for user-uploaded video lessons while protecting shared/built-in content.
 */

import type { VideoLesson, VideoLessonCategory } from '../types';
import { extractUploadedVideoId, transcribeService } from '../services/transcribeService';

export const COMPLETED_LESSONS_STORAGE_KEY = 'vocalearn_completed_video_lessons';
export const UPLOADED_LESSONS_STORAGE_KEY = 'vocalearn_uploaded_video_lessons';

/**
 * Returns true ONLY for lessons uploaded/owned by the user.
 * Shared, built-in, or licensed system catalog items always return false.
 */
export function isUserOwnedUploadedLesson(lesson: Pick<VideoLesson, 'isUserUpload' | 'licenseStatus' | 'category'>): boolean {
  return Boolean(
    lesson.isUserUpload === true ||
      lesson.licenseStatus === 'user-uploaded' ||
      lesson.category === 'user-upload'
  );
}

export function loadCompletedLessonIds(): Set<string> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return new Set();
    const raw = window.localStorage.getItem(COMPLETED_LESSONS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((x): x is string => typeof x === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

export function saveCompletedLessonIds(ids: Set<string>): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(COMPLETED_LESSONS_STORAGE_KEY, JSON.stringify([...ids]));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPersistedUploadedLessons(): VideoLesson[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(UPLOADED_LESSONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is VideoLesson =>
          Boolean(item && item.id && item.videoUrl && !String(item.videoUrl).startsWith('blob:'))
      )
      .map((item) => {
        const legacyCategory = item.category as string;
        const normalizedCategory: VideoLessonCategory =
          legacyCategory === 'movies-tv' ? 'recent-movies' : item.category;
        return {
          ...item,
          category: normalizedCategory,
          isUserUpload: true,
        };
      });
  } catch {
    return [];
  }
}

export function savePersistedUploadedLessons(lessons: VideoLesson[]): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const persistable = lessons.filter((l) => !l.videoUrl.startsWith('blob:'));
      window.localStorage.setItem(UPLOADED_LESSONS_STORAGE_KEY, JSON.stringify(persistable));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export interface DeleteUploadedLessonResult {
  uploadedLessons: VideoLesson[];
  completedLessonIds: Set<string>;
}

/**
 * Deletes a user-uploaded lesson safely:
 * 1. Verifies ownership (never deletes shared/built-in cards).
 * 2. Deletes backend media & temp audio files first when backed by `/api/transcribe/video/...`.
 * 3. Only upon server success (or local blob cleanup), removes saved lesson/transcript data
 *    and completion markers from state and localStorage.
 */
export async function performDeleteUploadedLesson(params: {
  lesson: VideoLesson;
  uploadedLessons: VideoLesson[];
  completedLessonIds: Set<string>;
  persistGuestStorage?: boolean;
  deleteRemoteVideo?: (videoIdOrUrl: string, deleteToken?: string) => Promise<void>;
}): Promise<DeleteUploadedLessonResult> {
  const {
    lesson,
    uploadedLessons,
    completedLessonIds,
    persistGuestStorage = true,
    deleteRemoteVideo = (id, token) => transcribeService.deleteUploadedVideo(id, token),
  } = params;

  if (!isUserOwnedUploadedLesson(lesson)) {
    throw new Error('Shared or built-in lessons cannot be deleted.');
  }

  const remoteVideoId = extractUploadedVideoId(lesson.videoUrl);
  if (remoteVideoId) {
    await deleteRemoteVideo(remoteVideoId, lesson.deleteToken);
  } else if (lesson.videoUrl.startsWith('blob:') && typeof URL !== 'undefined' && URL.revokeObjectURL) {
    try {
      URL.revokeObjectURL(lesson.videoUrl);
    } catch {
      // Ignore object URL revocation errors
    }
  }

  const nextUploaded = uploadedLessons.filter((item) => item.id !== lesson.id);
  if (persistGuestStorage) {
    savePersistedUploadedLessons(nextUploaded);
  }

  const nextCompleted = new Set(completedLessonIds);
  if (nextCompleted.has(lesson.id)) {
    nextCompleted.delete(lesson.id);
    if (persistGuestStorage) {
      saveCompletedLessonIds(nextCompleted);
    }
  }

  return {
    uploadedLessons: nextUploaded,
    completedLessonIds: nextCompleted,
  };
}

