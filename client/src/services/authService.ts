/**
 * VocaLearn — Firebase Email/Password & Google Authentication Service & Shared Auth Types
 * Handles registration, login, Google Sign-In (popup with redirect fallback), persistence,
 * and sign-out strictly via Firebase Authentication
 * (no Firestore, no Realtime Database, no passwords/ID tokens in localStorage).
 */

import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  getAdditionalUserInfo,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile as firebaseUpdateProfile,
  type Unsubscribe,
  type User as FirebaseUser,
} from 'firebase/auth';
import { getFirebaseAuth, isFirebaseConfigured, resolveDevUserRole } from '../config/firebase';
import type { VideoLesson } from '../features/video-typing/types';

export type UserRole = 'user' | 'admin';
export type PresenceStatus = 'online' | 'offline';

export interface PasswordRuleStatus {
  label: string;
  met: boolean;
}

export function evaluatePasswordRules(password: string): PasswordRuleStatus[] {
  return [
    { label: 'At least 8 characters', met: password.length >= 8 },
    { label: 'One uppercase letter (A-Z)', met: /[A-Z]/.test(password) },
    { label: 'One lowercase letter (a-z)', met: /[a-z]/.test(password) },
    { label: 'One number (0-9)', met: /[0-9]/.test(password) },
    { label: 'One special character (!@#$...)', met: /[^A-Za-z0-9]/.test(password) },
  ];
}

