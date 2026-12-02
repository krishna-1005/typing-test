import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ThemeProvider } from '../../context/ThemeContext';
import { GuideProvider } from '../../context/GuideContext';
import { ErrorBoundary } from '../../components/common/ErrorBoundary';
import { AppLayout } from '../../components/layout/AppLayout';
import { LandingPage } from '../../pages/LandingPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { VideoTypingPage } from '../../features/video-typing/pages/VideoTypingPage';
import { PracticePlaceholderPage } from '../../pages/PracticePlaceholderPage';
import { NotFoundPage } from '../../pages/NotFoundPage';
import { normalizeApiBaseUrl, resolveApiUrl, resolveMediaUrl } from '../api';
import { TranscribeService } from '../../features/video-typing/services/transcribeService';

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

function renderRoute(initialEntry: string): string {
  return renderToStaticMarkup(
    React.createElement(
      ErrorBoundary,
      null,
      React.createElement(
        ThemeProvider,
        null,
        React.createElement(
          GuideProvider,
          null,
          React.createElement(
            MemoryRouter,
            { initialEntries: [initialEntry] },
            React.createElement(
              Routes,
              null,
              React.createElement(Route, { path: '/', element: React.createElement(LandingPage) }),
              React.createElement(Route, { path: '/features', element: React.createElement(LandingPage) }),
              React.createElement(Route, { path: '/pricing', element: React.createElement(LandingPage) }),
              React.createElement(Route, { path: '/about', element: React.createElement(LandingPage) }),
              React.createElement(
                Route,
                { element: React.createElement(AppLayout) },
                React.createElement(Route, { path: '/dashboard', element: React.createElement(DashboardPage) }),
                React.createElement(Route, { path: '/practice/video', element: React.createElement(VideoTypingPage) }),
                React.createElement(Route, { path: '/analytics', element: React.createElement(PracticePlaceholderPage) }),
                React.createElement(Route, { path: '/profile', element: React.createElement(PracticePlaceholderPage) }),
                React.createElement(Route, { path: '/settings', element: React.createElement(PracticePlaceholderPage) }),
                React.createElement(Route, { path: '/practice/listening', element: React.createElement(PracticePlaceholderPage) }),
                React.createElement(Route, { path: '/vocabulary', element: React.createElement(PracticePlaceholderPage) }),
                React.createElement(Route, { path: '/challenges', element: React.createElement(PracticePlaceholderPage) }),
                React.createElement(Route, { path: '/leaderboard', element: React.createElement(PracticePlaceholderPage) }),
                React.createElement(Route, { path: '/tutor', element: React.createElement(PracticePlaceholderPage) }),
                React.createElement(Route, { path: '/speaking', element: React.createElement(PracticePlaceholderPage) })
              ),
              React.createElement(Route, { path: '*', element: React.createElement(NotFoundPage) })
            )
          )
        )
      )
    )
  );
}

describe('Frontend Production Readiness Checks', () => {
  const originalWindow = globalThis.window;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    const storage = createMemoryStorage();
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: storage,
        matchMedia: () => ({ matches: true }),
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
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('renders every public, app, nested, and 404 route without blank screens or crashes', () => {
    const routeExpectations: Array<[string, string]> = [
      ['/', 'VocaLearn'],
      ['/features', 'VocaLearn'],
      ['/dashboard', 'Daily Listening Goal'],
      ['/practice/video', 'Video-Based English Practice'],
      ['/analytics', 'Session History &amp; Metrics'],
      ['/profile', 'Learner Profile'],
      ['/settings', 'Workspace Settings'],
      ['/practice/listening', 'Listening Comprehension'],
      ['/vocabulary', 'Vocabulary Vault'],
      ['/challenges', 'Focused Challenges'],
      ['/leaderboard', 'Peer Benchmarks'],
      ['/tutor', 'AI Pronunciation'],
      ['/speaking', 'Shadowing Studio'],
      ['/nonexistent-route', 'Page not found'],
    ];

    for (const [route, expectedSnippet] of routeExpectations) {
      const html = renderRoute(route);
      expect(html).toContain(expectedSnippet);
      expect(html).not.toContain('Something went wrong');
    }
  });

  it('resolves API and media URLs cleanly and forwards delete ownership headers', async () => {
    expect(normalizeApiBaseUrl(undefined)).toBe('/api');
    expect(normalizeApiBaseUrl('/')).toBe('/api');
    expect(normalizeApiBaseUrl('/api/')).toBe('/api');
    expect(normalizeApiBaseUrl('https://vocalearn-tb0w.onrender.com')).toBe(
      'https://vocalearn-tb0w.onrender.com/api'
    );
    expect(normalizeApiBaseUrl('"https://vocalearn-tb0w.onrender.com/"')).toBe(
      'https://vocalearn-tb0w.onrender.com/api'
    );
    expect(normalizeApiBaseUrl('vocalearn-tb0w.onrender.com')).toBe(
      'https://vocalearn-tb0w.onrender.com/api'
    );
    expect(normalizeApiBaseUrl('https://vocalearn-tb0w.onrender.com/api/')).toBe(
      'https://vocalearn-tb0w.onrender.com/api'
    );
    expect(resolveApiUrl('/health')).toBe('/api/health');
    expect(resolveApiUrl('/api/health')).toBe('/api/health');
    expect(resolveApiUrl('/transcribe/status')).toBe('/api/transcribe/status');
    expect(resolveMediaUrl('/api/transcribe/video/video-1.mp4')).toBe(
      '/api/transcribe/video/video-1.mp4'
    );
    expect(resolveMediaUrl('blob:http://localhost:5173/test')).toBe(
      'blob:http://localhost:5173/test'
    );

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, deleted: true }),
    });
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    const service = new TranscribeService();
    await service.deleteUploadedVideo('/api/transcribe/video/video-1.mp4', 'owner-hmac-123');

    expect(mockFetch).toHaveBeenCalledWith('/api/transcribe/video/video-1.mp4', {
      method: 'DELETE',
      headers: { 'x-upload-delete-token': 'owner-hmac-123' },
    });

    // Server error raises explicit error so UI retains the card
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ success: false, error: 'FORBIDDEN_DELETE' }),
    }) as unknown as typeof fetch;

    await expect(
      service.deleteUploadedVideo('/api/transcribe/video/video-1.mp4', 'wrong-token')
    ).rejects.toThrow('FORBIDDEN_DELETE');
  });

  it('renders ErrorBoundary recovery fallback when a component throws', () => {
    const derivedState = ErrorBoundary.getDerivedStateFromError(new Error('Boom!'));
    expect(derivedState.hasError).toBe(true);
    expect(derivedState.errorMessage).toBe('Boom!');
  });
});

