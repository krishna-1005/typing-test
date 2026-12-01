/**
 * VocaLearn — Transcribe & Video Upload API Routes
 * Endpoints for video upload, FFmpeg audio extraction, real Speech-to-Text recognition,
 * two-stage extraction/ASR progress, HTTP 206 video streaming, and file lifecycle cleanup.
 */

import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { config } from '../config/env';
import { audioExtractionService } from '../services/audioExtractionService';
import { speechToTextService, type SubtitleSegment } from '../services/speechToTextService';
import { clipSegmentationService } from '../services/clipSegmentationService';

const router = Router();

if (!fs.existsSync(config.uploadTempDir)) {
  fs.mkdirSync(config.uploadTempDir, { recursive: true });
}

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
    const isMimeValid =
      file.mimetype.startsWith('video/') || file.mimetype === 'application/octet-stream';

    if (allowedExtensions.includes(ext) || isMimeValid) {
      cb(null, true);
    } else {
      cb(new Error('INVALID_FILE_TYPE: Only MP4, WebM, and MOV video files are supported.'));
    }
  },
});

function handleMulterUpload(req: Request, res: Response, next: NextFunction): void {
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
}

function getVideoMimeType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  switch (ext) {
    case '.webm':
      return 'video/webm';
    case '.mov':
      return 'video/quicktime';
    case '.mkv':
      return 'video/x-matroska';
    default:
      return 'video/mp4';
  }
}

function parseClipRange(rawStart: unknown, rawEnd: unknown) {
  const startSec = rawStart !== undefined ? parseFloat(String(rawStart)) : undefined;
  const endSec = rawEnd !== undefined ? parseFloat(String(rawEnd)) : undefined;
  if (
    typeof startSec === 'number' &&
    Number.isFinite(startSec) &&
    typeof endSec === 'number' &&
    Number.isFinite(endSec) &&
    endSec > startSec
  ) {
    return { startSec: Math.max(0, startSec), endSec };
  }
  return undefined;
}

function cleanupFile(targetPath: string | null): void {
  if (targetPath && fs.existsSync(targetPath)) {
    try {
      fs.unlinkSync(targetPath);
    } catch {
      // ignore cleanup failure
    }
  }
}

async function attachAcousticBoundaries(
  mediaPath: string,
  segments: SubtitleSegment[],
  timelineOffsetMs: number
): Promise<SubtitleSegment[]> {
  try {
    return await audioExtractionService.alignAndSplitSegments(
      mediaPath,
      segments,
      timelineOffsetMs
    );
  } catch (err: unknown) {
    console.warn('[Transcribe/Boundaries] Acoustic boundary alignment failed cleanly:', err);
    return segments;
  }
}

function sendTranscribeError(err: unknown, res: Response, next: NextFunction): void {
  const message = err instanceof Error ? err.message : String(err);

  if (message.includes('NO_AUDIO_STREAM')) {
    res.status(422).json({
      success: false,
      code: 'NO_AUDIO_STREAM',
      error:
        'NO_AUDIO_STREAM: The uploaded video does not contain an audio track. Please upload a video with spoken English audio.',
    });
    return;
  }

  if (message.includes('SILENT_AUDIO_STREAM')) {
    res.status(422).json({
      success: false,
      code: 'SILENT_AUDIO_STREAM',
      error:
        'SILENT_AUDIO_STREAM: The extracted audio track is silent and contains no audible speech.',
    });
    return;
  }

  if (message.includes('EMPTY_TRANSCRIPT')) {
    res.status(422).json({
      success: false,
      code: 'EMPTY_TRANSCRIPT',
      error: message,
    });
    return;
  }

  if (message.includes('AUDIO_TOO_LARGE')) {
    res.status(413).json({
      success: false,
      code: 'AUDIO_TOO_LARGE',
      error: message,
    });
    return;
  }

  if (message.includes('ASR_NOT_CONFIGURED')) {
    res.status(503).json({
      success: false,
      code: 'ASR_NOT_CONFIGURED',
      error: message,
    });
    return;
  }

  if (message.includes('GEMINI_ASR_TIMEOUT')) {
    res.status(504).json({
      success: false,
      code: 'GEMINI_ASR_TIMEOUT',
      error: message,
    });
    return;
  }

  if (message.includes('GEMINI_ASR_CANCELLED')) {
    if (!res.headersSent) {
      res.status(499).json({
        success: false,
        code: 'GEMINI_ASR_CANCELLED',
        error: message,
      });
    }
    return;
  }

  if (
    message.includes('GEMINI_ASR_ERROR') ||
    message.includes('OPENAI_WHISPER_ERROR') ||
    message.includes('GROQ_WHISPER_ERROR') ||
    message.includes('INVALID_TRANSCRIPT')
  ) {
    res.status(502).json({
      success: false,
      code: 'ASR_PROVIDER_ERROR',
      error: message,
    });
    return;
  }

  next(err);
}

