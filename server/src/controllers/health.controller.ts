import { Request, Response } from 'express';
import { config } from '../config/env.js';
import { audioExtractionService } from '../services/audioExtractionService.js';
import { speechToTextService } from '../services/speechToTextService.js';

export const getHealth = async (_req: Request, res: Response): Promise<void> => {
  const ffmpeg = await audioExtractionService.checkAvailability();
  const asrConfigured = speechToTextService.isConfigured();

  res.status(200).json({
    success: true,
    status: 'healthy',
    service: 'VocaLearn API Engine',
    tagline: 'Learn English. Listen Better. Type Faster.',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: '1.0.0',
    environment: config.nodeEnv,
    checks: {
      ffmpegAvailable: ffmpeg.available,
      asrConfigured,
    },
  });
};

export const getStatus = async (_req: Request, res: Response): Promise<void> => {
  const ffmpeg = await audioExtractionService.checkAvailability();
  const provider = speechToTextService.getActiveProvider();

  res.status(200).json({
    success: true,
    status: 'online',
    modules: {
      health: { enabled: true, status: 'operational' },
      videoTypingEngine: {
        enabled: true,
        status: ffmpeg.available && Boolean(provider) ? 'operational' : 'degraded',
      },
      authentication: { enabled: true, status: 'firebase_client' },
      aiTutor: { enabled: false, status: 'planned' },
      listeningComprehension: { enabled: false, status: 'planned' },
      vocabularyBuilder: { enabled: false, status: 'planned' },
      gamification: { enabled: false, status: 'planned' },
      speakingPractice: { enabled: false, status: 'planned' },
    },
    serverTime: new Date().toISOString(),
  });
};
