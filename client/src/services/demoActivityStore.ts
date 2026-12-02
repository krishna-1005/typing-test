/**
 * VocaLearn — Local Browser Demo Metadata & Activity Store
 *
 * Stores ONLY non-sensitive demo metadata locally in browser localStorage:
 * - Registered user display name, email, registration date, login history, last active timestamp
 * - Per-UID completed lesson IDs, session summary metrics, uploaded lesson metadata, preferences
 * - Basic activity events (`USER_REGISTERED`, `USER_LOGGED_IN`, `PRACTICE_COMPLETED`)
 *
 * SECURITY INVARIANTS:
 * - NEVER stores passwords, Firebase ID tokens, refresh tokens, or role/admin flags in localStorage.
 * - NEVER stores raw keystrokes or user typed text in activity/session summaries.
 * - Represents ONLY activity recorded in this specific browser (never claimed as multi-device telemetry).
 */

import type { VideoLesson } from '../features/video-typing/types';
import type {
  AchievementDTO,
  AdminActivityEventDTO,
  AdminOverviewDTO,
  AdminUserListItem,
  PresenceStatus,
  ServerPracticeSessionDTO,
  UserLearningDataDTO,
} from './authService';
import type { LocalLearningMigrationPayload } from './migrationService';

export const DEMO_USERS_STORAGE_KEY = 'vocalearn_demo_users_v1';
export const DEMO_LEARNING_STORAGE_KEY = 'vocalearn_demo_learning_v1';
export const DEMO_ACTIVITY_STORAGE_KEY = 'vocalearn_demo_activity_v1';

const ONLINE_THRESHOLD_MS = 2 * 60 * 1000;
const MAX_LOGIN_HISTORY = 20;
const MAX_SESSIONS_PER_USER = 100;
const MAX_ACTIVITY_EVENTS = 120;

export interface DemoUserMetadata {
  uid: string;
  name: string;
  email: string;
  registeredAt: string;
  lastLoginAt: string;
  lastActiveAt: string;
  loginHistory: string[];
}

interface StoredDemoLearningRecord {
  completedLessonIds: string[];
  sessions: ServerPracticeSessionDTO[];
  uploadedLessons: VideoLesson[];
  migratedHashes: string[];
  preferences: {
    dailyGoalMinutes: number;
    targetWpm: number;
    theme: 'light' | 'dark' | 'system';
  };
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

function readJsonMap<T>(key: string): Record<string, T> {
  const storage = getSafeStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, T>)
      : {};
  } catch {
    return {};
  }
}

function writeJsonValue(key: string, value: unknown): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function defaultLearningRecord(): StoredDemoLearningRecord {
  return {
    completedLessonIds: [],
    sessions: [],
    uploadedLessons: [],
    migratedHashes: [],
    preferences: {
      dailyGoalMinutes: 15,
      targetWpm: 60,
      theme: 'system',
    },
  };
}

export function computeLocalPresenceStatus(
  lastActiveAt: string | null | undefined,
  nowMs = Date.now()
): PresenceStatus {
  if (!lastActiveAt) return 'offline';
  const activeMs = new Date(lastActiveAt).getTime();
  if (!Number.isFinite(activeMs)) return 'offline';
  return Math.max(0, nowMs - activeMs) <= ONLINE_THRESHOLD_MS ? 'online' : 'offline';
}

function toUtcDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function computeStreaks(dateIsos: string[], referenceDate = new Date()): {
  currentStreak: number;
  longestStreak: number;
  lastPracticeDateKey: string | null;
} {
  const uniqueKeys = Array.from(new Set(dateIsos.map(toUtcDateKey).filter(Boolean))).sort();
  if (uniqueKeys.length === 0) {
    return { currentStreak: 0, longestStreak: 0, lastPracticeDateKey: null };
  }

  const lastPracticeDateKey = uniqueKeys[uniqueKeys.length - 1];
  let longestStreak = 1;
  let running = 1;

  for (let i = 1; i < uniqueKeys.length; i += 1) {
    const prev = new Date(`${uniqueKeys[i - 1]}T00:00:00.000Z`).getTime();
    const curr = new Date(`${uniqueKeys[i]}T00:00:00.000Z`).getTime();
    const diffDays = Math.round((curr - prev) / (24 * 60 * 60 * 1000));
    if (diffDays === 1) {
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 1;
    }
  }

  const set = new Set(uniqueKeys);
  const todayKey = referenceDate.toISOString().slice(0, 10);
  const yesterdayKey = new Date(referenceDate.getTime() - 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  let cursorMs: number | null = null;
  if (set.has(todayKey)) {
    cursorMs = new Date(`${todayKey}T00:00:00.000Z`).getTime();
  } else if (set.has(yesterdayKey)) {
    cursorMs = new Date(`${yesterdayKey}T00:00:00.000Z`).getTime();
  }

  let currentStreak = 0;
  while (cursorMs !== null) {
    const key = new Date(cursorMs).toISOString().slice(0, 10);
    if (!set.has(key)) break;
    currentStreak += 1;
    cursorMs -= 24 * 60 * 60 * 1000;
  }

  return { currentStreak, longestStreak, lastPracticeDateKey };
}

function buildAchievements(params: {
  totalSessions: number;
  bestWpm: number;
  averageAccuracy: number | null;
  longestStreak: number;
  earnedAtFallback: string;
}): AchievementDTO[] {
  const badges: AchievementDTO[] = [];
  if (params.totalSessions >= 1) {
    badges.push({
      id: 'first-session',
      title: 'First Dictation',
      description: 'Completed your first video listening typing session.',
      earnedAt: params.earnedAtFallback,
    });
  }
  if (params.totalSessions >= 5) {
    badges.push({
      id: 'five-sessions',
      title: 'Consistent Listener',
      description: 'Completed 5 practice sessions.',
      earnedAt: params.earnedAtFallback,
    });
  }
  if (params.bestWpm >= 60) {
    badges.push({
      id: 'speed-60',
      title: '60+ WPM Flow',
      description: 'Reached 60 WPM in real listening practice.',
      earnedAt: params.earnedAtFallback,
    });
  }
  if (params.averageAccuracy !== null && params.averageAccuracy >= 95) {
    badges.push({
      id: 'accuracy-95',
      title: 'Precision Ear',
      description: 'Maintained 95%+ average dictation accuracy.',
      earnedAt: params.earnedAtFallback,
    });
  }
  if (params.longestStreak >= 3) {
    badges.push({
      id: 'streak-3',
      title: '3-Day Streak',
      description: 'Practiced on 3 consecutive UTC days.',
      earnedAt: params.earnedAtFallback,
    });
  }
  return badges;
}

function appendActivityEvent(event: AdminActivityEventDTO): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    const raw = storage.getItem(DEMO_ACTIVITY_STORAGE_KEY);
    const existing = raw ? (JSON.parse(raw) as AdminActivityEventDTO[]) : [];
    const list = Array.isArray(existing) ? existing : [];
    const next = [event, ...list].slice(0, MAX_ACTIVITY_EVENTS);
    writeJsonValue(DEMO_ACTIVITY_STORAGE_KEY, next);
  } catch {
    // Ignore parse errors
  }
}

function readAllActivityEvents(): AdminActivityEventDTO[] {
  const storage = getSafeStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(DEMO_ACTIVITY_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as AdminActivityEventDTO[]) : [];
  } catch {
    return [];
  }
}

export function getDemoUserMetadata(uid: string): DemoUserMetadata | null {
  const map = readJsonMap<DemoUserMetadata>(DEMO_USERS_STORAGE_KEY);
  return map[uid] || null;
}

