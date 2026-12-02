import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { AuthProvider } from '../../context/AuthContext';
import { LoginPage } from '../../pages/LoginPage';
import { RegisterPage } from '../../pages/RegisterPage';
import {
  clearPendingUpload,
  savePendingUpload,
} from '../../features/video-typing/services/pendingUploadService';
import {
  DEMO_USERS_STORAGE_KEY,
  getLocalAdminSnapshot,
  syncDemoUserOnAuth,
} from '../demoActivityStore';
import { resolveDevUserRole } from '../../config/firebase';

const firebaseMocks = vi.hoisted(() => {
  const setCustomParametersMock = vi.fn();
  const providerInstances: Array<{ setCustomParameters: typeof setCustomParametersMock }> = [];

  class MockGoogleAuthProvider {
    setCustomParameters = setCustomParametersMock;
    constructor() {
      providerInstances.push(this);
    }
  }

  return {
    getFirebaseAuthMock: vi.fn(),
    isFirebaseConfiguredMock: vi.fn(() => true),
    setPersistenceMock: vi.fn(async () => undefined),
    signInWithPopupMock: vi.fn(),
    signInWithRedirectMock: vi.fn(async () => undefined),
    getRedirectResultMock: vi.fn(),
    getAdditionalUserInfoMock: vi.fn(),
    setCustomParametersMock,
    providerInstances,
    MockGoogleAuthProvider,
  };
});

vi.mock('firebase/auth', () => ({
  browserLocalPersistence: { type: 'LOCAL' },
  browserSessionPersistence: { type: 'SESSION' },
  createUserWithEmailAndPassword: vi.fn(),
  getAdditionalUserInfo: firebaseMocks.getAdditionalUserInfoMock,
  getRedirectResult: firebaseMocks.getRedirectResultMock,
  GoogleAuthProvider: firebaseMocks.MockGoogleAuthProvider,
  onAuthStateChanged: vi.fn(() => () => {}),
  setPersistence: firebaseMocks.setPersistenceMock,
  signInWithEmailAndPassword: vi.fn(),
  signInWithPopup: firebaseMocks.signInWithPopupMock,
  signInWithRedirect: firebaseMocks.signInWithRedirectMock,
  signOut: vi.fn(async () => undefined),
  updateProfile: vi.fn(async () => undefined),
}));

vi.mock('../../config/firebase', async () => {
  const actual = await vi.importActual<typeof import('../../config/firebase')>('../../config/firebase');
  return {
    ...actual,
    getFirebaseAuth: firebaseMocks.getFirebaseAuthMock,
    isFirebaseConfigured: firebaseMocks.isFirebaseConfiguredMock,
  };
});