export function getPresenceBadgeMeta(presence: PresenceStatus): {
  label: string;
  dotClass: string;
  pillClass: string;
} {
  if (presence === 'online') {
    return {
      label: 'Online',
      dotClass: 'bg-emerald-500 animate-pulse',
      pillClass:
        'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    };
  }
  return {
    label: 'Offline',
    dotClass: 'bg-slate-400',
    pillClass: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  };
}

export interface PublicUserDTO {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  isActive: boolean;
  emailVerified: boolean;
  lastLoginAt: string | null;
  lastActiveAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AchievementDTO {
  id: string;
  title: string;
  description: string;
  earnedAt: string;
}

export interface UserPreferencesDTO {
  dailyGoalMinutes: number;
  targetWpm: number;
  theme: 'light' | 'dark' | 'system';
}

export interface UserLearningDataDTO {
  totalPracticeSessions: number;
  completedLessonIds: string[];
  averageWpm: number;
  bestWpm: number;
  averageAccuracy: number | null;
  totalXp: number;
  totalPracticeSeconds: number;
  totalSentencesCompleted: number;
  currentStreak: number;
  longestStreak: number;
  lastPracticeDateKey: string | null;
  achievements: AchievementDTO[];
  preferences: UserPreferencesDTO;
  uploadedLessons: VideoLesson[];
}

export interface ServerPracticeSessionDTO {
  _id?: string;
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
}

export interface AdminOverviewDTO {
  totalUsers: number;
  onlineUsers: number;
  offlineUsers: number;
  newRegistrationsToday: number;
  totalCompletedSessions: number;
  generatedAt: string;
}

export interface AdminUserListItem extends PublicUserDTO {
  presence: PresenceStatus;
  loginHistory?: string[];
  learningSummary: {
    totalPracticeSessions: number;
    averageWpm: number | null;
    totalXp: number;
    currentStreak: number;
  };
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminActivityEventDTO {
  id: string;
  type: 'USER_REGISTERED' | 'USER_LOGGED_IN' | 'PRACTICE_COMPLETED' | string;
  timestamp: string;
  metadata?: Record<string, unknown>;
  user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
  };
}

const GOOGLE_REDIRECT_CONTEXT_KEY = 'vocalearn_google_redirect_context_v1';
const GOOGLE_REDIRECT_CONTEXT_TTL_MS = 15 * 60 * 1000;

const POPUP_FALLBACK_REDIRECT_CODES = new Set([
  'auth/popup-blocked',
  'auth/operation-not-supported-in-this-environment',
]);

export type GoogleSignInOutcome =
  | { status: 'signed-in'; user: FirebaseUser; isNewUser: boolean }
  | { status: 'redirecting' };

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

let inFlightRedirectResolution: Promise<{
  user: FirebaseUser;
  isNewUser: boolean;
} | null> | null = null;

export function saveGoogleRedirectTarget(returnTo?: string): void {
  const storage = getSafeSessionStorage();
  if (!storage) return;
  const cleanTarget =
    returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : null;
  if (!cleanTarget) return;
  try {
    storage.setItem(
      GOOGLE_REDIRECT_CONTEXT_KEY,
      JSON.stringify({ returnTo: cleanTarget, createdAt: Date.now() })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function getStoredGoogleRedirectTarget(): string | null {
  const storage = getSafeSessionStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(GOOGLE_REDIRECT_CONTEXT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { returnTo?: string; createdAt?: number };
    if (
      !parsed?.returnTo ||
      typeof parsed.returnTo !== 'string' ||
      !parsed.returnTo.startsWith('/') ||
      parsed.returnTo.startsWith('//')
    ) {
      storage.removeItem(GOOGLE_REDIRECT_CONTEXT_KEY);
      return null;
    }
    if (
      typeof parsed.createdAt === 'number' &&
      Date.now() - parsed.createdAt > GOOGLE_REDIRECT_CONTEXT_TTL_MS
    ) {
      storage.removeItem(GOOGLE_REDIRECT_CONTEXT_KEY);
      return null;
    }
    return parsed.returnTo;
  } catch {
    return null;
  }
}

export function clearStoredGoogleRedirectTarget(): void {
  const storage = getSafeSessionStorage();
  if (!storage) return;
  try {
    storage.removeItem(GOOGLE_REDIRECT_CONTEXT_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export function resolveFirebaseUserEmail(fbUser: FirebaseUser): string {
  const primary = (fbUser.email || '').trim().toLowerCase();
  if (primary) return primary;
  const providerEmail = fbUser.providerData?.find((entry) => Boolean(entry?.email))?.email || '';
  return providerEmail.trim().toLowerCase();
}

function getFirebaseErrorCode(err: unknown): string {
  return err && typeof err === 'object' && 'code' in err
    ? String((err as { code?: string }).code)
    : '';
}

function createGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

function mapFirebaseAuthError(err: unknown): Error {
  const code = getFirebaseErrorCode(err);

  switch (code) {
    case 'auth/email-already-in-use':
      return new Error('An account with this email address already exists.');
    case 'auth/invalid-email':
      return new Error('Please enter a valid email address.');
    case 'auth/weak-password':
      return new Error('Password is too weak. Please satisfy all password requirements.');
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return new Error('Invalid email or password.');
    case 'auth/user-disabled':
      return new Error('This account has been disabled in Firebase Authentication.');
    case 'auth/too-many-requests':
      return new Error('Too many failed attempts. Please wait a few minutes and try again.');
    case 'auth/network-request-failed':
      return new Error('Network error communicating with Firebase Authentication.');
    case 'auth/popup-closed-by-user':
      return new Error('Google sign-in popup was closed before completing. Please try again.');
    case 'auth/cancelled-popup-request':
      return new Error('Another sign-in window is already open. Please finish or retry.');
    case 'auth/popup-blocked':
      return new Error('Sign-in popup was blocked by your browser.');
    case 'auth/operation-not-supported-in-this-environment':
      return new Error('Popup sign-in is not supported in this browser environment.');
    case 'auth/account-exists-with-different-credential':
      return new Error(
        'An account already exists with this email using a different sign-in method. Sign in with your email and password instead.'
      );
    case 'auth/unauthorized-domain':
      return new Error(
        'This domain is not authorized for Google Sign-In in Firebase Console (Authentication -> Settings -> Authorized domains).'
      );
    case 'auth/operation-not-allowed':
      return new Error(
        'This sign-in provider is not enabled in your Firebase project Authentication settings.'
      );
    default:
      return err instanceof Error ? err : new Error('Authentication failed. Please try again.');
  }
}

export function firebaseUserToPublicDTO(
  fbUser: FirebaseUser,
  overrides?: {
    name?: string;
    lastLoginAt?: string | null;
    lastActiveAt?: string | null;
    createdAt?: string;
  }
): PublicUserDTO {
  const email = resolveFirebaseUserEmail(fbUser);
  const displayName =
    overrides?.name ||
    (fbUser.displayName || '').trim() ||
    email.split('@')[0] ||
    'Learner';
  const nowIso = new Date().toISOString();

  return {
    id: fbUser.uid,
    name: displayName,
    email,
    role: resolveDevUserRole(email),
    avatar: fbUser.photoURL || undefined,
    isActive: true,
    emailVerified: fbUser.emailVerified,
    lastLoginAt: overrides?.lastLoginAt ?? fbUser.metadata.lastSignInTime ?? nowIso,
    lastActiveAt: overrides?.lastActiveAt ?? nowIso,
    createdAt: overrides?.createdAt ?? fbUser.metadata.creationTime ?? nowIso,
    updatedAt: nowIso,
  };
}

export const authService = {
  isConfigured(): boolean {
    return isFirebaseConfigured();
  },

  async registerWithFirebase(input: {
    name: string;
    email: string;
    password: string;
    rememberMe?: boolean;
  }): Promise<FirebaseUser> {
    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error(
        'Firebase Authentication is not configured yet. Add VITE_FIREBASE_* keys to client/.env or continue as guest.'
      );
    }

    try {
      await setPersistence(
        auth,
        input.rememberMe !== false ? browserLocalPersistence : browserSessionPersistence
      );
      const cred = await createUserWithEmailAndPassword(
        auth,
        input.email.trim().toLowerCase(),
        input.password
      );
      const cleanName = input.name.trim();
      if (cleanName) {
        await firebaseUpdateProfile(cred.user, { displayName: cleanName });
      }
      return cred.user;
    } catch (err) {
      throw mapFirebaseAuthError(err);
    }
  },

  async loginWithFirebase(input: {
    email: string;
    password: string;
    rememberMe?: boolean;
  }): Promise<FirebaseUser> {
    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error(
        'Firebase Authentication is not configured yet. Add VITE_FIREBASE_* keys to client/.env or continue as guest.'
      );
    }

    try {
      await setPersistence(
        auth,
        input.rememberMe !== false ? browserLocalPersistence : browserSessionPersistence
      );
      const cred = await signInWithEmailAndPassword(
        auth,
        input.email.trim().toLowerCase(),
        input.password
      );
      return cred.user;
    } catch (err) {
      throw mapFirebaseAuthError(err);
    }
  },

  async loginWithGoogleWithFirebase(input?: {
    rememberMe?: boolean;
    returnTo?: string;
  }): Promise<GoogleSignInOutcome> {
    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error(
        'Firebase Authentication is not configured yet. Add VITE_FIREBASE_* keys to client/.env or continue as guest.'
      );
    }

    const provider = createGoogleProvider();

    try {
      await setPersistence(
        auth,
        input?.rememberMe !== false ? browserLocalPersistence : browserSessionPersistence
      );
      const cred = await signInWithPopup(auth, provider);
      clearStoredGoogleRedirectTarget();
      const additionalInfo = getAdditionalUserInfo(cred);
      return {
        status: 'signed-in',
        user: cred.user,
        isNewUser: Boolean(additionalInfo?.isNewUser),
      };
    } catch (err) {
      const code = getFirebaseErrorCode(err);
      if (POPUP_FALLBACK_REDIRECT_CODES.has(code)) {
        saveGoogleRedirectTarget(input?.returnTo);
        try {
          await signInWithRedirect(auth, provider);
          return { status: 'redirecting' };
        } catch (redirectErr) {
          clearStoredGoogleRedirectTarget();
          throw mapFirebaseAuthError(redirectErr);
        }
      }
      throw mapFirebaseAuthError(err);
    }
  },

  async resolveGoogleRedirectResult(): Promise<{
    user: FirebaseUser;
    isNewUser: boolean;
  } | null> {
    const auth = getFirebaseAuth();
    if (!auth) return null;

    if (inFlightRedirectResolution) {
      return inFlightRedirectResolution;
    }

    inFlightRedirectResolution = (async () => {
      try {
        const result = await getRedirectResult(auth);
        if (!result?.user) {
          return null;
        }
        const additionalInfo = getAdditionalUserInfo(result);
        return {
          user: result.user,
          isNewUser: Boolean(additionalInfo?.isNewUser),
        };
      } catch (err) {
        clearStoredGoogleRedirectTarget();
        throw mapFirebaseAuthError(err);
      }
    })();

    try {
      return await inFlightRedirectResolution;
    } finally {
      inFlightRedirectResolution = null;
    }
  },

  async logoutFromFirebase(): Promise<void> {
    const auth = getFirebaseAuth();
    if (!auth) return;
    await signOut(auth);
  },

  async updateFirebaseDisplayName(input: { name?: string; avatar?: string }): Promise<void> {
    const auth = getFirebaseAuth();
    if (!auth || !auth.currentUser) return;
    await firebaseUpdateProfile(auth.currentUser, {
      ...(input.name ? { displayName: input.name } : {}),
      ...(input.avatar !== undefined ? { photoURL: input.avatar || null } : {}),
    });
  },

  subscribeToAuthState(callback: (fbUser: FirebaseUser | null) => void): Unsubscribe {
    const auth = getFirebaseAuth();
    if (!auth) {
      callback(null);
      return () => {};
    }
    return onAuthStateChanged(auth, callback);
  },
};
