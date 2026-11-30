/**
 * VocaLearn — Transcribe & Video Upload API Routes
 * Endpoints for video upload, audio extraction, Whisper speech-to-text,
 * video streaming with HTTP Range support, and file lifecycle management.
 */

import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { config } from '../config/env';
import { audioExtractionService } from '../services/audioExtractionService';
import { speechToTextService } from '../services/speechToTextService';
import { clipSegmentationService } from '../services/clipSegmentationService';

const router = Router();

// Ensure temporary upload directory exists
if (!fs.existsSync(config.uploadTempDir)) {
  fs.mkdirSync(config.uploadTempDir, { recursive: true });
}

// Multer Storage Configuration
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, config.uploadTempDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.mp4';
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `video-${uniqueSuffix}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: config.maxUploadSizeMb * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const allowedExtensions = ['.mp4', '.webm', '.mkv', '.mov'];
    const ext = path.extname(file.originalname).toLowerCase();
    const isMimeValid = file.mimetype.startsWith('video/') || file.mimetype === 'application/octet-stream';

    if (allowedExtensions.includes(ext) || isMimeValid) {
      cb(null, true);
    } else {
      cb(new Error('INVALID_FILE_TYPE: Only MP4, WebM, and MOV video files are supported.'));
    }
  },
});

/**
 * GET /api/transcribe/status
 * Diagnostic endpoint reporting active ASR provider, FFmpeg status, and upload limits.
 */
router.get('/status', async (_req: Request, res: Response) => {
  const activeProvider = speechToTextService.getActiveProvider();
  res.json({
    success: true,
    asr: {
      activeProvider: activeProvider.name,
      isOpenAiConfigured: Boolean(config.openaiApiKey),
      isGroqConfigured: Boolean(config.groqApiKey),
    },
    limits: {
      maxUploadSizeMb: config.maxUploadSizeMb,
      supportedFormats: ['MP4', 'WebM', 'MOV'],
    },
  });
});

/**
 * POST /api/transcribe/upload
 * Multi-part upload handler: extracts audio, invokes Whisper ASR, and returns timestamped segments.
 */
router.post(
  '/upload',
  (req: Request, res: Response, next: NextFunction) => {
    upload.single('video')(req, res, (err) => {
      if (err) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({
            success: false,
            error: `FILE_TOO_LARGE: Video exceeds maximum upload limit of ${config.maxUploadSizeMb}MB.`,
          });
          return;
        }
        res.status(400).json({
          success: false,
          error: err.message || 'UPLOAD_ERROR: Failed to process video upload.',
        });
        return;
      }
      next();
    });
  },
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    let extractedAudioPath: string | null = null;

    try {
      if (!req.file) {
        res.status(400).json({
          success: false,
          error: 'MISSING_FILE: No video file was uploaded.',
        });
        return;
      }

      const videoPath = req.file.path;
      const videoFilename = req.file.filename;
      const language = (req.body.language as string) || undefined;
      const title = (req.body.title as string) || req.file.originalname.replace(/\.[^/.]+$/, '');

      // Optional clip range parameters (for short focused clip extraction from longer videos)
      const startSec = req.body.startSec !== undefined ? parseFloat(req.body.startSec) : undefined;
      const endSec = req.body.endSec !== undefined ? parseFloat(req.body.endSec) : undefined;
      const range =
        typeof startSec === 'number' && typeof endSec === 'number' && endSec > startSec
          ? { startSec, endSec }
          : undefined;

      // 1. Extract audio track using FFmpeg (with range trimming if requested)
      const extraction = await audioExtractionService.extractAudio(videoPath, undefined, range);
      extractedAudioPath = extraction.audioPath;

      // 2. Perform Speech Recognition on the extracted audio track
      const transcription = await speechToTextService.transcribe(extractedAudioPath, language);

      // Clean up extracted temporary audio file now that transcription is complete
      if (fs.existsSync(extractedAudioPath)) {
        fs.unlinkSync(extractedAudioPath);
        extractedAudioPath = null;
      }

      // If range offset was used, shift segment timestamps so they align with original video
      const offsetMs = range ? Math.round(range.startSec * 1000) : 0;
      const finalSegments = transcription.segments.map((seg) => ({
        ...seg,
        startMs: seg.startMs + offsetMs,
        endMs: seg.endMs + offsetMs,
      }));

      const totalDurationMs = transcription.durationMs || Math.round(extraction.durationSeconds * 1000);
      const generatedClips = clipSegmentationService.generateClips(
        finalSegments,
        totalDurationMs,
        title
      );

      res.status(200).json({
        success: true,
        videoId: videoFilename,
        videoUrl: `/api/transcribe/video/${videoFilename}`,
        title,
        language: transcription.language,
        provider: transcription.provider,
        durationMs: totalDurationMs,
        rawText: transcription.text,
        segments: finalSegments,
        clips: generatedClips,
      });
    } catch (err: unknown) {
      // Clean up extracted audio if error occurred mid-process
      if (extractedAudioPath && fs.existsSync(extractedAudioPath)) {
        try {
          fs.unlinkSync(extractedAudioPath);
        } catch {
          // ignore cleanup error
        }
      }

      const message = err instanceof Error ? err.message : String(err);
      if (message.includes('NO_AUDIO_STREAM')) {
        res.status(422).json({
          success: false,
          error: 'NO_AUDIO_STREAM: The uploaded video does not contain an audio track. Please upload a video with spoken English audio.',
        });
        return;
      }

      next(err);
    }
  }
);

/**
 * GET /api/transcribe/video/:videoId
 * Streams the uploaded video file with HTTP 206 Partial Content support for interactive seeking.
 */
router.get('/video/:videoId', (req: Request, res: Response): void => {
  const videoId = String(req.params.videoId);
  const safeFilename = path.basename(videoId);
  const filePath = path.join(config.uploadTempDir, safeFilename);

  if (!fs.existsSync(filePath)) {
    res.status(404).json({
      success: false,
      error: 'FILE_NOT_FOUND: The requested video does not exist or has expired.',
    });
    return;
  }

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;

  if (range) {
    // Parse Range header (e.g. "bytes=32324-")
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    const chunksize = end - start + 1;

    const file = fs.createReadStream(filePath, { start, end });
    const head = {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunksize,
      'Content-Type': 'video/mp4',
    };

    res.writeHead(206, head);
    file.pipe(res);
  } else {
    const head = {
      'Content-Length': fileSize,
      'Content-Type': 'video/mp4',
    };
    res.writeHead(200, head);
    fs.createReadStream(filePath).pipe(res);
  }
});

/**
 * DELETE /api/transcribe/cleanup/:videoId
 * Removes temporary uploaded video file when practice session completes.
 */
router.delete('/cleanup/:videoId', (req: Request, res: Response): void => {
  const videoId = String(req.params.videoId);
  const safeFilename = path.basename(videoId);
  const filePath = path.join(config.uploadTempDir, safeFilename);

  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
      res.json({ success: true, message: 'Temporary video cleaned up successfully.' });
    } catch (err: unknown) {
      res.status(500).json({ success: false, error: 'Failed to delete temporary video file.' });
    }
  } else {
    res.json({ success: true, message: 'File already deleted or expired.' });
  }
});

export default router;