import {
  authService,
  clearStoredGoogleRedirectTarget,
  firebaseUserToPublicDTO,
  getStoredGoogleRedirectTarget,
} from '../authService';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('Firebase Google Sign-In Integration', () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    vi.clearAllMocks();
    firebaseMocks.providerInstances.length = 0;
    firebaseMocks.getFirebaseAuthMock.mockReturnValue({ app: { name: '[DEFAULT]' } });

    const localStorage = createMemoryStorage();
    const sessionStorage = createMemoryStorage();
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage,
        sessionStorage,
        scrollTo: vi.fn(),
        matchMedia: () => ({
          matches: false,
          addEventListener: () => {},
          removeEventListener: () => {},
        }),
      },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'localStorage', {
      value: localStorage,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'sessionStorage', {
      value: sessionStorage,
      configurable: true,
      writable: true,
    });
    clearStoredGoogleRedirectTarget();
    clearPendingUpload();
  });

  afterEach(() => {
    clearStoredGoogleRedirectTarget();
    clearPendingUpload();
    Object.defineProperty(globalThis, 'window', {
      value: originalWindow,
      configurable: true,
      writable: true,
    });
  });

  it('uses GoogleAuthProvider + signInWithPopup with select_account prompt and persistence', async () => {
    const mockFbUser = {
      uid: 'google-uid-1',
      email: 'Elena.Learner@gmail.com',
      displayName: 'Elena Learner',
      photoURL: 'https://lh3.googleusercontent.com/a/elena-photo',
      emailVerified: true,
      providerData: [{ providerId: 'google.com', email: 'Elena.Learner@gmail.com' }],
      metadata: {
        creationTime: '2026-12-01T10:00:00.000Z',
        lastSignInTime: '2026-12-02T07:00:00.000Z',
      },
    };
    const fakeCred = { user: mockFbUser };
    firebaseMocks.signInWithPopupMock.mockResolvedValue(fakeCred);
    firebaseMocks.getAdditionalUserInfoMock.mockReturnValue({ isNewUser: true });

    const outcome = await authService.loginWithGoogleWithFirebase({
      rememberMe: false,
      returnTo: '/practice/video?tab=upload',
    });

    expect(firebaseMocks.providerInstances).toHaveLength(1);
    expect(firebaseMocks.setCustomParametersMock).toHaveBeenCalledWith({
      prompt: 'select_account',
    });
    expect(firebaseMocks.setPersistenceMock).toHaveBeenCalledWith(expect.anything(), {
      type: 'SESSION',
    });
    expect(firebaseMocks.signInWithPopupMock).toHaveBeenCalledTimes(1);
    expect(firebaseMocks.signInWithRedirectMock).not.toHaveBeenCalled();
    expect(outcome).toEqual({
      status: 'signed-in',
      user: mockFbUser,
      isNewUser: true,
    });

    const dto = firebaseUserToPublicDTO(mockFbUser as never);
    expect(dto.email).toBe('elena.learner@gmail.com');
    expect(dto.avatar).toBe('https://lh3.googleusercontent.com/a/elena-photo');
    expect(dto.emailVerified).toBe(true);
    expect(dto.role).toBe('user');
  });

  it('falls back to signInWithRedirect on auth/popup-blocked and preserves returnTo without credentials', async () => {
    firebaseMocks.signInWithPopupMock.mockRejectedValue({ code: 'auth/popup-blocked' });

    const outcome = await authService.loginWithGoogleWithFirebase({
      rememberMe: true,
      returnTo: '/practice/video?tab=upload',
    });

    expect(firebaseMocks.signInWithRedirectMock).toHaveBeenCalledTimes(1);
    expect(outcome).toEqual({ status: 'redirecting' });
    expect(getStoredGoogleRedirectTarget()).toBe('/practice/video?tab=upload');

    const rawSession = globalThis.window.sessionStorage.getItem('vocalearn_google_redirect_context_v1') || '';
    expect(rawSession).not.toContain('idToken');
    expect(rawSession).not.toContain('accessToken');
    expect(rawSession).not.toContain('password');
  });

  it('does not redirect on popup-closed-by-user and maps credential-conflict errors clearly', async () => {
    firebaseMocks.signInWithPopupMock.mockRejectedValueOnce({
      code: 'auth/popup-closed-by-user',
    });

    await expect(authService.loginWithGoogleWithFirebase()).rejects.toThrow(
      'Google sign-in popup was closed'
    );
    expect(firebaseMocks.signInWithRedirectMock).not.toHaveBeenCalled();

    firebaseMocks.getRedirectResultMock.mockRejectedValueOnce({
      code: 'auth/account-exists-with-different-credential',
    });
    await expect(authService.resolveGoogleRedirectResult()).rejects.toThrow(
      'already exists with this email using a different sign-in method'
    );
  });

  it('resolves getRedirectResult cleanly for returning Google redirect flows', async () => {
    const redirectUser = {
      uid: 'google-redir-2',
      email: 'marco@example.com',
      displayName: 'Marco Polo',
      photoURL: null,
      emailVerified: true,
      providerData: [{ email: 'marco@example.com' }],
      metadata: {},
    };
    firebaseMocks.getRedirectResultMock.mockResolvedValue({ user: redirectUser });
    firebaseMocks.getAdditionalUserInfoMock.mockReturnValue({ isNewUser: false });

    const resolved = await authService.resolveGoogleRedirectResult();
    expect(resolved).toEqual({ user: redirectUser, isNewUser: false });
  });

  it('renders Continue with Google on LoginPage & RegisterPage with pendingUpload continuity and isolated metadata', () => {
    savePendingUpload({
      fileName: 'keynote.mp4',
      fileSizeBytes: 3_500_000,
      extracted: {
        success: true,
        videoId: 'video-g1.mp4',
        videoUrl: '/api/transcribe/video/video-g1.mp4',
        audioId: 'video-g1_audio.mp3',
        title: 'Keynote Opener',
        durationMs: 24000,
      },
      formMetadata: {
        title: 'Keynote Opener',
        contentTitle: '',
        releaseYear: '',
        description: '',
        category: 'recent-movies',
        animeTitle: '',
        animeTheme: 'character-conversations',
        difficulty: 'intermediate',
        audioLanguage: 'en',
        transcriptLanguage: 'en',
        language: 'en',
        useClipRange: false,
        clipStartSec: 0,
        clipEndSec: 24,
      },
    });

    const loginHtml = renderToStaticMarkup(
      React.createElement(
        AuthProvider,
        { initialAuth: { isLoading: false, user: null } },
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/login'] },
          React.createElement(LoginPage)
        )
      )
    );
    expect(loginHtml).toContain('Continue with Google');
    expect(loginHtml).toContain('or continue with email');
    expect(loginHtml).toContain('keynote.mp4');

    const registerHtml = renderToStaticMarkup(
      React.createElement(
        AuthProvider,
        { initialAuth: { isLoading: false, user: null } },
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/register'] },
          React.createElement(RegisterPage)
        )
      )
    );
    expect(registerHtml).toContain('Continue with Google');
    expect(registerHtml).toContain('keynote.mp4');

    // Google user metadata stays local and strictly excludes secrets or tampered roles
    syncDemoUserOnAuth({
      uid: 'google-uid-1',
      name: 'Elena Learner',
      email: 'elena.learner@gmail.com',
      mode: 'register',
    });
    const adminSnap = getLocalAdminSnapshot({ search: 'elena' });
    expect(adminSnap.overview.totalUsers).toBe(1);
    expect(resolveDevUserRole('elena.learner@gmail.com', 'admin@vocalearn.app')).toBe('user');
    const rawUsers = globalThis.window.localStorage.getItem(DEMO_USERS_STORAGE_KEY) || '';
    expect(rawUsers).not.toContain('"role"');
    expect(rawUsers).not.toContain('idToken');
  });
});