/**
 * GET /api/transcribe/status
 * Diagnostic endpoint reporting active ASR provider, configured credentials, and upload limits.
 */
router.get('/status', (_req: Request, res: Response) => {
  const activeProvider = speechToTextService.getActiveProvider();
  const isGeminiConfigured = Boolean(config.geminiApiKey && config.geminiApiKey.trim().length > 0);
  const isOpenAiConfigured = Boolean(config.openaiApiKey && config.openaiApiKey.trim().length > 0);
  const isGroqConfigured = Boolean(config.groqApiKey && config.groqApiKey.trim().length > 0);
  const configured = activeProvider !== null;

  res.json({
    success: true,
    asr: {
      configured,
      activeProvider: activeProvider ? activeProvider.name : null,
      model: activeProvider ? activeProvider.model : null,
      isGeminiConfigured,
      isOpenAiConfigured,
      isGroqConfigured,
      missingEnvVars: configured
        ? []
        : ['GEMINI_API_KEY', 'OPENAI_API_KEY', 'GROQ_API_KEY'],
    },
    limits: {
      maxUploadSizeMb: config.maxUploadSizeMb,
      supportedFormats: ['MP4', 'WebM', 'MOV'],
    },
  });
});

/**
 * POST /api/transcribe/extract
 * Stage 1 of two-stage pipeline: uploads video, extracts original audio via FFmpeg,
 * validates non-silent signal, and returns audioId so the UI can transition cleanly
 * from Audio Extraction to Speech-to-Text only after extraction succeeds.
 */
router.post(
  '/extract',
  handleMulterUpload,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    let extractedAudioPath: string | null = null;
    const uploadedVideoPath = req.file?.path || null;

    try {
      if (!req.file) {
        res.status(400).json({
          success: false,
          error: 'MISSING_FILE: No video file was uploaded.',
        });
        return;
      }

      const title =
        (req.body.title as string) || req.file.originalname.replace(/\.[^/.]+$/, '');
      const range = parseClipRange(req.body.startSec, req.body.endSec);

      console.log(
        `[Transcribe/Extract] Upload received: file=${req.file.filename} bytes=${req.file.size} range=${range ? `${range.startSec}s-${range.endSec}s` : 'full'}`
      );

      const tExtract0 = Date.now();
      const extraction = await audioExtractionService.extractAudio(
        req.file.path,
        undefined,
        range
      );
      extractedAudioPath = extraction.audioPath;
      const audioBytes = fs.statSync(extractedAudioPath).size;

      console.log(
        `[Transcribe/Extract] FFmpeg complete in ${Date.now() - tExtract0}ms: audio=${path.basename(
          extractedAudioPath
        )} bytes=${audioBytes} maxDb=${extraction.maxVolumeDb} meanDb=${extraction.meanVolumeDb}`
      );

      if (!speechToTextService.isConfigured()) {
        cleanupFile(extractedAudioPath);
        cleanupFile(uploadedVideoPath);
        res.status(503).json({
          success: false,
          code: 'ASR_NOT_CONFIGURED',
          error:
            'ASR_NOT_CONFIGURED: Speech-to-text credentials are not configured on the backend. Set GEMINI_API_KEY, OPENAI_API_KEY, or GROQ_API_KEY in server/.env and restart the server.',
        });
        return;
      }

      const sourceDurationMs = Math.round(extraction.sourceDurationSeconds * 1000);
      const offsetMs = range ? Math.round(range.startSec * 1000) : 0;
      const clipEndMs = range
        ? Math.min(sourceDurationMs || Math.round(range.endSec * 1000), Math.round(range.endSec * 1000))
        : sourceDurationMs;

      res.status(200).json({
        success: true,
        videoId: req.file.filename,
        videoUrl: `/api/transcribe/video/${req.file.filename}`,
        audioId: path.basename(extractedAudioPath),
        title,
        durationMs: sourceDurationMs,
        sourceDurationSeconds: extraction.sourceDurationSeconds,
        clipStartMs: offsetMs,
        clipEndMs,
        audioBytes,
      });
    } catch (err: unknown) {
      cleanupFile(extractedAudioPath);
      cleanupFile(uploadedVideoPath);
      sendTranscribeError(err, res, next);
    }
  }
);

/**
 * POST /api/transcribe/recognize
 * Stage 2 of two-stage pipeline: transcribes an already-extracted MP3 audioId
 * with real ASR, shifts timestamps to match the original video, and cleans up the MP3.
 */
