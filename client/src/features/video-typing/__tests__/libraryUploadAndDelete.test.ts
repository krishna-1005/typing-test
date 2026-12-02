import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { VideoLessonCard } from '../components/VideoLessonCard';
import { DeleteLessonDialog } from '../components/DeleteLessonDialog';
import { VideoTypingPage } from '../pages/VideoTypingPage';
import { defaultLessons } from '../data/lessonRegistry';
import {
  COMPLETED_LESSONS_STORAGE_KEY,
  UPLOADED_LESSONS_STORAGE_KEY,
  isUserOwnedUploadedLesson,
  loadCompletedLessonIds,
  loadPersistedUploadedLessons,
  performDeleteUploadedLesson,
  saveCompletedLessonIds,
  savePersistedUploadedLessons,
} from '../utils/lessonLibrary';
import { extractUploadedVideoId } from '../services/transcribeService';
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

function makeUploadedLesson(overrides: Partial<VideoLesson> = {}): VideoLesson {
  return {
    id: 'upload-100',
    title: 'Morning Coffee Dialogue',
    sceneTitle: 'Morning Coffee Dialogue',
    contentTitle: 'Everyday English',
    description: 'Uploaded dialogue practice clip.',
    category: 'recent-movies',
    difficulty: 'intermediate',
    audioLanguage: 'en',
    transcriptLanguage: 'en',
    isUserUpload: true,
    license: 'User Uploaded (Authorized Personal Practice)',
    licenseStatus: 'user-uploaded',
    videoUrl: '/api/transcribe/video/video-100-abc.mp4',
    durationMs: 24000,
    segments: [
      {
        id: 'seg-1',
        sentenceIndex: 0,
        startMs: 0,
        endMs: 3000,
        text: 'Would you like another cup of coffee?',
      },
    ],
    ...overrides,
  };
}

