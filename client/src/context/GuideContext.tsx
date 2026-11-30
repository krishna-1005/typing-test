import React, { createContext, useContext, useEffect, useState } from 'react';
import type { GuideStep } from '../types';

interface GuideContextType {
  isGuideOpen: boolean;
  openGuide: () => void;
  closeGuide: () => void;
  toggleGuide: () => void;
  visitedPages: string[];
  markVisited: (path: string) => void;
  hasVisited: (path: string) => boolean;
  steps: GuideStep[];
  completeStep: (stepId: string) => void;
  resetProgress: () => void;
  completedStepsCount: number;
}

const GuideContext = createContext<GuideContextType | undefined>(undefined);

const VISITED_PAGES_KEY = 'vocalearn_visited_pages';
const GUIDE_STEPS_KEY = 'vocalearn_guide_steps';

const INITIAL_STEPS: GuideStep[] = [
  {
    id: 'explore-dashboard',
    title: 'Explore Master Dashboard',
    description: 'Review core metrics, activity charts, and system status.',
    category: 'onboarding',
    completed: true,
    actionUrl: '/dashboard',
  },
  {
    id: 'verify-api',
    title: 'Verify Full-Stack API Connection',
    description: 'Check the real-time backend health check and uptime indicator.',
    category: 'onboarding',
    completed: false,
    actionUrl: '/dashboard',
  },
  {
    id: 'toggle-theme',
    title: 'Test Dark & Light Mode',
    description: 'Try the theme toggle in the top bar to verify persistence.',
    category: 'review',
    completed: false,
  },
  {
    id: 'preview-video-typing',
    title: 'Inspect Module 1: Video Typing Engine',
    description: 'Navigate to Video Typing practice to review the upcoming engine specs.',
    category: 'practice',
    completed: false,
    actionUrl: '/practice/video',
  },
  {
    id: 'review-learning-modules',
    title: 'Tour Listening & Vocabulary Modules',
    description: 'Review the architecture and features designed for upcoming phases.',
    category: 'practice',
    completed: false,
    actionUrl: '/practice/listening',
  },
];

export const GuideProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  // Visited pages persistence
  const [visitedPages, setVisitedPages] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem(VISITED_PAGES_KEY);
      return stored ? JSON.parse(stored) : ['/dashboard'];
    } catch {
      return ['/dashboard'];
    }
  });

  // Steps persistence
  const [steps, setSteps] = useState<GuideStep[]>(() => {
    try {
      const stored = localStorage.getItem(GUIDE_STEPS_KEY);
      return stored ? JSON.parse(stored) : INITIAL_STEPS;
    } catch {
      return INITIAL_STEPS;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(VISITED_PAGES_KEY, JSON.stringify(visitedPages));
    } catch (err) {
      console.warn('Failed to save visited pages to localStorage', err);
    }
  }, [visitedPages]);

  useEffect(() => {
    try {
      localStorage.setItem(GUIDE_STEPS_KEY, JSON.stringify(steps));
    } catch (err) {
      console.warn('Failed to save guide steps to localStorage', err);
    }
  }, [steps]);

  const markVisited = (path: string) => {
    setVisitedPages((prev) => {
      if (prev.includes(path)) return prev;
      return [...prev, path];
    });
  };

  const hasVisited = (path: string): boolean => {
    return visitedPages.includes(path);
  };

  const completeStep = (stepId: string) => {
    setSteps((prev) =>
      prev.map((step) =>
        step.id === stepId ? { ...step, completed: true } : step
      )
    );
  };

  const resetProgress = () => {
    setVisitedPages(['/dashboard']);
    setSteps(INITIAL_STEPS);
    localStorage.removeItem(VISITED_PAGES_KEY);
    localStorage.removeItem(GUIDE_STEPS_KEY);
  };

  const completedStepsCount = steps.filter((s) => s.completed).length;

  return (
    <GuideContext.Provider
      value={{
        isGuideOpen,
        openGuide: () => setIsGuideOpen(true),
        closeGuide: () => setIsGuideOpen(false),
        toggleGuide: () => setIsGuideOpen((prev) => !prev),
        visitedPages,
        markVisited,
        hasVisited,
        steps,
        completeStep,
        resetProgress,
        completedStepsCount,
      }}
    >
      {children}
    </GuideContext.Provider>
  );
};

export const useGuide = (): GuideContextType => {
  const context = useContext(GuideContext);
  if (!context) {
    throw new Error('useGuide must be used within a GuideProvider');
  }
  return context;
};