export function syncDemoUserOnAuth(params: {
  uid: string;
  name: string;
  email: string;
  mode: 'register' | 'login' | 'session-restore';
}): DemoUserMetadata {
  const users = readJsonMap<DemoUserMetadata>(DEMO_USERS_STORAGE_KEY);
  const nowIso = new Date().toISOString();
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanName = params.name.trim() || cleanEmail.split('@')[0] || 'Learner';
  const existing = users[params.uid];

  const isBrandNew = !existing;
  const record: DemoUserMetadata = existing
    ? {
        uid: params.uid,
        name: cleanName,
        email: cleanEmail,
        registeredAt: existing.registeredAt,
        lastLoginAt: params.mode === 'session-restore' ? existing.lastLoginAt : nowIso,
        lastActiveAt: nowIso,
        loginHistory:
          params.mode === 'session-restore'
            ? existing.loginHistory || [existing.lastLoginAt || nowIso]
            : [nowIso, ...(existing.loginHistory || [])].slice(0, MAX_LOGIN_HISTORY),
      }
    : {
        uid: params.uid,
        name: cleanName,
        email: cleanEmail,
        registeredAt: nowIso,
        lastLoginAt: nowIso,
        lastActiveAt: nowIso,
        loginHistory: [nowIso],
      };

  users[params.uid] = record;
  writeJsonValue(DEMO_USERS_STORAGE_KEY, users);

  const learningMap = readJsonMap<StoredDemoLearningRecord>(DEMO_LEARNING_STORAGE_KEY);
  if (!learningMap[params.uid]) {
    learningMap[params.uid] = defaultLearningRecord();
    writeJsonValue(DEMO_LEARNING_STORAGE_KEY, learningMap);
  }

  if (params.mode === 'register' || isBrandNew) {
    appendActivityEvent({
      id: `evt-reg-${params.uid}-${Date.now()}`,
      type: 'USER_REGISTERED',
      timestamp: nowIso,
      user: { id: params.uid, name: cleanName, email: cleanEmail, role: 'user' },
    });
  } else if (params.mode === 'login') {
    appendActivityEvent({
      id: `evt-login-${params.uid}-${Date.now()}`,
      type: 'USER_LOGGED_IN',
      timestamp: nowIso,
      user: { id: params.uid, name: cleanName, email: cleanEmail, role: 'user' },
    });
  }

  return record;
}

export function touchDemoUserHeartbeat(uid: string): string {
  const users = readJsonMap<DemoUserMetadata>(DEMO_USERS_STORAGE_KEY);
  const nowIso = new Date().toISOString();
  if (users[uid]) {
    users[uid] = {
      ...users[uid],
      lastActiveAt: nowIso,
    };
    writeJsonValue(DEMO_USERS_STORAGE_KEY, users);
  }
  return nowIso;
}

export function getUserLearningSnapshot(uid: string): {
  learningData: UserLearningDataDTO;
  sessions: ServerPracticeSessionDTO[];
} {
  const learningMap = readJsonMap<StoredDemoLearningRecord>(DEMO_LEARNING_STORAGE_KEY);
  const record = learningMap[uid] || defaultLearningRecord();
  const sessions = [...(record.sessions || [])].sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
  );

  const totalPracticeSessions = sessions.length;
  const totalPracticeSeconds = sessions.reduce((sum, s) => sum + (s.elapsedSeconds || 0), 0);
  const totalSentencesCompleted = sessions.reduce((sum, s) => sum + (s.sentenceCount || 0), 0);
  const totalXp = sessions.reduce((sum, s) => sum + (s.xpEarned || 0), 0);

  const averageWpm =
    totalPracticeSessions > 0
      ? Math.round(sessions.reduce((sum, s) => sum + (s.wpm || 0), 0) / totalPracticeSessions)
      : 0;
  const bestWpm =
    totalPracticeSessions > 0 ? Math.max(...sessions.map((s) => s.wpm || 0)) : 0;

  const accuracySamples = sessions
    .map((s) => s.accuracy)
    .filter((acc): acc is number => typeof acc === 'number');
  const averageAccuracy =
    accuracySamples.length > 0
      ? Number(
          (accuracySamples.reduce((sum, acc) => sum + acc, 0) / accuracySamples.length).toFixed(1)
        )
      : null;

  const streaks = computeStreaks(sessions.map((s) => s.completedAt));
  const achievements = buildAchievements({
    totalSessions: totalPracticeSessions,
    bestWpm,
    averageAccuracy,
    longestStreak: streaks.longestStreak,
    earnedAtFallback: sessions[0]?.completedAt || new Date().toISOString(),
  });

  return {
    learningData: {
      totalPracticeSessions,
      completedLessonIds: [...(record.completedLessonIds || [])],
      averageWpm,
      bestWpm,
      averageAccuracy,
      totalXp,
      totalPracticeSeconds,
      totalSentencesCompleted,
      currentStreak: streaks.currentStreak,
      longestStreak: streaks.longestStreak,
      lastPracticeDateKey: streaks.lastPracticeDateKey,
      achievements,
      preferences: record.preferences || defaultLearningRecord().preferences,
      uploadedLessons: [...(record.uploadedLessons || [])],
    },
    sessions,
  };
}

