import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ThemeProvider } from '../../context/ThemeContext';
import { AuthProvider, type AuthProviderInitialState } from '../../context/AuthContext';
import { GuideProvider } from '../../context/GuideContext';
import { ErrorBoundary } from '../../components/common/ErrorBoundary';
import { RequireAdmin } from '../../components/common/RouteGuards';
import { AppLayout } from '../../components/layout/AppLayout';
import { LandingPage } from '../../pages/LandingPage';
import { LoginPage } from '../../pages/LoginPage';
import { RegisterPage } from '../../pages/RegisterPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { AdminDashboardPage } from '../../pages/AdminDashboardPage';
import { collectLocalMigrationPayload } from '../migrationService';
import { COMPLETED_LESSONS_STORAGE_KEY } from '../../features/video-typing/utils/lessonLibrary';
import { SESSION_HISTORY_STORAGE_KEY } from '../sessionHistoryService';
import { resolveDevUserRole } from '../../config/firebase';
import {
  computeLocalPresenceStatus,
  DEMO_ACTIVITY_STORAGE_KEY,
  DEMO_USERS_STORAGE_KEY,
  getLocalAdminSnapshot,
  getUserLearningSnapshot,
  saveDemoPracticeSession,
  syncDemoUserOnAuth,
  touchDemoUserHeartbeat,
} from '../demoActivityStore';
import {
  evaluatePasswordRules,
  getPresenceBadgeMeta,
  type PublicUserDTO,
  type UserLearningDataDTO,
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

const sampleLearningData: UserLearningDataDTO = {
  totalPracticeSessions: 3,
  completedLessonIds: ['movie-1', 'movie-2'],
  averageWpm: 62,
  bestWpm: 74,
  averageAccuracy: 94.5,
  totalXp: 420,
  totalPracticeSeconds: 360,
  totalSentencesCompleted: 18,
  currentStreak: 3,
  longestStreak: 5,
  lastPracticeDateKey: '2026-12-02',
  achievements: [
    {
      id: 'first-session',
      title: 'First Dictation',
      description: 'Completed your first video listening typing session.',
      earnedAt: '2026-12-01T10:00:00.000Z',
    },
  ],
  preferences: {
    dailyGoalMinutes: 20,
    targetWpm: 65,
    theme: 'dark',
  },
  uploadedLessons: [],
};

const sampleRegularUser: PublicUserDTO = {
  id: 'fb-uid-101',
  name: 'Alex Learner',
  email: 'alex@example.com',
  role: 'user',
  isActive: true,
  emailVerified: false,
  lastLoginAt: '2026-12-02T10:00:00.000Z',
  lastActiveAt: '2026-12-02T10:05:00.000Z',
  createdAt: '2026-11-20T09:00:00.000Z',
  updatedAt: '2026-12-02T10:05:00.000Z',
};

const sampleAdminUser: PublicUserDTO = {
  ...sampleRegularUser,
  id: 'fb-adm-001',
  name: 'Morgan Admin',
  email: 'admin@vocalearn.app',
  role: 'admin',
};

function renderWithAuth(initialEntry: string, initialAuth?: AuthProviderInitialState): string {
  return renderToStaticMarkup(
    React.createElement(
      ErrorBoundary,
      null,
      React.createElement(
        ThemeProvider,
        null,
        React.createElement(
          AuthProvider,
          { initialAuth: { isLoading: false, ...initialAuth } },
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
                React.createElement(Route, { path: '/login', element: React.createElement(LoginPage) }),
                React.createElement(Route, {
                  path: '/register',
                  element: React.createElement(RegisterPage),
                }),
                React.createElement(
                  Route,
                  { element: React.createElement(AppLayout) },
                  React.createElement(Route, {
                    path: '/dashboard',
                    element: React.createElement(DashboardPage),
                  }),
                  React.createElement(Route, {
                    path: '/admin',
                    element: React.createElement(
                      RequireAdmin,
                      null,
                      React.createElement(AdminDashboardPage)
                    ),
                  })
                )
              )
            )
          )
        )
      )
    )
  );
}

