import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  authService,
  clearStoredGoogleRedirectTarget,
  firebaseUserToPublicDTO,
  resolveFirebaseUserEmail,
  type PublicUserDTO,
  type ServerPracticeSessionDTO,
  type UserLearningDataDTO,
  type UserPreferencesDTO,
} from '../services/authService';
import {
  deleteDemoUploadedLesson,
  getDemoUserMetadata,
  getUserLearningSnapshot,
  migrateGuestDataToDemoUser,
  saveDemoPracticeSession,
  syncDemoUserOnAuth,
  touchDemoUserHeartbeat,
  updateDemoUserPreferences,
  upsertDemoUploadedLesson,
} from '../services/demoActivityStore';
import {
  collectLocalMigrationPayload,
  getMigratedHashForUser,
  markLocalDataMigratedForUser,
} from '../services/migrationService';
import type { VideoLesson } from '../features/video-typing/types';

export interface AuthContextValue {
  user: PublicUserDTO | null;
  learningData: UserLearningDataDTO | null;
  sessions: ServerPracticeSessionDTO[];
  isAuthenticated: boolean;
  isAdmin: boolean;
  isLoading: boolean;
  firebaseConfigured: boolean;
  migrationNotice: string | null;
  dismissMigrationNotice: () => void;
  authError: string | null;
  clearAuthError: () => void;
  login: (input: {
    email: string;
    password: string;
    rememberMe?: boolean;
  }) => Promise<PublicUserDTO>;
  loginWithGoogle: (input?: {
    rememberMe?: boolean;
    returnTo?: string;
  }) => Promise<PublicUserDTO | null>;
  register: (input: {
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
    rememberMe?: boolean;
  }) => Promise<PublicUserDTO>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (input: {
    name?: string;
    avatar?: string;
    preferences?: Partial<UserPreferencesDTO>;
  }) => Promise<void>;
  syncCompletedSession: (
    session: ServerPracticeSessionDTO,
    markCompleted?: boolean
  ) => Promise<void>;
  syncUploadedLesson: (lesson: VideoLesson) => Promise<void>;
  removeUploadedLesson: (lessonId: string) => Promise<void>;
}

const noopAsync = async () => {};

const DEFAULT_AUTH_CONTEXT: AuthContextValue = {
  user: null,
  learningData: null,
  sessions: [],
  isAuthenticated: false,
  isAdmin: false,
  isLoading: false,
  firebaseConfigured: false,
  migrationNotice: null,
  dismissMigrationNotice: () => {},
  authError: null,
  clearAuthError: () => {},
  login: async () => {
    throw new Error('AuthProvider is not mounted.');
  },
  loginWithGoogle: async () => {
    throw new Error('AuthProvider is not mounted.');
  },
  register: async () => {
    throw new Error('AuthProvider is not mounted.');
  },
  logout: noopAsync,
  refreshProfile: noopAsync,
  updateProfile: noopAsync,
  syncCompletedSession: noopAsync,
  syncUploadedLesson: noopAsync,
  removeUploadedLesson: noopAsync,
};

const AuthContext = createContext<AuthContextValue>(DEFAULT_AUTH_CONTEXT);

export interface AuthProviderInitialState {
  user?: PublicUserDTO | null;
  learningData?: UserLearningDataDTO | null;
  sessions?: ServerPracticeSessionDTO[];
  isLoading?: boolean;
  migrationNotice?: string | null;
}