export function updateDemoUserPreferences(params: {
  uid: string;
  name?: string;
  preferences?: Partial<UserLearningDataDTO['preferences']>;
}): void {
  if (params.name) {
    const users = readJsonMap<DemoUserMetadata>(DEMO_USERS_STORAGE_KEY);
    if (users[params.uid]) {
      users[params.uid] = { ...users[params.uid], name: params.name.trim() };
      writeJsonValue(DEMO_USERS_STORAGE_KEY, users);
    }
  }

  if (params.preferences) {
    const learningMap = readJsonMap<StoredDemoLearningRecord>(DEMO_LEARNING_STORAGE_KEY);
    const existing = learningMap[params.uid] || defaultLearningRecord();
    learningMap[params.uid] = {
      ...existing,
      preferences: {
        ...existing.preferences,
        ...params.preferences,
      },
    };
    writeJsonValue(DEMO_LEARNING_STORAGE_KEY, learningMap);
  }
}

export function saveDemoPracticeSession(params: {
  uid: string;
  name: string;
  email: string;
  session: ServerPracticeSessionDTO;
  markCompleted?: boolean;
}): {
  created: boolean;
  learningData: UserLearningDataDTO;
  sessions: ServerPracticeSessionDTO[];
} {
  const learningMap = readJsonMap<StoredDemoLearningRecord>(DEMO_LEARNING_STORAGE_KEY);
  const existing = learningMap[params.uid] || defaultLearningRecord();
  const alreadyExists = existing.sessions.some(
    (s) => s.clientSessionId === params.session.clientSessionId
  );

  const sanitizedSession: ServerPracticeSessionDTO = {
    clientSessionId: params.session.clientSessionId,
    lessonId: params.session.lessonId,
    lessonTitle: params.session.lessonTitle,
    difficulty: params.session.difficulty,
    practiceMode: params.session.practiceMode,
    listeningMode: params.session.listeningMode,
    wpm: params.session.wpm,
    netWpm: params.session.netWpm,
    accuracy: params.session.accuracy,
    elapsedSeconds: params.session.elapsedSeconds,
    sentenceCount: params.session.sentenceCount,
    xpEarned: params.session.xpEarned,
    completedAt: params.session.completedAt,
  };

  const nextSessions = alreadyExists
    ? existing.sessions
    : [sanitizedSession, ...existing.sessions].slice(0, MAX_SESSIONS_PER_USER);

  const completedSet = new Set(existing.completedLessonIds);
  if (params.markCompleted !== false) {
    completedSet.add(params.session.lessonId);
  }

  learningMap[params.uid] = {
    ...existing,
    completedLessonIds: [...completedSet],
    sessions: nextSessions,
  };
  writeJsonValue(DEMO_LEARNING_STORAGE_KEY, learningMap);
  touchDemoUserHeartbeat(params.uid);

  if (!alreadyExists) {
    appendActivityEvent({
      id: `evt-prac-${params.uid}-${Date.now()}`,
      type: 'PRACTICE_COMPLETED',
      timestamp: sanitizedSession.completedAt || new Date().toISOString(),
      metadata: {
        lessonTitle: sanitizedSession.lessonTitle,
        wpm: sanitizedSession.wpm,
        accuracy: sanitizedSession.accuracy ?? 0,
        xpEarned: sanitizedSession.xpEarned,
      },
      user: {
        id: params.uid,
        name: params.name,
        email: params.email,
        role: 'user',
      },
    });
  }

  return {
    created: !alreadyExists,
    ...getUserLearningSnapshot(params.uid),
  };
}