describe('Firebase Auth UI, Local Demo Store & Dev Admin Checks', () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    const localStorage = createMemoryStorage();
    (globalThis as unknown as { window: Window }).window = {
      localStorage,
      matchMedia: () => ({
        matches: false,
        addEventListener: () => {},
        removeEventListener: () => {},
      }),
    } as unknown as Window;
  });

  afterEach(() => {
    (globalThis as unknown as { window: Window }).window = originalWindow;
  });

  it('renders dedicated Login and Register views and preserves Guest Mode cleanly', () => {
    const loginHtml = renderWithAuth('/login', { user: null });
    expect(loginHtml).toContain('Welcome back');
    expect(loginHtml).toContain('Continue practicing as guest without signing in');
    expect(loginHtml).not.toContain('Forgot password');

    const registerHtml = renderWithAuth('/register', { user: null });
    expect(registerHtml).toContain('Create your account');
    expect(registerHtml).toContain('At least 8 characters');
  });

  it('shows Login/Get Started when logged out and restricts /admin to dev admin role', () => {
    const landingGuest = renderWithAuth('/', { user: null });
    expect(landingGuest).toContain('Login');
    expect(landingGuest).toContain('Get Started');
    expect(landingGuest).not.toContain('Morgan Admin');

    const dashboardRegular = renderWithAuth('/dashboard', {
      user: sampleRegularUser,
      learningData: sampleLearningData,
      sessions: [],
    });
    expect(dashboardRegular).toContain('Alex Learner');
    expect(dashboardRegular).toContain('Firebase Demo Account');
    expect(dashboardRegular).not.toContain('Admin Dashboard');

    const regularOnAdmin = renderWithAuth('/admin', {
      user: sampleRegularUser,
      learningData: sampleLearningData,
      sessions: [],
    });
    expect(regularOnAdmin).not.toContain('Development Demo Admin View');

    const adminHtml = renderWithAuth('/admin', {
      user: sampleAdminUser,
      learningData: sampleLearningData,
      sessions: [],
    });
    expect(adminHtml).toContain('Development Demo Admin View');
    expect(adminHtml).toContain('Local Registered Users');
    expect(adminHtml).toContain('Local Browser Scope');
    expect(adminHtml).toContain('Morgan Admin');
  });

  it('never allows users to grant admin role via localStorage', () => {
    globalThis.window.localStorage.setItem(
      DEMO_USERS_STORAGE_KEY,
      JSON.stringify({
        'fb-uid-1': {
          uid: 'fb-uid-1',
          name: 'Tamper User',
          email: 'user@example.com',
          role: 'admin',
          isAdmin: true,
        },
      })
    );

    expect(resolveDevUserRole('user@example.com', 'admin@example.com')).toBe('user');
    expect(resolveDevUserRole('admin@example.com', 'admin@example.com')).toBe('admin');
    expect(resolveDevUserRole('admin@example.com', '')).toBe('user');
  });

  it('tracks non-sensitive local demo metadata, login history, sessions, and binary presence without credentials', () => {
    syncDemoUserOnAuth({
      uid: 'uid-alice',
      name: 'Alice Demo',
      email: 'alice@example.com',
      mode: 'register',
    });
    syncDemoUserOnAuth({
      uid: 'uid-alice',
      name: 'Alice Demo',
      email: 'alice@example.com',
      mode: 'login',
    });
    touchDemoUserHeartbeat('uid-alice');

    saveDemoPracticeSession({
      uid: 'uid-alice',
      name: 'Alice Demo',
      email: 'alice@example.com',
      session: {
        clientSessionId: 'sess-fb-1',
        lessonId: 'movie-1',
        lessonTitle: 'Taxi Talk',
        difficulty: 'intermediate',
        practiceMode: 'strict',
        listeningMode: 'smart-sentence',
        wpm: 64,
        netWpm: 62,
        accuracy: 96.4,
        elapsedSeconds: 40,
        sentenceCount: 5,
        xpEarned: 120,
        completedAt: new Date().toISOString(),
      },
    });

    // Multi-user isolation: Bob has zero of Alice's sessions
    syncDemoUserOnAuth({
      uid: 'uid-bob',
      name: 'Bob Demo',
      email: 'bob@example.com',
      mode: 'register',
    });
    expect(getUserLearningSnapshot('uid-alice').sessions).toHaveLength(1);
    expect(getUserLearningSnapshot('uid-bob').sessions).toHaveLength(0);

    // Inspect localStorage directly to confirm zero passwords or Firebase tokens are stored
    const rawUsers = globalThis.window.localStorage.getItem(DEMO_USERS_STORAGE_KEY) || '';
    const rawActivity = globalThis.window.localStorage.getItem(DEMO_ACTIVITY_STORAGE_KEY) || '';
    expect(rawUsers).not.toContain('password');
    expect(rawUsers).not.toContain('idToken');
    expect(rawUsers).not.toContain('"role"');
    expect(rawActivity).not.toContain('rawKeystrokes');

    const adminSnap = getLocalAdminSnapshot({ search: 'Alice' });
    expect(adminSnap.overview.totalUsers).toBe(2);
    expect(adminSnap.overview.totalCompletedSessions).toBe(1);
    expect(adminSnap.users).toHaveLength(1);
    expect(adminSnap.users[0].email).toBe('alice@example.com');
    expect(adminSnap.users[0].loginHistory?.length).toBe(2);
    expect(adminSnap.users[0].learningSummary.totalPracticeSessions).toBe(1);
    expect(adminSnap.users[0].presence).toBe('online');
  });

  it('evaluates presence thresholds and password rules accurately', () => {
    const now = Date.now();
    expect(computeLocalPresenceStatus(new Date(now - 30_000).toISOString(), now)).toBe('online');
    expect(computeLocalPresenceStatus(new Date(now - 3 * 60_000).toISOString(), now)).toBe('offline');
    expect(getPresenceBadgeMeta('online').label).toBe('Online');
    expect(getPresenceBadgeMeta('offline').label).toBe('Offline');

    expect(evaluatePasswordRules('weak').every((r) => r.met)).toBe(false);
    expect(evaluatePasswordRules('StrongPass#2026').every((r) => r.met)).toBe(true);
  });

  it('collects non-destructive guest migration snapshots cleanly', () => {
    globalThis.window.localStorage.setItem(
      COMPLETED_LESSONS_STORAGE_KEY,
      JSON.stringify(['lesson-alpha'])
    );
    globalThis.window.localStorage.setItem(
      SESSION_HISTORY_STORAGE_KEY,
      JSON.stringify([
        {
          id: 'sess-local-1',
          lessonId: 'lesson-alpha',
          lessonTitle: 'Alpha Scene',
          difficulty: 'intermediate',
          practiceMode: 'strict',
          listeningMode: 'smart-sentence',
          overallMetrics: {
            wpm: 58,
            netWpm: 56,
            accuracy: 95.2,
            errorCount: 1,
            elapsedSeconds: 45,
            correctChars: 120,
            totalTypedChars: 124,
            completionProgress: 100,
          },
          sentenceResults: [{ segmentId: '1' }, { segmentId: '2' }],
          totalReplays: 0,
          xpEarned: 60,
          completedAt: '2026-12-02T09:00:00.000Z',
        },
      ])
    );

    const snapshot = collectLocalMigrationPayload();
    expect(snapshot.hasEligibleData).toBe(true);
    expect(snapshot.completedLessonIds).toEqual(['lesson-alpha']);
    expect(snapshot.sessions[0].wpm).toBe(58);
    expect(snapshot.sessions[0].sentenceCount).toBe(2);
  });
});
