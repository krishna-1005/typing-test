/**
 * VocaLearn — Session History & Analytics Persistence Service
 * Stores genuine user-completed lesson sessions in localStorage with zero fabricated seed metrics.
 */

import type { LessonSessionReport, ListeningPracticeMode } from '../features/video-typing/types';

export const SESSION_HISTORY_STORAGE_KEY = 'vocalearn_session_history_v1';
const MAX_STORED_SESSIONS = 120;

export interface StoredPracticeSession extends LessonSessionReport {
  id: string;
  listeningMode: ListeningPracticeMode;
}

export interface DailyPracticeBucket {
  dateKey: string; // YYYY-MM-DD
  label: string; // e.g. "Dec 1"
  wpm: number;
  accuracy: number;
  minutes: number;
  sessionsCount: number;
}

export interface DashboardAnalytics {
  totalSessions: number;
  totalSentencesCompleted: number;
  totalPracticeSeconds: number;
  averageWpm: number | null;
  averageAccuracy: number | null;
  bestWpm: number | null;
  totalXp: number;
  streakDays: number;
  todayMinutes: number;
  dailyGoalMinutes: number;
  recentSessions: StoredPracticeSession[];
  dailyChart: DailyPracticeBucket[];
  wpmDeltaVsPrevious: number | null;
  accuracyDeltaVsPrevious: number | null;
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function toLocalDateKey(isoString: string): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatShortDateLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function computeStreakDays(dateKeysDesc: string[], referenceDate = new Date()): number {
  if (dateKeysDesc.length === 0) return 0;
  const uniqueSet = new Set(dateKeysDesc);
  const todayKey = toLocalDateKey(referenceDate.toISOString());

  const yesterday = new Date(referenceDate);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterday.toISOString());

