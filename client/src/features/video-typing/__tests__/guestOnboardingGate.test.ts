import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { AuthProvider, type AuthProviderInitialState } from '../../../context/AuthContext';
import { VideoTypingPage } from '../pages/VideoTypingPage';
import { VideoUploadForm } from '../components/VideoUploadForm';
import { LoginPage } from '../../../pages/LoginPage';
import { RegisterPage } from '../../../pages/RegisterPage';
import {
  claimPendingUploadForTranscription,
  clearPendingUpload,
  getPendingUpload,
  hasPendingUpload,
  PENDING_UPLOAD_SESSION_KEY,
  resetPendingUploadStatus,
  savePendingUpload,
} from '../services/pendingUploadService';
import { TranscribeService } from '../services/transcribeService';
import { savePersistedUploadedLessons } from '../utils/lessonLibrary';
import {
  getUserLearningSnapshot,
  syncDemoUserOnAuth,
  upsertDemoUploadedLesson,
} from '../../../services/demoActivityStore';
import type { PublicUserDTO, UserLearningDataDTO } from '../../../services/authService';
import type { VideoLesson } from '../types';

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

function makeSampleClip(id: string, title: string): VideoLesson {
  return {
    id,
    title,
    description: `${title} description`,
    category: 'recent-movies',
    difficulty: 'intermediate',
    isUserUpload: true,
    licenseStatus: 'user-uploaded',
    videoUrl: `/api/transcribe/video/${id}.mp4`,
    durationMs: 18000,
    segments: [
      {
        id: 'seg-1',
        sentenceIndex: 0,
        startMs: 0,
        endMs: 3000,
        text: 'Hello there, welcome to VocaLearn.',
      },
    ],
  };
}

function makeUserDto(id: string, name: string, email: string): PublicUserDTO {
  const now = new Date().toISOString();
  return {
    id,
    name,
    email,
    role: 'user',
    isActive: true,
    emailVerified: false,
    lastLoginAt: now,
    lastActiveAt: now,
    createdAt: now,
    updatedAt: now,
  };
}

function makeEmptyLearningData(uploadedLessons: VideoLesson[] = []): UserLearningDataDTO {
  return {
    totalPracticeSessions: 0,
    completedLessonIds: [],
    averageWpm: 0,
    bestWpm: 0,
    averageAccuracy: null,
    totalXp: 0,
    totalPracticeSeconds: 0,
    totalSentencesCompleted: 0,
    currentStreak: 0,
    longestStreak: 0,
    lastPracticeDateKey: null,
    achievements: [],
    preferences: { dailyGoalMinutes: 15, targetWpm: 60, theme: 'system' },
    uploadedLessons,
  };
}

function renderVideoTyping(authState: AuthProviderInitialState): string {
  return renderToStaticMarkup(
    React.createElement(
      AuthProvider,
      { initialAuth: { isLoading: false, ...authState } },
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/practice/video'] },
        React.createElement(VideoTypingPage)
      )
    )
  );
}

