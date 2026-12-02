/**
 * VocaLearn — Safe Local-to-Account Migration Helper
 * Inspects guest localStorage practice history, completed lessons, uploaded lesson metadata,
 * and preferences without storing auth tokens or destructively clearing local data prematurely.
 */

import {
  loadCompletedLessonIds,
  loadPersistedUploadedLessons,
} from '../features/video-typing/utils/lessonLibrary';
import type { VideoLesson } from '../features/video-typing/types';
import {
  DEFAULT_PROFILE,
  loadLearnerProfile,
} from './userProfileService';
import { loadSessionHistory } from './sessionHistoryService';
import type { ServerPracticeSessionDTO } from './authService';

export const MIGRATED_HASHES_STORAGE_KEY = 'vocalearn_migrated_hashes_v1';

export interface LocalLearningMigrationPayload {
  sourceHash: string;
  completedLessonIds: string[];
  sessions: (ServerPracticeSessionDTO & { markCompleted?: boolean })[];
  uploadedLessons: VideoLesson[];
  preferences?: {
    dailyGoalMinutes?: number;
    targetWpm?: number;
  };
  hasEligibleData: boolean;
}

function stableStringHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a_${(hash >>> 0).toString(16)}`;
}

function normalizeDifficulty(
  value: unknown
): 'beginner' | 'intermediate' | 'advanced' | 'expert' {
  if (value === 'beginner' || value === 'intermediate' || value === 'advanced' || value === 'expert') {
    return value;
  }
  return 'intermediate';
}

function normalizePracticeMode(value: unknown): 'strict' | 'relaxed' {
  return value === 'relaxed' ? 'relaxed' : 'strict';
}

function normalizeListeningMode(value: unknown): 'smart-sentence' | 'continuous' | 'custom' {
  if (value === 'continuous' || value === 'custom') return value;
  return 'smart-sentence';
}

export function collectLocalMigrationPayload(): LocalLearningMigrationPayload {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {
      sourceHash: 'empty',
      completedLessonIds: [],
      sessions: [],
      uploadedLessons: [],
      hasEligibleData: false,
    };
  }

  const completedLessonIds = [...loadCompletedLessonIds()];
  const rawSessions = loadSessionHistory();
  const uploadedLessons = loadPersistedUploadedLessons().filter(
    (lesson) => Boolean(lesson.id && lesson.videoUrl && !lesson.videoUrl.startsWith('blob:'))
  );
  const localProfile = loadLearnerProfile();

  const sessions: (ServerPracticeSessionDTO & { markCompleted?: boolean })[] = rawSessions
    .filter((s) => Boolean(s && s.id && s.lessonId && s.lessonTitle))
    .slice(0, 120)
    .map((s) => {
      const parsedDate = new Date(s.completedAt);
      const completedAt = Number.isNaN(parsedDate.getTime())
        ? new Date().toISOString()
        : parsedDate.toISOString();

      return {
        clientSessionId: String(s.id).slice(0, 140),
        lessonId: String(s.lessonId).slice(0, 120),
        lessonTitle: String(s.lessonTitle).slice(0, 200),
        difficulty: normalizeDifficulty(s.difficulty),
        practiceMode: normalizePracticeMode(s.practiceMode),
        listeningMode: normalizeListeningMode(s.listeningMode),
        wpm: Math.max(0, Math.min(400, Number(s.overallMetrics?.wpm) || 0)),
        netWpm: Math.max(0, Math.min(400, Number(s.overallMetrics?.netWpm) || 0)),
        accuracy:
          typeof s.overallMetrics?.accuracy === 'number' &&
          !Number.isNaN(s.overallMetrics.accuracy)
            ? Math.max(0, Math.min(100, s.overallMetrics.accuracy))
            : null,
        elapsedSeconds: Math.max(
          0,
          Math.min(86_400, Number(s.overallMetrics?.elapsedSeconds) || 0)
        ),
        sentenceCount: Math.max(
          0,
          Math.min(500, Math.round(Number(s.sentenceResults?.length) || 0))
        ),
        xpEarned: Math.max(0, Math.min(50_000, Math.round(Number(s.xpEarned) || 0))),
        completedAt,
        markCompleted: true,
      };
    });

  const hasCustomGoalPrefs =
    localProfile.dailyGoalMinutes !== DEFAULT_PROFILE.dailyGoalMinutes ||
    localProfile.targetWpm !== DEFAULT_PROFILE.targetWpm;

  const preferences = hasCustomGoalPrefs
    ? {
        dailyGoalMinutes: localProfile.dailyGoalMinutes,
        targetWpm: localProfile.targetWpm,
      }
    : undefined;

  const hasEligibleData =
    completedLessonIds.length > 0 ||
    sessions.length > 0 ||
    uploadedLessons.length > 0 ||
    Boolean(preferences);

  const fingerprint = JSON.stringify({
    completedLessonIds: [...completedLessonIds].sort(),
    sessionIds: sessions.map((s) => s.clientSessionId).sort(),
    uploadedIds: uploadedLessons.map((l) => l.id).sort(),
    preferences: preferences || null,
  });

  return {
    sourceHash: stableStringHash(fingerprint),
    completedLessonIds,
    sessions,
    uploadedLessons,
    preferences,
    hasEligibleData,
  };
}

export function getMigratedHashForUser(userId: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(MIGRATED_HASHES_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    return typeof map?.[userId] === 'string' ? map[userId] : null;
  } catch {
    return null;
  }
}

export function markLocalDataMigratedForUser(userId: string, sourceHash: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const raw = window.localStorage.getItem(MIGRATED_HASHES_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[userId] = sourceHash;
    window.localStorage.setItem(MIGRATED_HASHES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