  let cursor: Date | null = null;
  if (uniqueSet.has(todayKey)) {
    cursor = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  } else if (uniqueSet.has(yesterdayKey)) {
    cursor = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate());
  } else {
    return 0;
  }

  let streak = 0;
  while (cursor) {
    const key = toLocalDateKey(cursor.toISOString());
    if (!uniqueSet.has(key)) break;
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function loadSessionHistory(): StoredPracticeSession[] {
  const storage = getSafeStorage();
  if (!storage) return [];

  try {
    const raw = storage.getItem(SESSION_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is StoredPracticeSession =>
          Boolean(item) &&
          typeof item.lessonId === 'string' &&
          typeof item.completedAt === 'string' &&
          typeof item.overallMetrics?.wpm === 'number'
      )
      .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
  } catch {
    return [];
  }
}

export function recordPracticeSession(
  report: LessonSessionReport,
  listeningMode: ListeningPracticeMode = 'smart-sentence'
): StoredPracticeSession {
  const entry: StoredPracticeSession = {
    ...report,
    id: `${report.lessonId}-${report.completedAt}-${Math.random().toString(36).slice(2, 7)}`,
    listeningMode,
  };

  const storage = getSafeStorage();
  if (!storage) return entry;

  const existing = loadSessionHistory();
  // Deduplicate exact repeated saves for the same lesson timestamp
  const deduped = existing.filter(
    (s) => !(s.lessonId === entry.lessonId && s.completedAt === entry.completedAt)
  );
  const updated = [entry, ...deduped].slice(0, MAX_STORED_SESSIONS);

  try {
    storage.setItem(SESSION_HISTORY_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors gracefully
  }

  return entry;
}

export function clearSessionHistory(): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.removeItem(SESSION_HISTORY_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

/**
 * Returns the most recent previous session for comparing progress in SessionResults.
 * Prioritizes prior attempts on the same lesson; falls back to the latest prior session overall.
 */
export function getPreviousSessionForComparison(
  lessonId: string,
  currentCompletedAt?: string
): StoredPracticeSession | null {
  const history = loadSessionHistory();
  const candidates = history.filter(
    (s) => !(s.lessonId === lessonId && currentCompletedAt && s.completedAt === currentCompletedAt)
  );
  if (candidates.length === 0) return null;

  const sameLessonPrev = candidates.find((s) => s.lessonId === lessonId);
  return sameLessonPrev || candidates[0];
}

export function serverSessionsToStored(
  serverSessions: {
    clientSessionId: string;
    lessonId: string;
    lessonTitle: string;
    difficulty: 'beginner' | 'intermediate' | 'advanced' | 'expert';
    practiceMode: 'strict' | 'relaxed';
    listeningMode: 'smart-sentence' | 'continuous' | 'custom';
    wpm: number;
    netWpm: number;
    accuracy: number | null;
    elapsedSeconds: number;
    sentenceCount: number;
    xpEarned: number;
    completedAt: string;
  }[]
): StoredPracticeSession[] {
  return serverSessions
    .map((s) => {
      const metrics = {
        wpm: s.wpm,
        netWpm: s.netWpm,
        accuracy: s.accuracy,
        rawAccuracy: s.accuracy,
        elapsedSeconds: s.elapsedSeconds,
        totalKeystrokes: 0,
        correctCharacters: 0,
        rawErrors: 0,
        unresolvedErrors: 0,
        correctedErrors: 0,
        completionPercentage: 100,
        isComplete: true,
      };
      return {
        id: s.clientSessionId,
        lessonId: s.lessonId,
        lessonTitle: s.lessonTitle,
        difficulty: s.difficulty,
        practiceMode: s.practiceMode,
        listeningMode: s.listeningMode,
        overallMetrics: metrics,
        sentenceResults: Array.from({ length: Math.max(0, s.sentenceCount) }, (_, idx) => ({
          segmentId: `${s.clientSessionId}-seg-${idx}`,
          sentenceIndex: idx,
          targetText: '',
          typedText: '',
          metrics: { ...metrics, elapsedSeconds: 0 },
          replayCount: 0,
        })),
        totalReplays: 0,
        xpEarned: s.xpEarned,
        completedAt: s.completedAt,
      };
    })
    .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
}

export function getDashboardAnalytics(
  dailyGoalMinutes = 15,
  referenceDate = new Date()
): DashboardAnalytics {
  return computeDashboardAnalyticsFromSessions(
    loadSessionHistory(),
    dailyGoalMinutes,
    referenceDate
  );
}

export function computeDashboardAnalyticsFromSessions(
  sessions: StoredPracticeSession[],
  dailyGoalMinutes = 15,
  referenceDate = new Date()
): DashboardAnalytics {
  const totalSessions = sessions.length;

  if (totalSessions === 0) {
    return {
      totalSessions: 0,
      totalSentencesCompleted: 0,
      totalPracticeSeconds: 0,
      averageWpm: null,
      averageAccuracy: null,
      bestWpm: null,
      totalXp: 0,
      streakDays: 0,
      todayMinutes: 0,
      dailyGoalMinutes,
      recentSessions: [],
      dailyChart: [],
      wpmDeltaVsPrevious: null,
      accuracyDeltaVsPrevious: null,
    };
  }

  const totalPracticeSeconds = sessions.reduce(
    (sum, s) => sum + (s.overallMetrics.elapsedSeconds || 0),
    0
  );
  const totalSentencesCompleted = sessions.reduce(
    (sum, s) => sum + (s.sentenceResults?.length || 0),
    0
  );
  const totalXp = sessions.reduce((sum, s) => sum + (s.xpEarned || 0), 0);

  const averageWpm = Math.round(
    sessions.reduce((sum, s) => sum + s.overallMetrics.wpm, 0) / totalSessions
  );
  const bestWpm = Math.max(...sessions.map((s) => s.overallMetrics.wpm));

  const accuracySamples = sessions
    .map((s) => s.overallMetrics.accuracy)
    .filter((acc): acc is number => typeof acc === 'number');
  const averageAccuracy =
    accuracySamples.length > 0
      ? Number(
          (accuracySamples.reduce((sum, acc) => sum + acc, 0) / accuracySamples.length).toFixed(1)
        )
      : null;

  const todayKey = toLocalDateKey(referenceDate.toISOString());
  const todaySeconds = sessions
    .filter((s) => toLocalDateKey(s.completedAt) === todayKey)
    .reduce((sum, s) => sum + (s.overallMetrics.elapsedSeconds || 0), 0);
  const todayMinutes = Math.round(todaySeconds / 60);

  const dateKeys = sessions.map((s) => toLocalDateKey(s.completedAt));
  const streakDays = computeStreakDays(dateKeys, referenceDate);

  // Aggregate real practice sessions by local calendar date (oldest to newest, max 14 days)
  const bucketMap = new Map<
    string,
    { wpmSum: number; accSum: number; accCount: number; seconds: number; count: number }
  >();

  for (const s of sessions) {
    const key = toLocalDateKey(s.completedAt);
    const prev = bucketMap.get(key) || { wpmSum: 0, accSum: 0, accCount: 0, seconds: 0, count: 0 };
    prev.wpmSum += s.overallMetrics.wpm;
    if (typeof s.overallMetrics.accuracy === 'number') {
      prev.accSum += s.overallMetrics.accuracy;
      prev.accCount += 1;
    }
    prev.seconds += s.overallMetrics.elapsedSeconds || 0;
    prev.count += 1;
    bucketMap.set(key, prev);
  }

  const dailyChart: DailyPracticeBucket[] = Array.from(bucketMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-14)
    .map(([dateKey, agg]) => ({
      dateKey,
      label: formatShortDateLabel(dateKey),
      wpm: Math.round(agg.wpmSum / agg.count),
      accuracy: agg.accCount > 0 ? Number((agg.accSum / agg.accCount).toFixed(1)) : 0,
      minutes: Math.max(1, Math.round(agg.seconds / 60)),
      sessionsCount: agg.count,
    }));

  const latest = sessions[0];
  const previous = sessions[1];
  const wpmDeltaVsPrevious =
    previous !== undefined ? Math.round(latest.overallMetrics.wpm - previous.overallMetrics.wpm) : null;
  const accuracyDeltaVsPrevious =
    previous !== undefined &&
    typeof latest.overallMetrics.accuracy === 'number' &&
    typeof previous.overallMetrics.accuracy === 'number'
      ? Number((latest.overallMetrics.accuracy - previous.overallMetrics.accuracy).toFixed(1))
      : null;

  return {
    totalSessions,
    totalSentencesCompleted,
    totalPracticeSeconds,
    averageWpm,
    averageAccuracy,
    bestWpm,
    totalXp,
    streakDays,
    todayMinutes,
    dailyGoalMinutes,
    recentSessions: sessions.slice(0, 6),
    dailyChart,
    wpmDeltaVsPrevious,
    accuracyDeltaVsPrevious,
  };
}

