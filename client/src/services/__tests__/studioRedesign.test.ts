import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ThemeProvider } from '../../context/ThemeContext';
import { GuideProvider } from '../../context/GuideContext';
import { LandingPage } from '../../pages/LandingPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { SessionResults } from '../../features/video-typing/components/SessionResults';
import { TypingStats } from '../../features/video-typing/components/TypingStats';
import { TypingWorkspace } from '../../features/video-typing/components/TypingWorkspace';
import { TranscriptDisplay } from '../../features/video-typing/components/TranscriptDisplay';
import {
  clearSessionHistory,
  getDashboardAnalytics,
  getPreviousSessionForComparison,
  recordPracticeSession,
  loadSessionHistory,
} from '../sessionHistoryService';
import type { LessonSessionReport } from '../../features/video-typing/types';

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

function makeReport(overrides?: Partial<LessonSessionReport>): LessonSessionReport {
  return {
    lessonId: 'demo-lesson-1',
    lessonTitle: 'Modern Dialogue Sample',
    difficulty: 'intermediate',
    practiceMode: 'strict',
    overallMetrics: {
      wpm: 68,
      netWpm: 65,
      accuracy: 96.4,
      rawAccuracy: 95.0,
      elapsedSeconds: 45,
      totalKeystrokes: 220,
      correctCharacters: 212,
      rawErrors: 10,
      unresolvedErrors: 2,
      correctedErrors: 8,
      completionPercentage: 100,
      isComplete: true,
    },
    sentenceResults: [
      {
        segmentId: 'seg-1',
        sentenceIndex: 0,
        targetText: 'Hey! How are you doing today?',
        typedText: 'hey how are you doing today',
        metrics: {
          wpm: 68,
          netWpm: 65,
          accuracy: 96.4,
          rawAccuracy: 95.0,
          elapsedSeconds: 45,
          totalKeystrokes: 220,
          correctCharacters: 212,
          rawErrors: 10,
          unresolvedErrors: 2,
          correctedErrors: 8,
          completionPercentage: 100,
          isComplete: true,
        },
        replayCount: 0,
      },
    ],
    totalReplays: 0,
    xpEarned: 85,
    completedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('VocaLearn Studio Redesign — Session History & UI Verification', () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    const localStorage = createMemoryStorage();
    (globalThis as unknown as { window: Record<string, unknown> }).window = {
      localStorage,
      matchMedia: () => ({
        matches: false,
        media: '',
        addEventListener: () => {},
        removeEventListener: () => {},
      }),
    };
  });

  afterEach(() => {
    clearSessionHistory();
    (globalThis as unknown as { window: typeof globalThis.window }).window = originalWindow;
  });

  it('returns honest empty analytics with zero fabricated data when no sessions exist', () => {
    const analytics = getDashboardAnalytics(15);

    expect(analytics.totalSessions).toBe(0);
    expect(analytics.averageWpm).toBeNull();
    expect(analytics.averageAccuracy).toBeNull();
    expect(analytics.bestWpm).toBeNull();
    expect(analytics.streakDays).toBe(0);
    expect(analytics.totalXp).toBe(0);
    expect(analytics.dailyChart).toEqual([]);
    expect(analytics.recentSessions).toEqual([]);
    expect(analytics.wpmDeltaVsPrevious).toBeNull();
  });

  it('persists real sessions, calculates accurate averages, and tracks previous-session deltas', () => {
    const olderTime = new Date(Date.now() - 86_400_000).toISOString();
    const todayTime = new Date().toISOString();

    recordPracticeSession(
      makeReport({
        completedAt: olderTime,
        xpEarned: 60,
        overallMetrics: {
          ...makeReport().overallMetrics,
          wpm: 50,
          netWpm: 48,
          accuracy: 92.0,
          elapsedSeconds: 60,
        },
      }),
      'smart-sentence'
    );

    recordPracticeSession(
      makeReport({
        completedAt: todayTime,
        xpEarned: 90,
        overallMetrics: {
          ...makeReport().overallMetrics,
          wpm: 70,
          netWpm: 68,
          accuracy: 98.0,
          elapsedSeconds: 120,
        },
      }),
      'continuous'
    );

    const history = loadSessionHistory();
    expect(history).toHaveLength(2);

    const analytics = getDashboardAnalytics(15);
    expect(analytics.totalSessions).toBe(2);
    expect(analytics.averageWpm).toBe(60);
    expect(analytics.bestWpm).toBe(70);
    expect(analytics.averageAccuracy).toBe(95.0);
    expect(analytics.totalXp).toBe(150);
    expect(analytics.streakDays).toBe(2);
    expect(analytics.wpmDeltaVsPrevious).toBe(20);
    expect(analytics.accuracyDeltaVsPrevious).toBe(6.0);

    const previous = getPreviousSessionForComparison('demo-lesson-1', todayTime);
    expect(previous).not.toBeNull();
    expect(previous?.completedAt).toBe(olderTime);
  });

  it('renders LandingPage with editorial tagline and interactive listening preview', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(
          ThemeProvider,
          null,
          React.createElement(
            GuideProvider,
            null,
            React.createElement(LandingPage)
          )
        )
      )
    );

    expect(html).toContain('Train your ears.');
    expect(html).toContain('Find your rhythm.');
    expect(html).toContain('Master English.');
    expect(html).toContain('Smart Sentence');
    expect(html).toContain('Continuous');
    expect(html).not.toContain('50,000+');
  });

  it('renders DashboardPage honestly in empty state without hardcoded mock values', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(
          ThemeProvider,
          null,
          React.createElement(
            GuideProvider,
            null,
            React.createElement(DashboardPage)
          )
        )
      )
    );

    expect(html).toContain('No recorded sessions yet');
    expect(html).not.toContain('1,420 XP');
    expect(html).not.toContain('58 WPM');
    expect(html).not.toContain('98.2%');
  });

  it('renders DashboardPage populated from real localStorage session records', () => {
    recordPracticeSession(
      makeReport({
        lessonTitle: 'Inception Dockside Scene',
        overallMetrics: {
          ...makeReport().overallMetrics,
          wpm: 74,
          netWpm: 72,
          accuracy: 97.5,
        },
      }),
      'smart-sentence'
    );

    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(
          ThemeProvider,
          null,
          React.createElement(
            GuideProvider,
            null,
            React.createElement(DashboardPage)
          )
        )
      )
    );

    expect(html).toContain('Inception Dockside Scene');
    expect(html).toContain('74 WPM');
    expect(html).toContain('97.5%');
  });

  it('renders SessionResults comparison delta only when real previousSession exists', () => {
    const currentReport = makeReport({
      overallMetrics: {
        ...makeReport().overallMetrics,
        wpm: 70,
        netWpm: 66,
        accuracy: 97.0,
      },
    });

    const withoutPrevHtml = renderToStaticMarkup(
      React.createElement(SessionResults, {
        report: currentReport,
        previousSession: null,
        onRetry: () => {},
        onBackToDashboard: () => {},
      })
    );

    expect(withoutPrevHtml).toContain('Gross Speed');
    expect(withoutPrevHtml).toContain('Net Speed');
    expect(withoutPrevHtml).toContain('Word Precision');
    expect(withoutPrevHtml).not.toContain('vs previous');

    const prevSession = recordPracticeSession(
      makeReport({
        completedAt: new Date(Date.now() - 60_000).toISOString(),
        overallMetrics: {
          ...makeReport().overallMetrics,
          wpm: 58,
          netWpm: 54,
          accuracy: 94.0,
        },
      })
    );

    const withPrevHtml = renderToStaticMarkup(
      React.createElement(SessionResults, {
        report: currentReport,
        previousSession: prevSession,
        onRetry: () => {},
        onBackToDashboard: () => {},
      })
    );

    expect(withPrevHtml).toContain('+12 WPM vs previous (54)');
    expect(withPrevHtml).toContain('+3% accuracy vs previous');
  });

  it('renders compact TypingStats strip with N/A pre-practice and live values during active practice', () => {
    const idleMetrics = makeReport().overallMetrics;
    const prePracticeMetrics = {
      ...idleMetrics,
      wpm: 0,
      netWpm: 0,
      accuracy: null,
      rawAccuracy: null,
      elapsedSeconds: 0,
      totalKeystrokes: 0,
      correctCharacters: 0,
      rawErrors: 0,
      unresolvedErrors: 0,
      correctedErrors: 0,
      completionPercentage: 0,
      isComplete: false,
    };

    const idleHtml = renderToStaticMarkup(
      React.createElement(TypingStats, {
        metrics: prePracticeMetrics,
        sessionStatus: 'idle',
        completedSentences: 0,
        totalSentences: 5,
      })
    );

    expect(idleHtml).toContain('N/A');
    expect(idleHtml).toContain('00:00');
    expect(idleHtml).toContain('0%');

    const activeHtml = renderToStaticMarkup(
      React.createElement(TypingStats, {
        metrics: idleMetrics,
        sessionStatus: 'active',
        completedSentences: 2,
        totalSentences: 5,
      })
    );

    expect(activeHtml).toContain('65');
    expect(activeHtml).toContain('96.4%');
    expect(activeHtml).toContain('2');
    expect(activeHtml).toContain('/ 5');
  });

  it('renders a single inline dot-typing surface without a separate Live Character Check box or second input', () => {
    const emptyHtml = renderToStaticMarkup(
      React.createElement(TypingWorkspace, {
        targetSentence: 'Listen to this phrase.',
        typed: '',
        isActive: true,
        onInput: () => {},
        onSubmit: () => {},
        onReplay: () => {},
        isTranscriptRevealed: false,
        onToggleRevealTranscript: () => {},
        mode: 'strict',
      })
    );

    // Exactly one real input inside the unified inline surface and zero separate Live Character Check panel
    const inputMatches = emptyHtml.match(/<input\b/g) || [];
    expect(inputMatches).toHaveLength(1);
    expect(emptyHtml).not.toContain('Live Character Check');
    expect(emptyHtml).toContain('data-inline-typing-surface="true"');
    expect(emptyHtml).toContain('data-inline-caret="true"');
    expect(emptyHtml).toContain('data-placeholder-dot="true"');

    const typedHtml = renderToStaticMarkup(
      React.createElement(TypingWorkspace, {
        targetSentence: 'Listen to this phrase.',
        typed: 'Listen',
        isActive: true,
        onInput: () => {},
        onSubmit: () => {},
        onReplay: () => {},
        isTranscriptRevealed: false,
        onToggleRevealTranscript: () => {},
        mode: 'strict',
      })
    );

    expect(typedHtml).toContain('data-inline-status="correct"');
    expect(typedHtml).not.toContain('Live Character Check');
    expect(typedHtml).toContain('data-placeholder-dot="true"');
  });

  it('renders timeline previous and next navigation steppers when wired in TranscriptDisplay', () => {
    const html = renderToStaticMarkup(
      React.createElement(TranscriptDisplay, {
        segments: [
          { id: 's1', sentenceIndex: 0, startMs: 0, endMs: 3000, text: 'First phrase.' },
          { id: 's2', sentenceIndex: 1, startMs: 3000, endMs: 6000, text: 'Second phrase.' },
        ],
        activeSegmentIndex: 0,
        completedSegmentIndices: new Set<number>(),
        onSegmentClick: () => {},
        isRevealed: false,
        onToggleReveal: () => {},
        onPreviousClip: () => {},
        onNextClip: () => {},
        canGoPrevious: false,
        canGoNext: true,
      })
    );

    expect(html).toContain('aria-label="Previous sentence clip"');
    expect(html).toContain('aria-label="Next sentence clip"');
  });

  it('renders mobile video quick-jump action inside TypingWorkspace when onScrollToVideo handler is provided', () => {
    const html = renderToStaticMarkup(
      React.createElement(TypingWorkspace, {
        targetSentence: 'Watch and type together.',
        typed: '',
        isActive: true,
        onInput: () => {},
        onSubmit: () => {},
        onReplay: () => {},
        isTranscriptRevealed: false,
        onToggleRevealTranscript: () => {},
        mode: 'strict',
        onScrollToVideo: () => {},
      })
    );

    expect(html).toContain('title="Jump back to video player"');
    expect(html).toContain('Video');
  });

  it('marks optional punctuation and lowercase correct inline while preserving revealed transcript', () => {
    const html = renderToStaticMarkup(
      React.createElement(TypingWorkspace, {
        targetSentence: "Don't worry!",
        typed: 'dont worry',
        isActive: true,
        onInput: () => {},
        onSubmit: () => {},
        onReplay: () => {},
        isTranscriptRevealed: true,
        onToggleRevealTranscript: () => {},
        mode: 'strict',
      })
    );

    expect(html).toContain('data-inline-status="correct"');
    expect(html).not.toContain('data-inline-status="incorrect"');
    expect(html).not.toContain('data-placeholder-dot="true"');
    // Original preserved transcript remains unchanged for display
    expect(html).toContain('Don&#x27;t worry!');
  });
});