export const AuthProvider: React.FC<{
  children?: React.ReactNode;
  initialAuth?: AuthProviderInitialState;
}> = ({ children, initialAuth }) => {
  const [user, setUser] = useState<PublicUserDTO | null>(() => initialAuth?.user ?? null);
  const [learningData, setLearningData] = useState<UserLearningDataDTO | null>(
    () => initialAuth?.learningData ?? null
  );
  const [sessions, setSessions] = useState<ServerPracticeSessionDTO[]>(
    () => initialAuth?.sessions ?? []
  );
  const [isLoading, setIsLoading] = useState<boolean>(() =>
    initialAuth?.isLoading !== undefined
      ? initialAuth.isLoading
      : typeof window !== 'undefined' &&
        typeof document !== 'undefined' &&
        authService.isConfigured()
  );
  const [migrationNotice, setMigrationNotice] = useState<string | null>(
    () => initialAuth?.migrationNotice ?? null
  );
  const [authError, setAuthError] = useState<string | null>(null);
  const lastHeartbeatAtRef = useRef<number>(0);
  const inFlightManualAuthRef = useRef<boolean>(false);
  const recentManualSyncRef = useRef<{ uid: string; at: number } | null>(null);
  const pendingRedirectSyncRef = useRef<{
    uid: string;
    mode: 'register' | 'login';
  } | null>(null);

  const clearAuthState = useCallback(() => {
    setUser(null);
    setLearningData(null);
    setSessions([]);
    setMigrationNotice(null);
  }, []);

  const dismissMigrationNotice = useCallback(() => {
    setMigrationNotice(null);
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const maybeMigrateGuestData = useCallback((uid: string) => {
    try {
      const payload = collectLocalMigrationPayload();
      // Keep guest uploaded video libraries strictly isolated from signed-in user libraries.
      const guestStatsOnlyPayload = {
        ...payload,
        uploadedLessons: [],
      };
      if (
        guestStatsOnlyPayload.completedLessonIds.length === 0 &&
        guestStatsOnlyPayload.sessions.length === 0 &&
        !guestStatsOnlyPayload.preferences
      ) {
        return;
      }

      const prevHash = getMigratedHashForUser(uid);
      if (prevHash === guestStatsOnlyPayload.sourceHash) return;

      const res = migrateGuestDataToDemoUser({ uid, payload: guestStatsOnlyPayload });
      markLocalDataMigratedForUser(uid, guestStatsOnlyPayload.sourceHash);
      setLearningData(res.learningData);
      setSessions(res.sessions);

      if (res.importedSessions > 0) {
        setMigrationNotice(
          `Imported ${res.importedSessions} completed practice session${
            res.importedSessions === 1 ? '' : 's'
          } from your guest browser stats.`
        );
      }
    } catch {
      // Never wipe guest localStorage if migration encounters an error
    }
  }, []);

  const applyAuthenticatedFirebaseUser = useCallback(
    (
      fbUser: {
        uid: string;
        email: string | null;
        displayName: string | null;
        photoURL: string | null;
        emailVerified: boolean;
        providerData: readonly { email: string | null }[];
        metadata: { creationTime?: string; lastSignInTime?: string };
      },
      mode: 'register' | 'login' | 'session-restore',
      preferredName?: string
    ): PublicUserDTO => {
      const email = resolveFirebaseUserEmail(fbUser as Parameters<typeof resolveFirebaseUserEmail>[0]);
      const existingMeta = getDemoUserMetadata(fbUser.uid);
      const displayName =
        (preferredName || '').trim() ||
        (fbUser.displayName || '').trim() ||
        existingMeta?.name ||
        email.split('@')[0] ||
        'Learner';

      const demoMeta = syncDemoUserOnAuth({
        uid: fbUser.uid,
        name: displayName,
        email,
        mode,
      });

      const dto = firebaseUserToPublicDTO(
        fbUser as Parameters<typeof firebaseUserToPublicDTO>[0],
        {
          name: demoMeta.name,
          lastLoginAt: demoMeta.lastLoginAt,
          lastActiveAt: demoMeta.lastActiveAt,
          createdAt: demoMeta.registeredAt,
        }
      );

      setUser(dto);
      const snapshot = getUserLearningSnapshot(fbUser.uid);
      setLearningData(snapshot.learningData);
      setSessions(snapshot.sessions);
      maybeMigrateGuestData(fbUser.uid);
      lastHeartbeatAtRef.current = Date.now();
      return dto;
    },
    [maybeMigrateGuestData]
  );

  useEffect(() => {
    if (initialAuth) return;
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    let isCancelled = false;
    let unsubscribe: () => void = () => {};

    const bootstrapAuth = async () => {
      try {
        const redirectOutcome = await authService.resolveGoogleRedirectResult();
        if (isCancelled) return;
        if (redirectOutcome?.user) {
          pendingRedirectSyncRef.current = {
            uid: redirectOutcome.user.uid,
            mode: redirectOutcome.isNewUser ? 'register' : 'login',
          };
        }
      } catch (err) {
        if (!isCancelled) {
          setAuthError(
            err instanceof Error
              ? err.message
              : 'Unable to complete Google sign-in. Please try again.'
          );
        }
      }

      if (isCancelled) return;

      unsubscribe = authService.subscribeToAuthState((fbUser) => {
        if (isCancelled || inFlightManualAuthRef.current) {
          return;
        }

        const resolvedEmail = fbUser ? resolveFirebaseUserEmail(fbUser) : '';
        if (!fbUser || !resolvedEmail) {
          clearAuthState();
          setIsLoading(false);
          return;
        }

        let syncMode: 'register' | 'login' | 'session-restore' = 'session-restore';
        if (pendingRedirectSyncRef.current?.uid === fbUser.uid) {
          syncMode = pendingRedirectSyncRef.current.mode;
          pendingRedirectSyncRef.current = null;
        } else if (
          recentManualSyncRef.current?.uid === fbUser.uid &&
          Date.now() - recentManualSyncRef.current.at < 3000
        ) {
          syncMode = 'session-restore';
        }

        applyAuthenticatedFirebaseUser(fbUser, syncMode);
        setIsLoading(false);
      });
    };

    void bootstrapAuth();

    return () => {
      isCancelled = true;
      unsubscribe();
    };
  }, [initialAuth, clearAuthState, applyAuthenticatedFirebaseUser]);

  // Update local demo lastActiveAt every 60s when signed in and tab is visible
  const activeUserId = user?.id ?? null;
  useEffect(() => {
    if (
      !activeUserId ||
      initialAuth ||
      typeof window === 'undefined' ||
      typeof document === 'undefined'
    ) {
      return;
    }

    const beat = () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastHeartbeatAtRef.current < 15_000) return;
      lastHeartbeatAtRef.current = now;
      const lastActiveAt = touchDemoUserHeartbeat(activeUserId);
      setUser((prev) => (prev ? { ...prev, lastActiveAt } : prev));
    };

    const intervalId = window.setInterval(beat, 60_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        beat();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [activeUserId, initialAuth]);

  const login = useCallback(
    async (input: { email: string; password: string; rememberMe?: boolean }) => {
      clearAuthError();
      inFlightManualAuthRef.current = true;
      try {
        const fbUser = await authService.loginWithFirebase(input);
        recentManualSyncRef.current = { uid: fbUser.uid, at: Date.now() };
        const dto = applyAuthenticatedFirebaseUser(fbUser, 'login');
        inFlightManualAuthRef.current = false;
        return dto;
      } catch (err) {
        inFlightManualAuthRef.current = false;
        throw err;
      }
    },
    [applyAuthenticatedFirebaseUser, clearAuthError]
  );

  const loginWithGoogle = useCallback(
    async (input?: { rememberMe?: boolean; returnTo?: string }) => {
      clearAuthError();
      inFlightManualAuthRef.current = true;
      try {
        const outcome = await authService.loginWithGoogleWithFirebase(input);
        if (outcome.status === 'redirecting') {
          inFlightManualAuthRef.current = false;
          return null;
        }
        recentManualSyncRef.current = { uid: outcome.user.uid, at: Date.now() };
        const dto = applyAuthenticatedFirebaseUser(
          outcome.user,
          outcome.isNewUser ? 'register' : 'login'
        );
        inFlightManualAuthRef.current = false;
        return dto;
      } catch (err) {
        inFlightManualAuthRef.current = false;
        throw err;
      }
    },
    [applyAuthenticatedFirebaseUser, clearAuthError]
  );

  const register = useCallback(
    async (input: {
      name: string;
      email: string;
      password: string;
      confirmPassword: string;
      rememberMe?: boolean;
    }) => {
      if (input.password !== input.confirmPassword) {
        throw new Error('Passwords do not match.');
      }
      clearAuthError();
      inFlightManualAuthRef.current = true;
      try {
        const fbUser = await authService.registerWithFirebase({
          name: input.name,
          email: input.email,
          password: input.password,
          rememberMe: input.rememberMe,
        });
        recentManualSyncRef.current = { uid: fbUser.uid, at: Date.now() };
        const dto = applyAuthenticatedFirebaseUser(fbUser, 'register', input.name.trim());
        inFlightManualAuthRef.current = false;
        return dto;
      } catch (err) {
        inFlightManualAuthRef.current = false;
        throw err;
      }
    },
    [applyAuthenticatedFirebaseUser, clearAuthError]
  );

  const logout = useCallback(async () => {
    clearStoredGoogleRedirectTarget();
    clearAuthError();
    try {
      await authService.logoutFromFirebase();
    } finally {
      clearAuthState();
    }
  }, [clearAuthError, clearAuthState]);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    const snapshot = getUserLearningSnapshot(user.id);
    setLearningData(snapshot.learningData);
    setSessions(snapshot.sessions);
  }, [user]);

  const updateProfile = useCallback(
    async (input: {
      name?: string;
      avatar?: string;
      preferences?: Partial<UserPreferencesDTO>;
    }) => {
      if (!user) return;
      if (input.name || input.avatar !== undefined) {
        await authService.updateFirebaseDisplayName({
          name: input.name,
          avatar: input.avatar,
        });
      }
      updateDemoUserPreferences({
        uid: user.id,
        name: input.name,
        preferences: input.preferences,
      });

      setUser((prev) =>
        prev
          ? {
              ...prev,
              name: input.name ? input.name.trim() : prev.name,
              avatar: input.avatar !== undefined ? input.avatar || undefined : prev.avatar,
              updatedAt: new Date().toISOString(),
            }
          : prev
      );
      const snapshot = getUserLearningSnapshot(user.id);
      setLearningData(snapshot.learningData);
      setSessions(snapshot.sessions);
    },
    [user]
  );

  const syncCompletedSession = useCallback(
    async (session: ServerPracticeSessionDTO, markCompleted = true) => {
      if (!user) return;
      const res = saveDemoPracticeSession({
        uid: user.id,
        name: user.name,
        email: user.email,
        session,
        markCompleted,
      });
      setLearningData(res.learningData);
      setSessions(res.sessions);
    },
    [user]
  );

  const syncUploadedLesson = useCallback(
    async (lesson: VideoLesson) => {
      if (!user || !lesson.videoUrl || lesson.videoUrl.startsWith('blob:')) return;
      const uploadedLessons = upsertDemoUploadedLesson(user.id, lesson);
      setLearningData((prev) => (prev ? { ...prev, uploadedLessons } : prev));
    },
    [user]
  );

  const removeUploadedLesson = useCallback(
    async (lessonId: string) => {
      if (!user) return;
      const res = deleteDemoUploadedLesson(user.id, lessonId);
      setLearningData((prev) =>
        prev
          ? {
              ...prev,
              uploadedLessons: res.uploadedLessons,
              completedLessonIds: res.completedLessonIds,
            }
          : prev
      );
    },
    [user]
  );

  const value: AuthContextValue = {
    user,
    learningData,
    sessions,
    isAuthenticated: Boolean(user),
    isAdmin: user?.role === 'admin',
    isLoading,
    firebaseConfigured: authService.isConfigured(),
    migrationNotice,
    dismissMigrationNotice,
    authError,
    clearAuthError,
    login,
    loginWithGoogle,
    register,
    logout,
    refreshProfile,
    updateProfile,
    syncCompletedSession,
    syncUploadedLesson,
    removeUploadedLesson,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
