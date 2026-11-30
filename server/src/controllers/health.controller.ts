import { Request, Response } from 'express';

export const getHealth = (_req: Request, res: Response): void => {
  res.status(200).json({
    success: true,
    status: 'healthy',
    service: 'VocaLearn API Engine',
    tagline: 'Learn English. Listen Better. Type Faster.',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
  });
};

export const getStatus = (_req: Request, res: Response): void => {
  res.status(200).json({
    success: true,
    status: 'online',
    modules: {
      health: { enabled: true, status: 'operational' },
      videoTypingEngine: { enabled: true, status: 'ready_for_phase3' },
      aiTutor: { enabled: false, status: 'phase10_planned' },
      listeningComprehension: { enabled: false, status: 'phase7_planned' },
      vocabularyBuilder: { enabled: false, status: 'phase8_planned' },
      gamification: { enabled: false, status: 'phase9_planned' },
      speakingPractice: { enabled: false, status: 'phase11_planned' },
    },
    serverTime: new Date().toISOString(),
  });
};