export function upsertDemoUploadedLesson(uid: string, lesson: VideoLesson): VideoLesson[] {
  if (!lesson.videoUrl || lesson.videoUrl.startsWith('blob:')) {
    return getUserLearningSnapshot(uid).learningData.uploadedLessons;
  }
  const learningMap = readJsonMap<StoredDemoLearningRecord>(DEMO_LEARNING_STORAGE_KEY);
  const existing = learningMap[uid] || defaultLearningRecord();
  const normalized: VideoLesson = { ...lesson, isUserUpload: true };
  const deduped = [normalized, ...existing.uploadedLessons.filter((l) => l.id !== normalized.id)].slice(
    0,
    50
  );
  learningMap[uid] = { ...existing, uploadedLessons: deduped };
  writeJsonValue(DEMO_LEARNING_STORAGE_KEY, learningMap);
  return deduped;
}

export function deleteDemoUploadedLesson(
  uid: string,
  lessonId: string
): { uploadedLessons: VideoLesson[]; completedLessonIds: string[] } {
  const learningMap = readJsonMap<StoredDemoLearningRecord>(DEMO_LEARNING_STORAGE_KEY);
  const existing = learningMap[uid] || defaultLearningRecord();
  const uploadedLessons = existing.uploadedLessons.filter((l) => l.id !== lessonId);
  const completedLessonIds = existing.completedLessonIds.filter((id) => id !== lessonId);
  learningMap[uid] = {
    ...existing,
    uploadedLessons,
    completedLessonIds,
  };
  writeJsonValue(DEMO_LEARNING_STORAGE_KEY, learningMap);
  return { uploadedLessons, completedLessonIds };
}

export function migrateGuestDataToDemoUser(params: {
  uid: string;
  payload: LocalLearningMigrationPayload;
}): {
  skipped: boolean;
  importedSessions: number;
  importedLessons: number;
  learningData: UserLearningDataDTO;
  sessions: ServerPracticeSessionDTO[];
} {
  const { uid, payload } = params;
  const learningMap = readJsonMap<StoredDemoLearningRecord>(DEMO_LEARNING_STORAGE_KEY);
  const existing = learningMap[uid] || defaultLearningRecord();

  if (existing.migratedHashes.includes(payload.sourceHash)) {
    return {
      skipped: true,
      importedSessions: 0,
      importedLessons: 0,
      ...getUserLearningSnapshot(uid),
    };
  }

  const existingSessionIds = new Set(existing.sessions.map((s) => s.clientSessionId));
  let importedSessions = 0;
  const mergedSessions = [...existing.sessions];
  for (const s of payload.sessions) {
    if (!existingSessionIds.has(s.clientSessionId)) {
      mergedSessions.push({
        clientSessionId: s.clientSessionId,
        lessonId: s.lessonId,
        lessonTitle: s.lessonTitle,
        difficulty: s.difficulty,
        practiceMode: s.practiceMode,
        listeningMode: s.listeningMode,
        wpm: s.wpm,
        netWpm: s.netWpm,
        accuracy: s.accuracy,
        elapsedSeconds: s.elapsedSeconds,
        sentenceCount: s.sentenceCount,
        xpEarned: s.xpEarned,
        completedAt: s.completedAt,
      });
      existingSessionIds.add(s.clientSessionId);
      importedSessions += 1;
    }
  }

  const completedSet = new Set([
    ...existing.completedLessonIds,
    ...payload.completedLessonIds,
  ]);

  const byId = new Map(existing.uploadedLessons.map((l) => [l.id, l]));
  let importedLessons = 0;
  for (const clip of payload.uploadedLessons) {
    if (!clip.id || !clip.videoUrl || clip.videoUrl.startsWith('blob:')) continue;
    if (!byId.has(clip.id)) {
      byId.set(clip.id, { ...clip, isUserUpload: true });
      importedLessons += 1;
    }
  }

  const nextPrefs = { ...existing.preferences };
  if (
    payload.preferences?.dailyGoalMinutes &&
    existing.preferences.dailyGoalMinutes === 15
  ) {
    nextPrefs.dailyGoalMinutes = payload.preferences.dailyGoalMinutes;
  }
  if (payload.preferences?.targetWpm && existing.preferences.targetWpm === 60) {
    nextPrefs.targetWpm = payload.preferences.targetWpm;
  }

  learningMap[uid] = {
    ...existing,
    completedLessonIds: [...completedSet],
    sessions: mergedSessions.slice(0, MAX_SESSIONS_PER_USER),
    uploadedLessons: Array.from(byId.values()).slice(0, 50),
    migratedHashes: [...existing.migratedHashes, payload.sourceHash],
    preferences: nextPrefs,
  };
  writeJsonValue(DEMO_LEARNING_STORAGE_KEY, learningMap);

  return {
    skipped: false,
    importedSessions,
    importedLessons,
    ...getUserLearningSnapshot(uid),
  };
}

