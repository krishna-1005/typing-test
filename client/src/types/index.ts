export type Theme = 'light' | 'dark' | 'system';

export interface ApiHealthResponse {
  success: boolean;
  status: string;
  service: string;
  tagline: string;
  timestamp: string;
  uptime: number;
  version: string;
  environment: string;
}

export interface ApiStatusResponse {
  success: boolean;
  status: string;
  modules: Record<string, { enabled: boolean; status: string }>;
  serverTime: string;
}

export interface UserStats {
  streakDays: number;
  totalXp: number;
  currentLevel: number;
  avgWpm: number;
  avgAccuracy: number;
  totalPracticeTimeMinutes: number;
  vocabularyLearned: number;
  listeningScore: number;
}

export interface GuideStep {
  id: string;
  title: string;
  description: string;
  category: 'onboarding' | 'practice' | 'review';
  completed: boolean;
  actionUrl?: string;
}