router.post('/recognize', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { videoId, audioId, title, language, startSec, endSec, sourceDurationSeconds } =
    req.body || {};

  if (typeof videoId !== 'string' || typeof audioId !== 'string') {
    res.status(400).json({
      success: false,
      error: 'MISSING_PARAMS: videoId and audioId are required.',
    });
    return;
  }

  const safeAudioName = path.basename(audioId);
  const safeVideoName = path.basename(videoId);
  const audioPath = path.join(config.uploadTempDir, safeAudioName);
  const videoPath = path.join(config.uploadTempDir, safeVideoName);

  if (!fs.existsSync(audioPath)) {
    res.status(404).json({
      success: false,
      error: 'AUDIO_NOT_FOUND: Extracted audio file expired or missing. Please upload again.',
    });
    return;
  }

  const abortController = new AbortController();
  const handleClose = () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  };
  res.on('close', handleClose);

  try {
    if (!speechToTextService.isConfigured()) {
      cleanupFile(audioPath);
      cleanupFile(videoPath);
      res.status(503).json({
        success: false,
        code: 'ASR_NOT_CONFIGURED',
        error:
          'ASR_NOT_CONFIGURED: Speech-to-text credentials are not configured on the backend. Set GEMINI_API_KEY, OPENAI_API_KEY, or GROQ_API_KEY in server/.env and restart the server.',
      });
      return;
    }

    const lang = typeof language === 'string' && language.trim() ? language.trim() : undefined;
    const range = parseClipRange(startSec, endSec);

    console.log(`[Transcribe/Recognize] Starting ASR for audio=${safeAudioName}`);
    const transcription = await speechToTextService.transcribe(
      audioPath,
      lang,
      abortController.signal
    );

    const offsetMs = range ? Math.round(range.startSec * 1000) : 0;
    const rawFinalSegments = transcription.segments.map((seg, idx) => ({
      ...seg,
      sentenceIndex: idx,
      startMs: seg.startMs + offsetMs,
      endMs: seg.endMs + offsetMs,
    }));
    const finalSegments = await attachAcousticBoundaries(audioPath, rawFinalSegments, offsetMs);

    cleanupFile(audioPath);

    const parsedSourceSec =
      typeof sourceDurationSeconds === 'number' && Number.isFinite(sourceDurationSeconds)
        ? sourceDurationSeconds
        : 0;
    const sourceDurationMs =
      Math.round(parsedSourceSec * 1000) || transcription.durationMs + offsetMs;
    const clipEndMs = range
      ? Math.min(sourceDurationMs, Math.round(range.endSec * 1000))
      : sourceDurationMs;

    const lessonTitle = typeof title === 'string' && title.trim() ? title.trim() : safeVideoName;
    const generatedClips = clipSegmentationService.generateClips(
      finalSegments,
      sourceDurationMs,
      lessonTitle
    );

    res.status(200).json({
      success: true,
      videoId: safeVideoName,
      videoUrl: `/api/transcribe/video/${safeVideoName}`,
      title: lessonTitle,
      language: transcription.language,
      provider: transcription.provider,
      model: transcription.model,
      durationMs: sourceDurationMs,
      clipStartMs: offsetMs,
      clipEndMs,
      rawText: transcription.text,
      segments: finalSegments,
      clips: generatedClips,
    });
  } catch (err: unknown) {
    cleanupFile(audioPath);
    cleanupFile(videoPath);
    sendTranscribeError(err, res, next);
  } finally {
    res.off('close', handleClose);
  }
});

/**
 * POST /api/transcribe/upload
 * Single-request endpoint: extracts original audio track via FFmpeg, validates audible signal,
 * invokes real ASR, and returns sentence-level timestamped segments.
 */