describe('Guest-First Onboarding, Upload Auth Gate & Pending Recovery', () => {
  const originalWindow = globalThis.window;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    clearPendingUpload();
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
  });

  afterEach(() => {
    clearPendingUpload();
    Object.defineProperty(globalThis, 'window', {
      value: originalWindow,
      configurable: true,
      writable: true,
    });
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('shows empty library onboarding with prominent Upload Video, drag-and-drop & Browse Files for first-time guest', () => {
    const html = renderVideoTyping({ user: null });

    expect(html).toContain('Start your listening journey');
    expect(html).toContain(
      'Upload a video and turn its dialogue into an interactive English typing exercise.'
    );
    expect(html).toContain('Drag and drop your video file here');
    expect(html).toContain('Browse Files');
    expect(html).toContain('Upload Video &amp; Continue');
    expect(html).not.toContain('No Default Licensed Video Clips Hosted Yet');
  });

  it('redirects pending uploads to the full studio LoginPage without rendering a modal card overlay over VideoUploadForm', () => {
    const saved = savePendingUpload({
      fileName: 'interview-clip.mp4',
      fileSizeBytes: 2_400_000,
      extracted: {
        success: true,
        videoId: 'video-999.mp4',
        videoUrl: '/api/transcribe/video/video-999.mp4',
        deleteToken: 'tok-999',
        audioId: 'video-999_audio.mp3',
        title: 'Tech Interview Snippet',
        durationMs: 14000,
      },
      formMetadata: {
        title: 'Tech Interview Snippet',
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
        clipEndSec: 14,
      },
    });
    expect(saved.status).toBe('awaiting_auth');

    const uploadFormHtml = renderToStaticMarkup(
      React.createElement(
        AuthProvider,
        { initialAuth: { isLoading: false, user: null } },
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(VideoUploadForm, {
            onStartCustomPractice: vi.fn(),
            onCancel: vi.fn(),
          })
        )
      )
    );
    expect(uploadFormHtml).not.toContain('role="dialog"');
    expect(uploadFormHtml).toContain('Continue &amp; Sign In');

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
    expect(loginHtml).toContain('Welcome back');
    expect(loginHtml).toContain('Back to Studio');
    expect(loginHtml).toContain('Video Ready');
    expect(loginHtml).toContain('Tech Interview Snippet');
    expect(loginHtml).toContain('interview-clip.mp4');
    expect(loginHtml).toContain('Sign In &amp; Start Transcription');
    expect(loginHtml).toContain('Create Account');
    expect(loginHtml).toContain('Continue practicing as guest without signing in');
  });

  it('preserves pending upload in sessionStorage across /login and /register without storing passwords or tokens', () => {
    const saved = savePendingUpload({
      fileName: 'dialogue.mp4',
      fileSizeBytes: 1_200_000,
      extracted: {
        success: true,
        videoId: 'video-abc.mp4',
        videoUrl: '/api/transcribe/video/video-abc.mp4',
        audioId: 'video-abc_audio.mp3',
        title: 'Cafe Conversation',
        durationMs: 12000,
      },
      formMetadata: {
        title: 'Cafe Conversation',
        contentTitle: '',
        releaseYear: '',
        description: '',
        category: 'recent-movies',
        animeTitle: '',
        animeTheme: 'character-conversations',
        difficulty: 'beginner',
        audioLanguage: 'en',
        transcriptLanguage: 'en',
        language: 'en',
        useClipRange: false,
        clipStartSec: 0,
        clipEndSec: 12,
      },
    });

    expect(hasPendingUpload()).toBe(true);
    expect(getPendingUpload()?.extracted.audioId).toBe('video-abc_audio.mp3');

    const rawSession = globalThis.window.sessionStorage.getItem(PENDING_UPLOAD_SESSION_KEY) || '';
    expect(rawSession).not.toContain('password');
    expect(rawSession).not.toContain('idToken');
    expect(globalThis.window.localStorage.getItem(PENDING_UPLOAD_SESSION_KEY)).toBeNull();

    // Preserved upload banner remains visible inside VideoUploadForm when guest dismisses prompt
    const uploadFormHtml = renderToStaticMarkup(
      React.createElement(
        AuthProvider,
        { initialAuth: { isLoading: false, user: null } },
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(VideoUploadForm, {
            onStartCustomPractice: vi.fn(),
            onCancel: vi.fn(),
          })
        )
      )
    );
    expect(uploadFormHtml).toContain('Your video is ready: Cafe Conversation');
    expect(uploadFormHtml).toContain('Continue &amp; Sign In');

    // Login & Register pages recognize pending upload for automatic post-auth resumption
    const loginHtml = renderToStaticMarkup(
      React.createElement(
        AuthProvider,
        { initialAuth: { isLoading: false, user: null } },
        React.createElement(MemoryRouter, null, React.createElement(LoginPage))
      )
    );
    expect(loginHtml).toContain('dialogue.mp4');
    expect(loginHtml).toContain('continue transcription automatically');

    const registerHtml = renderToStaticMarkup(
      React.createElement(
        AuthProvider,
        { initialAuth: { isLoading: false, user: null } },
        React.createElement(MemoryRouter, null, React.createElement(RegisterPage))
      )
    );
    expect(registerHtml).toContain('dialogue.mp4');
    expect(registerHtml).toContain('transcribe and start practicing automatically');

    // Atomic single-run lock guarantees transcription starts only once
    const firstClaim = claimPendingUploadForTranscription(saved.pendingId);
    const secondClaim = claimPendingUploadForTranscription(saved.pendingId);
    expect(firstClaim).not.toBeNull();
    expect(firstClaim?.status).toBe('transcribing');
    expect(secondClaim).toBeNull();

    resetPendingUploadStatus(saved.pendingId);
    expect(getPendingUpload()?.status).toBe('awaiting_auth');
  });

  it('calls Stage 2 /api/transcribe/recognize cleanly and surfaces UPLOAD_EXPIRED cleanly when expired', async () => {
    const service = new TranscribeService();

    const mockFetchSuccess = vi.fn().mockResolvedValue({
      ok: true,
      text: async () =>
        JSON.stringify({
          success: true,
          videoId: 'video-1.mp4',
          videoUrl: '/api/transcribe/video/video-1.mp4',
          title: 'Scene 1',
          language: 'en',
          provider: 'Gemini ASR',
          durationMs: 8000,
          rawText: 'Hello world.',
          segments: [{ id: 's1', sentenceIndex: 0, startMs: 0, endMs: 2000, text: 'Hello world.' }],
        }),
    });
    globalThis.fetch = mockFetchSuccess as unknown as typeof fetch;

    const { promise } = service.transcribeExtractedAudio({
      success: true,
      videoId: 'video-1.mp4',
      videoUrl: '/api/transcribe/video/video-1.mp4',
      audioId: 'video-1_audio.mp3',
      title: 'Scene 1',
      durationMs: 8000,
    });
    const res = await promise;
    expect(res.segments).toHaveLength(1);
    expect(mockFetchSuccess).toHaveBeenCalledTimes(1);

    // Expired temp audio file returns helpful re-upload guidance
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      text: async () =>
        JSON.stringify({
          success: false,
          code: 'UPLOAD_EXPIRED',
          error: 'UPLOAD_EXPIRED: Extracted audio file expired.',
        }),
    }) as unknown as typeof fetch;

    const expiredCall = service.transcribeExtractedAudio({
      success: true,
      videoId: 'video-old.mp4',
      videoUrl: '/api/transcribe/video/video-old.mp4',
      audioId: 'video-old_audio.mp3',
      title: 'Old Scene',
      durationMs: 5000,
    });
    await expect(expiredCall.promise).rejects.toThrow('UPLOAD_EXPIRED');
  });

  it('keeps guest uploads, User A library, and User B library strictly isolated without duplicates', () => {
    const guestClip = makeSampleClip('guest-clip-1', 'Guest Only Video');
    savePersistedUploadedLessons([guestClip]);

    syncDemoUserOnAuth({
      uid: 'uid-user-a',
      name: 'User A',
      email: 'a@example.com',
      mode: 'register',
    });
    syncDemoUserOnAuth({
      uid: 'uid-user-b',
      name: 'User B',
      email: 'b@example.com',
      mode: 'register',
    });

    const userAClip = makeSampleClip('user-a-clip-1', 'Alice Private Scene');
    upsertDemoUploadedLesson('uid-user-a', userAClip);
    // Re-upserting same clip ID does not create duplicates
    upsertDemoUploadedLesson('uid-user-a', userAClip);
    expect(getUserLearningSnapshot('uid-user-a').learningData.uploadedLessons).toHaveLength(1);

    // 1. Authenticated User B (with 0 uploads) MUST NOT see Guest's video or User A's video
    const userBHtml = renderVideoTyping({
      user: makeUserDto('uid-user-b', 'User B', 'b@example.com'),
      learningData: makeEmptyLearningData([]),
      sessions: [],
    });
    expect(userBHtml).toContain('Start your listening journey');
    expect(userBHtml).not.toContain('Guest Only Video');
    expect(userBHtml).not.toContain('Alice Private Scene');

    // 2. Authenticated User A sees ONLY User A's clip (not Guest clip)
    const userAHtml = renderVideoTyping({
      user: makeUserDto('uid-user-a', 'User A', 'a@example.com'),
      learningData: getUserLearningSnapshot('uid-user-a').learningData,
      sessions: [],
    });
    expect(userAHtml).toContain('Alice Private Scene');
    expect(userAHtml).not.toContain('Guest Only Video');

    // 3. Guest sees ONLY Guest clip (never User A's clip)
    const guestHtml = renderVideoTyping({ user: null });
    expect(guestHtml).toContain('Guest Only Video');
    expect(guestHtml).not.toContain('Alice Private Scene');
  });
});