describe('Video Library Persistent Upload & User-Uploaded Card Deletion', () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    const storage = createMemoryStorage();
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: storage,
        scrollTo: vi.fn(),
      },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'localStorage', {
      value: storage,
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'window', {
      value: originalWindow,
      configurable: true,
      writable: true,
    });
  });

  it('always renders the persistent Upload Video button in both empty and populated libraries', () => {
    // 1. Empty library state
    const emptyHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/practice/video'] },
        React.createElement(VideoTypingPage)
      )
    );

    expect(emptyHtml).toContain('data-testid="persistent-upload-button"');
    expect(emptyHtml).toContain('Upload Video');

    // 2. Populated library state with persisted uploaded cards
    const uploadedOne = makeUploadedLesson({
      id: 'upload-1',
      title: 'Airport Check-In Clip',
      videoUrl: '/api/transcribe/video/video-111.mp4',
    });
    const uploadedTwo = makeUploadedLesson({
      id: 'upload-2',
      title: 'Team Standup Clip',
      category: 'tv-shows',
      videoUrl: '/api/transcribe/video/video-222.mp4',
    });
    savePersistedUploadedLessons([uploadedOne, uploadedTwo]);

    const populatedHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/practice/video'] },
        React.createElement(VideoTypingPage)
      )
    );

    expect(populatedHtml).toContain('data-testid="persistent-upload-button"');
    expect(populatedHtml).toContain('Upload Video');
    expect(populatedHtml).toContain('Airport Check-In Clip');
    expect(populatedHtml).toContain('Team Standup Clip');
    expect(populatedHtml).toContain('aria-label="Delete Airport Check-In Clip"');
    expect(populatedHtml).toContain('aria-label="Delete Team Standup Clip"');
    expect(populatedHtml).toContain('Showing 2 clips');
  });

  it('exposes Delete ONLY on user-uploaded cards and never on shared or built-in cards', () => {
    const userCard = makeUploadedLesson({ title: 'My Custom Clip' });
    const sharedCard = makeUploadedLesson({
      id: 'shared-1',
      title: 'Official Licensed Studio Clip',
      isUserUpload: false,
      licenseStatus: 'licensed',
      category: 'recent-movies',
      videoUrl: 'https://example.com/licensed.mp4',
    });

    for (const builtin of defaultLessons) {
      expect(isUserOwnedUploadedLesson(builtin)).toBe(false);
    }

    const userCardHtml = renderToStaticMarkup(
      React.createElement(VideoLessonCard, {
        lesson: userCard,
        onSelect: vi.fn(),
        onDelete: vi.fn(),
      })
    );
    expect(userCardHtml).toContain('aria-label="Delete My Custom Clip"');
    expect(userCardHtml).toContain('Start Practice');
    expect(userCardHtml).toContain('Delete');

    const sharedCardHtml = renderToStaticMarkup(
      React.createElement(VideoLessonCard, {
        lesson: sharedCard,
        onSelect: vi.fn(),
        onDelete: vi.fn(),
      })
    );
    expect(sharedCardHtml).not.toContain('aria-label="Delete Official Licensed Studio Clip"');
    expect(sharedCardHtml).toContain('Start Practice');
  });

  it('renders DeleteLessonDialog with exact video title and error state cleanly', () => {
    const lesson = makeUploadedLesson({ title: 'Evening News Segment' });

    const confirmHtml = renderToStaticMarkup(
      React.createElement(DeleteLessonDialog, {
        lesson,
        isDeleting: false,
        errorMessage: null,
        onCancel: vi.fn(),
        onConfirm: vi.fn(),
      })
    );
    expect(confirmHtml).toContain('Delete Uploaded Video');
    expect(confirmHtml).toContain('Evening News Segment');
    expect(confirmHtml).toContain('Cancel');
    expect(confirmHtml).toContain('Delete Video');

    const errorHtml = renderToStaticMarkup(
      React.createElement(DeleteLessonDialog, {
        lesson,
        isDeleting: false,
        errorMessage: 'Server temporarily unavailable while deleting video.',
        onCancel: vi.fn(),
        onConfirm: vi.fn(),
      })
    );
    expect(errorHtml).toContain('Server temporarily unavailable while deleting video.');
  });

  it('deletes user-uploaded lessons from server and localStorage, and keeps cards intact on server error', async () => {
    const lessonA = makeUploadedLesson({
      id: 'upload-a',
      title: 'Clip Alpha',
      videoUrl: '/api/transcribe/video/video-alpha-1.mp4',
    });
    const lessonB = makeUploadedLesson({
      id: 'upload-b',
      title: 'Clip Beta',
      videoUrl: '/api/transcribe/video/video-beta-2.mp4',
    });

    savePersistedUploadedLessons([lessonA, lessonB]);
    saveCompletedLessonIds(new Set(['upload-a', 'upload-b']));

    // 1. Server failure leaves card & localStorage untouched
    const failingDelete = vi.fn().mockRejectedValue(new Error('HTTP 500 Disk busy'));
    await expect(
      performDeleteUploadedLesson({
        lesson: lessonA,
        uploadedLessons: [lessonA, lessonB],
        completedLessonIds: new Set(['upload-a', 'upload-b']),
        deleteRemoteVideo: failingDelete,
      })
    ).rejects.toThrow('HTTP 500 Disk busy');

    expect(loadPersistedUploadedLessons().map((l) => l.id)).toEqual(['upload-a', 'upload-b']);
    expect(loadCompletedLessonIds().has('upload-a')).toBe(true);

    // 2. Non-user-owned card rejection never invokes server delete
    const systemCard = makeUploadedLesson({
      id: 'system-1',
      isUserUpload: false,
      licenseStatus: 'licensed',
      category: 'anime',
    });
    const spyDelete = vi.fn().mockResolvedValue(undefined);
    await expect(
      performDeleteUploadedLesson({
        lesson: systemCard,
        uploadedLessons: [lessonA, lessonB],
        completedLessonIds: new Set(['upload-a', 'upload-b']),
        deleteRemoteVideo: spyDelete,
      })
    ).rejects.toThrow('Shared or built-in lessons cannot be deleted.');
    expect(spyDelete).not.toHaveBeenCalled();

    // 3. Successful server delete removes card, transcript data, and completion state persistently
    const deletedVideoIds: string[] = [];
    const result = await performDeleteUploadedLesson({
      lesson: lessonA,
      uploadedLessons: [lessonA, lessonB],
      completedLessonIds: new Set(['upload-a', 'upload-b']),
      deleteRemoteVideo: async (id) => {
        deletedVideoIds.push(id);
      },
    });

    expect(deletedVideoIds).toEqual(['video-alpha-1.mp4']);
    expect(result.uploadedLessons.map((l) => l.id)).toEqual(['upload-b']);
    expect(Array.from(result.completedLessonIds)).toEqual(['upload-b']);

    // Verify simulated page refresh reads clean persisted localStorage
    expect(loadPersistedUploadedLessons().map((l) => l.id)).toEqual(['upload-b']);
    expect(Array.from(loadCompletedLessonIds())).toEqual(['upload-b']);
    expect(localStorage.getItem(UPLOADED_LESSONS_STORAGE_KEY)).not.toContain('video-alpha-1.mp4');
    expect(localStorage.getItem(COMPLETED_LESSONS_STORAGE_KEY)).not.toContain('upload-a');
  });

  it('extracts backend videoId cleanly only for server-uploaded video URLs', () => {
    expect(extractUploadedVideoId('/api/transcribe/video/video-123-abc.mp4')).toBe(
      'video-123-abc.mp4'
    );
    expect(extractUploadedVideoId('/api/transcribe/video/video-123-abc.mp4?t=1')).toBe(
      'video-123-abc.mp4'
    );
    expect(extractUploadedVideoId('blob:http://localhost:5173/uuid-123')).toBeNull();
    expect(extractUploadedVideoId('/samples/builtin.mp4')).toBeNull();
  });
});