router.post(
  '/upload',
  handleMulterUpload,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    let extractedAudioPath: string | null = null;
    const uploadedVideoPath = req.file?.path || null;

    const abortController = new AbortController();
    const handleClose = () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    };
    res.on('close', handleClose);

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
      const language =
        typeof req.body.language === 'string' && req.body.language.trim()
          ? req.body.language.trim()
          : undefined;
      const title =
        (req.body.title as string) || req.file.originalname.replace(/\.[^/.]+$/, '');
      const range = parseClipRange(req.body.startSec, req.body.endSec);

      console.log(
        `[Transcribe/Upload] Received file=${videoFilename} bytes=${req.file.size}`
      );
      const extraction = await audioExtractionService.extractAudio(videoPath, undefined, range);
      extractedAudioPath = extraction.audioPath;

      if (!speechToTextService.isConfigured()) {
        cleanupFile(extractedAudioPath);
        extractedAudioPath = null;
        cleanupFile(uploadedVideoPath);

        res.status(503).json({
          success: false,
          code: 'ASR_NOT_CONFIGURED',
          error:
            'ASR_NOT_CONFIGURED: Speech-to-text credentials are not configured on the backend. Set GEMINI_API_KEY, OPENAI_API_KEY, or GROQ_API_KEY in server/.env and restart the server.',
        });
        return;
      }

      const transcription = await speechToTextService.transcribe(
        extractedAudioPath,
        language,
        abortController.signal
      );

      const offsetMs = range ? Math.round(range.startSec * 1000) : 0;
      const rawFinalSegments = transcription.segments.map((seg, idx) => ({
        ...seg,
        sentenceIndex: idx,
        startMs: seg.startMs + offsetMs,
        endMs: seg.endMs + offsetMs,
      }));
      const finalSegments = await attachAcousticBoundaries(
        extractedAudioPath,
        rawFinalSegments,
        offsetMs
      );

      cleanupFile(extractedAudioPath);
      extractedAudioPath = null;

      const sourceDurationMs =
        Math.round(extraction.sourceDurationSeconds * 1000) ||
        transcription.durationMs + offsetMs;
      const clipEndMs = range
        ? Math.min(sourceDurationMs, Math.round(range.endSec * 1000))
        : sourceDurationMs;

      const generatedClips = clipSegmentationService.generateClips(
        finalSegments,
        sourceDurationMs,
        title
      );

      res.status(200).json({
        success: true,
        videoId: videoFilename,
        videoUrl: `/api/transcribe/video/${videoFilename}`,
        title,
        language: transcription.language,
        provider: transcription.provider,
        model: transcription.model,
        durationMs: sourceDurationMs,
        clipStartMs: offsetMs,
        clipEndMs,
        rawText: transcription.text,
        segments: finalSegments,
        clips: generatedClips,
      });
    } catch (err: unknown) {
      cleanupFile(extractedAudioPath);
      cleanupFile(uploadedVideoPath);
      sendTranscribeError(err, res, next);
    } finally {
      res.off('close', handleClose);
    }
  }
);

/**
 * POST /api/transcribe/boundaries
 * Inspects an already-uploaded video's original audio track around each segment boundary
 * to detect accurate phrase-end silences without modifying original transcript timestamps.
 */
router.post('/boundaries', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { videoId, videoUrl, segments } = req.body || {};
    const rawId =
      typeof videoId === 'string' && videoId.trim()
        ? videoId.trim()
        : typeof videoUrl === 'string'
        ? videoUrl.split('/').pop()?.split('?')[0] || ''
        : '';

    if (!rawId || !Array.isArray(segments) || segments.length === 0) {
      res.status(400).json({
        success: false,
        error: 'MISSING_PARAMS: videoId (or videoUrl) and non-empty segments array are required.',
      });
      return;
    }

    const safeFilename = path.basename(rawId);
    const filePath = path.join(config.uploadTempDir, safeFilename);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({
        success: false,
        error: 'FILE_NOT_FOUND: Uploaded video not found for boundary analysis.',
      });
      return;
    }

    const validSegments: SubtitleSegment[] = segments
      .filter(
        (s: unknown): s is SubtitleSegment =>
          Boolean(
            s &&
              typeof (s as SubtitleSegment).id === 'string' &&
              typeof (s as SubtitleSegment).startMs === 'number' &&
              typeof (s as SubtitleSegment).endMs === 'number'
          )
      )
      .map((s, idx) => ({
        id: s.id,
        sentenceIndex: typeof s.sentenceIndex === 'number' ? s.sentenceIndex : idx,
        startMs: s.startMs,
        endMs: s.endMs,
        hasWordTimestamps: Boolean(s.hasWordTimestamps),
        text: typeof s.text === 'string' ? s.text : '',
      }));

    const alignedSegments = await audioExtractionService.alignAndSplitSegments(
      filePath,
      validSegments,
      0
    );
    const boundaries = alignedSegments.map((seg) => ({
      id: seg.id,
      originalEndMs: seg.endMs,
      playbackEndMs: seg.playbackEndMs ?? seg.endMs + 500,
      detectionMethod: seg.boundaryDetectionMethod ?? 'fallback',
      confidence: seg.confidence ?? 0.5,
      needsReview: Boolean(seg.needsReview),
    }));

    res.json({
      success: true,
      segments: alignedSegments,
      boundaries,
    });
  } catch (err: unknown) {
    next(err);
  }
});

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
  const contentType = getVideoMimeType(safeFilename);

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    const chunksize = end - start + 1;

    const file = fs.createReadStream(filePath, { start, end });
    const head = {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunksize,
      'Content-Type': contentType,
    };

    res.writeHead(206, head);
    file.pipe(res);
  } else {
    const head = {
      'Content-Length': fileSize,
      'Accept-Ranges': 'bytes',
      'Content-Type': contentType,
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
    } catch {
      res.status(500).json({ success: false, error: 'Failed to delete temporary video file.' });
    }
  } else {
    res.json({ success: true, message: 'File already deleted or expired.' });
  }
});

export default router;