export function getLocalAdminSnapshot(params?: {
  search?: string;
  page?: number;
  limit?: number;
  nowMs?: number;
}): {
  overview: AdminOverviewDTO;
  users: AdminUserListItem[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  recentActivity: AdminActivityEventDTO[];
} {
  const nowMs = params?.nowMs ?? Date.now();
  const usersMap = readJsonMap<DemoUserMetadata>(DEMO_USERS_STORAGE_KEY);
  const learningMap = readJsonMap<StoredDemoLearningRecord>(DEMO_LEARNING_STORAGE_KEY);
  const allUsers = Object.values(usersMap);

  const todayKey = new Date(nowMs).toISOString().slice(0, 10);
  let onlineUsers = 0;
  let newRegistrationsToday = 0;
  let totalCompletedSessions = 0;

  const enrichedUsers: AdminUserListItem[] = allUsers.map((u) => {
    const presence = computeLocalPresenceStatus(u.lastActiveAt, nowMs);
    if (presence === 'online') onlineUsers += 1;
    if (toUtcDateKey(u.registeredAt) === todayKey) newRegistrationsToday += 1;

    const learning = learningMap[u.uid] || defaultLearningRecord();
    const sessionsCount = learning.sessions.length;
    totalCompletedSessions += sessionsCount;

    const avgWpm =
      sessionsCount > 0
        ? Math.round(
            learning.sessions.reduce((sum, s) => sum + (s.wpm || 0), 0) / sessionsCount
          )
        : null;
    const totalXp = learning.sessions.reduce((sum, s) => sum + (s.xpEarned || 0), 0);

    return {
      id: u.uid,
      name: u.name,
      email: u.email,
      role: 'user',
      isActive: true,
      emailVerified: false,
      lastLoginAt: u.lastLoginAt,
      lastActiveAt: u.lastActiveAt,
      createdAt: u.registeredAt,
      updatedAt: u.lastActiveAt,
      loginHistory: [...(u.loginHistory || [])],
      presence,
      learningSummary: {
        totalPracticeSessions: sessionsCount,
        averageWpm: avgWpm,
        totalXp,
        currentStreak: computeStreaks(learning.sessions.map((s) => s.completedAt)).currentStreak,
      },
    };
  });

  enrichedUsers.sort(
    (a, b) =>
      new Date(b.lastActiveAt || b.createdAt).getTime() -
      new Date(a.lastActiveAt || a.createdAt).getTime()
  );

  const normalizedSearch = (params?.search || '').trim().toLowerCase();
  const filtered = normalizedSearch
    ? enrichedUsers.filter(
        (u) =>
          u.name.toLowerCase().includes(normalizedSearch) ||
          u.email.toLowerCase().includes(normalizedSearch)
      )
    : enrichedUsers;

  const limit = Math.max(1, Math.min(50, params?.limit ?? 15));
  const page = Math.max(1, params?.page ?? 1);
  const start = (page - 1) * limit;
  const pagedUsers = filtered.slice(start, start + limit);

  const recentActivity = readAllActivityEvents().slice(0, 20);

  return {
    overview: {
      totalUsers: allUsers.length,
      onlineUsers,
      offlineUsers: Math.max(0, allUsers.length - onlineUsers),
      newRegistrationsToday,
      totalCompletedSessions,
      generatedAt: new Date(nowMs).toISOString(),
    },
    users: pagedUsers,
    pagination: {
      page,
      limit,
      total: filtered.length,
      totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
    },
    recentActivity,
  };
}

