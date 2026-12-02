/**
 * VocaLearn — Local Learner Profile & Preferences Service
 * Keeps user workspace preferences and optional learner identity purely client-side in localStorage.
 */

export const USER_PROFILE_STORAGE_KEY = 'vocalearn_user_profile_v1';

export interface LearnerProfile {
  name: string;
  email: string;
  dailyGoalMinutes: number;
  targetWpm: number;
  isSignedIn: boolean;
}

export const DEFAULT_PROFILE: LearnerProfile = {
  name: 'Learner',
  email: '',
  dailyGoalMinutes: 15,
  targetWpm: 60,
  isSignedIn: false,
};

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

export function loadLearnerProfile(): LearnerProfile {
  const storage = getSafeStorage();
  if (!storage) return DEFAULT_PROFILE;

  try {
    const raw = storage.getItem(USER_PROFILE_STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw);
    return {
      name: typeof parsed?.name === 'string' && parsed.name.trim() ? parsed.name.trim() : 'Learner',
      email: typeof parsed?.email === 'string' ? parsed.email : '',
      dailyGoalMinutes:
        typeof parsed?.dailyGoalMinutes === 'number' && parsed.dailyGoalMinutes >= 5
          ? parsed.dailyGoalMinutes
          : 15,
      targetWpm:
        typeof parsed?.targetWpm === 'number' && parsed.targetWpm >= 20 ? parsed.targetWpm : 60,
      isSignedIn: Boolean(parsed?.isSignedIn),
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveLearnerProfile(updates: Partial<LearnerProfile>): LearnerProfile {
  const current = loadLearnerProfile();
  const next: LearnerProfile = {
    ...current,
    ...updates,
    name:
      typeof updates.name === 'string'
        ? updates.name.trim() || current.name
        : current.name,
  };

  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.setItem(USER_PROFILE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }
  return next;
}

