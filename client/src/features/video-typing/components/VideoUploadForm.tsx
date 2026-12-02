/**
 * VocaLearn — VideoUploadForm Component
 * Complete automatic video upload, FFmpeg audio extraction, and Whisper speech recognition workflow:
 * - Drag-and-drop & file picker (MP4, WebM, MOV)
 * - Video preview before processing
 * - Upload progress (0-100%) and multi-stage status indicator
 * - Automatic Speech Recognition (OpenAI / Groq Whisper)
 * - Fallback / alternative for attaching SRT/VTT or manual transcript
 * - Clean error reporting for videos without audio tracks (NO_AUDIO_STREAM)
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Upload,
  FileVideo,
  FileText,
  AlertCircle,
  CheckCircle2,
  Volume2,
  Sparkles,
  Info,
  Loader2,
  RotateCcw,
  Languages,
  X,
  Lock,
  Trash2,
} from 'lucide-react';
import type {
  VideoLesson,
  LessonDifficulty,
  TranscriptSegment,
  VideoLessonCategory,
  AudioLanguage,
  TranscriptLanguage,
  AnimeThemeTag,
} from '../types';
import { ANIME_THEME_LABELS, POPULAR_ANIME_SERIES } from '../data/animeLessons';
import { parseSrtOrVtt, parseManualTranscript } from '../utils/subtitleParser';
import {
  transcribeService,
  type TranscribeStatusResponse,
  type TranscribeUploadResponse,
} from '../services/transcribeService';
import {
  claimPendingUploadForTranscription,
  clearPendingUpload,
  getPendingUpload,
  resetPendingUploadStatus,
  savePendingUpload,
  type PendingUploadFormMetadata,
  type PendingUploadRecord,
} from '../services/pendingUploadService';
import { useAuth } from '../../../context/AuthContext';

export interface VideoUploadFormProps {
  onStartCustomPractice: (lesson: VideoLesson) => void;
  onReviewTranscript?: (lesson: VideoLesson, providerName?: string) => void;
  onCancel: () => void;
  defaultCategory?: VideoLessonCategory;
  defaultContentTitle?: string;
  defaultReleaseYear?: number;
}

const DEFAULT_MAX_FILE_SIZE_MB = 100;
const SUPPORTED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska'];

type ProcessingStage = 'idle' | 'uploading' | 'extracting' | 'transcribing' | 'completed' | 'error';

export const VideoUploadForm: React.FC<VideoUploadFormProps> = ({
  onStartCustomPractice,
  onReviewTranscript,
  onCancel,
  defaultCategory = 'recent-movies',
  defaultContentTitle = '',
  defaultReleaseYear,
}) => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [transcriptionMethod, setTranscriptionMethod] = useState<'ai' | 'subtitles'>('ai');

  // Pending-upload redirect & session recovery state
  const [pendingUpload, setPendingUpload] = useState<PendingUploadRecord | null>(() =>
    getPendingUpload()
  );
  const inFlightPendingIdRef = useRef<string | null>(null);

  const redirectToLoginForUpload = useCallback(() => {
    navigate('/login', {
      state: {
        from: '/practice/video?tab=upload',
        reason: 'upload-auth-required',
      },
    });
  }, [navigate]);

  // Form Inputs
  const [title, setTitle] = useState('');
  const [contentTitle, setContentTitle] = useState(defaultContentTitle);
  const [releaseYear, setReleaseYear] = useState<string>(
    defaultReleaseYear ? String(defaultReleaseYear) : ''
  );
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<VideoLessonCategory>(defaultCategory);
  const [animeTitle, setAnimeTitle] = useState(
    defaultCategory === 'anime' ? defaultContentTitle : ''
  );
  const [animeTheme, setAnimeTheme] = useState<AnimeThemeTag>('character-conversations');
  const [difficulty, setDifficulty] = useState<LessonDifficulty>('intermediate');
  const [audioLanguage, setAudioLanguage] = useState<AudioLanguage>('en');
  const [transcriptLanguage, setTranscriptLanguage] = useState<TranscriptLanguage>('en');
  const [language, setLanguage] = useState<string>('en');

  useEffect(() => {
    setCategory(defaultCategory);
    if (defaultContentTitle) {
      setContentTitle(defaultContentTitle);
      if (defaultCategory === 'anime') {
        setAnimeTitle(defaultContentTitle);
      }
    }
    if (defaultReleaseYear) {
      setReleaseYear(String(defaultReleaseYear));
    }
    if (defaultCategory === 'anime' && audioLanguage === 'en') {
      setAudioLanguage('en-dub');
    }
  }, [defaultCategory, defaultContentTitle, defaultReleaseYear]);

  // Video State
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [videoDurationMs, setVideoDurationMs] = useState<number>(0);
  const [videoError, setVideoError] = useState<string | null>(null);

  // Subtitle/Transcript State (for manual subtitle mode)
  const [subtitleMode, setSubtitleMode] = useState<'file' | 'manual'>('file');
  const [subtitleFile, setSubtitleFile] = useState<File | null>(null);
  const [manualTranscript, setManualTranscript] = useState('');
  const [parsedSegments, setParsedSegments] = useState<TranscriptSegment[]>([]);
  const [subtitleError, setSubtitleError] = useState<string | null>(null);

  // ASR Upload & Processing State
  const [processingStage, setProcessingStage] = useState<ProcessingStage>('idle');
  const [uploadPercent, setUploadPercent] = useState<number>(0);
  const [processingError, setProcessingError] = useState<string | null>(null);
  const cancelUploadRef = useRef<(() => void) | null>(null);

  // Short Clip Selection Range State (Extract speech only from selected time range)
  const [useClipRange, setUseClipRange] = useState<boolean>(false);
  const [clipStartSec, setClipStartSec] = useState<number>(0);
  const [clipEndSec, setClipEndSec] = useState<number>(10);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);

  // Backend ASR status & limits check
  const [asrStatus, setAsrStatus] = useState<TranscribeStatusResponse | null>(null);
  const [asrStatusError, setAsrStatusError] = useState<string | null>(null);

  // Drag-and-drop state
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const maxFileSizeMb = asrStatus?.limits?.maxUploadSizeMb || DEFAULT_MAX_FILE_SIZE_MB;

  useEffect(() => {
    let active = true;
    transcribeService
      .getStatus()
      .then((status) => {
        if (active) {
          setAsrStatus(status);
          setAsrStatusError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setAsrStatusError(
            err instanceof Error ? err.message : 'Unable to reach backend transcription service.'
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // Revoke preview object URLs on unmount or file replacement
  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
      if (cancelUploadRef.current) {
        cancelUploadRef.current();
      }
    };
  }, [previewUrl]);

  // Process selected file
  const handleSelectedFile = (file: File) => {
    setVideoError(null);
    setProcessingError(null);

    // Validate extension / MIME
    const isSupported =
      SUPPORTED_VIDEO_TYPES.includes(file.type) ||
      file.name.endsWith('.mp4') ||
      file.name.endsWith('.webm') ||
      file.name.endsWith('.mov') ||
      file.name.endsWith('.mkv');

    if (!isSupported) {
      setVideoError('Unsupported format. Please upload an MP4, WebM, or MOV video file.');
      return;
    }

    const sizeInMb = file.size / (1024 * 1024);
    if (sizeInMb > maxFileSizeMb) {
      setVideoError(`File size exceeds limit (${sizeInMb.toFixed(1)}MB). Max allowed is ${maxFileSizeMb}MB.`);
      return;
    }

    // Revoke previous blob URL
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }

    const newUrl = URL.createObjectURL(file);
    setVideoFile(file);
    setPreviewUrl(newUrl);

    // Auto-populate title if empty
    if (!title) {
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
      setTitle(cleanName.charAt(0).toUpperCase() + cleanName.slice(1));
    }

    // Measure video duration
    const tempVideo = document.createElement('video');
    tempVideo.src = newUrl;
    tempVideo.onloadedmetadata = () => {
      const durationMs = Math.round(tempVideo.duration * 1000);
      setVideoDurationMs(durationMs);
      const durSec = Math.round(tempVideo.duration);

      if (durSec > 20) {
        setUseClipRange(true);
        setClipStartSec(0);
        setClipEndSec(Math.min(15, durSec));
      } else {
        setClipStartSec(0);
        setClipEndSec(durSec || 10);
      }

      if (subtitleMode === 'manual' && manualTranscript) {
        const segs = parseManualTranscript(manualTranscript, durationMs, 'custom');
        setParsedSegments(segs);
      }
    };
    tempVideo.onerror = () => {
      setVideoError('Could not decode video file. Please verify it is a valid video.');
    };
  };

  const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleSelectedFile(file);
    }
  };

  // Drag and drop event handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleSelectedFile(file);
    }
  };

  // Subtitle File Change Handler
  const handleSubtitleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSubtitleError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    setSubtitleFile(file);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const segments = parseSrtOrVtt(text, 'custom');

      if (segments.length === 0) {
        setSubtitleError('No valid timestamped sentences found in the subtitle file.');
        setParsedSegments([]);
      } else {
        setParsedSegments(segments);
      }
    };
    reader.onerror = () => {
      setSubtitleError('Failed to read the subtitle file.');
    };
    reader.readAsText(file);
  };

  // Manual Transcript Textarea Handler
  const handleManualTranscriptChange = (text: string) => {
    setManualTranscript(text);
    setSubtitleError(null);
    if (!text.trim()) {
      setParsedSegments([]);
      return;
    }
    const segments = parseManualTranscript(text, videoDurationMs, 'custom');
    if (segments.length === 0) {
      setSubtitleError('Please enter at least one complete sentence.');
    }
    setParsedSegments(segments);
  };

  const buildFormMetadata = useCallback(
    (): PendingUploadFormMetadata => ({
      title,
      contentTitle,
      releaseYear,
      description,
      category,
      animeTitle,
      animeTheme,
      difficulty,
      audioLanguage,
      transcriptLanguage,
      language,
      useClipRange,
      clipStartSec,
      clipEndSec,
    }),
    [
      title,
      contentTitle,
      releaseYear,
      description,
      category,
      animeTitle,
      animeTheme,
      difficulty,
      audioLanguage,
      transcriptLanguage,
      language,
      useClipRange,
      clipStartSec,
      clipEndSec,
    ]
  );

  const buildLessonFromTranscription = useCallback(
    (result: TranscribeUploadResponse, meta: PendingUploadFormMetadata): VideoLesson => {
      const parsedYear = parseInt(meta.releaseYear, 10);
      return {
        id: `upload-${Date.now()}`,
        title: result.title || meta.title.trim() || 'Custom Upload Lesson',
        contentTitle:
          meta.category === 'anime'
            ? meta.animeTitle.trim() || meta.contentTitle.trim() || undefined
            : meta.contentTitle.trim() || undefined,
        sceneTitle: meta.title.trim() || result.title || undefined,
        releaseYear: Number.isFinite(parsedYear) ? parsedYear : undefined,
        description:
          meta.description.trim() ||
          `Video transcript generated with ${result.provider}${result.model ? ` (${result.model})` : ''} (${result.segments.length} sentences).`,
        category: meta.category,
        difficulty: meta.difficulty,
        audioLanguage: meta.audioLanguage,
        transcriptLanguage: meta.transcriptLanguage,
        ...(meta.category === 'anime'
          ? {
              animeTitle: meta.animeTitle.trim() || meta.contentTitle.trim() || undefined,
              animeTheme: meta.animeTheme,
            }
          : {}),
        isUserUpload: true,
        deleteToken: result.deleteToken,
        license: 'User Uploaded (Authorized Personal Practice)',
        licenseStatus: 'user-uploaded',
        videoUrl: result.videoUrl,
        durationMs: result.durationMs || videoDurationMs,
        clipStartMs: typeof result.clipStartMs === 'number' ? result.clipStartMs : undefined,
        clipEndMs: typeof result.clipEndMs === 'number' ? result.clipEndMs : undefined,
        segments: result.segments,
        rawTranscript: result.rawText,
        boundaryAligned: result.segments.some((s) => typeof s.playbackEndMs === 'number'),
      };
    },
    [videoDurationMs]
  );

  const resumePendingTranscription = useCallback(
    async (record: PendingUploadRecord) => {
      if (inFlightPendingIdRef.current === record.pendingId) {
        return;
      }

      const claimed = claimPendingUploadForTranscription(record.pendingId);
      if (!claimed) {
        return;
      }

      inFlightPendingIdRef.current = claimed.pendingId;
      setPendingUpload(claimed);
      setProcessingStage('transcribing');
      setUploadPercent(100);
      setProcessingError(null);

      const { metaTitle } = { metaTitle: claimed.formMetadata.title || claimed.extracted.title };
      if (!title && metaTitle) {
        setTitle(metaTitle);
      }

      const { promise, cancel } = transcribeService.transcribeExtractedAudio(claimed.extracted, {
        title: metaTitle,
        language: claimed.formMetadata.language,
        startSec: claimed.formMetadata.useClipRange ? claimed.formMetadata.clipStartSec : undefined,
        endSec: claimed.formMetadata.useClipRange ? claimed.formMetadata.clipEndSec : undefined,
        onStageChange: (stage) => {
          setProcessingStage(stage);
        },
      });
      cancelUploadRef.current = cancel;

      try {
        const result = await promise;
        clearPendingUpload();
        setPendingUpload(null);
        setProcessingStage('completed');

        const customLesson = buildLessonFromTranscription(result, claimed.formMetadata);
        const providerLabel = result.model
          ? `${result.provider} · ${result.model}`
          : result.provider;

        if (onReviewTranscript) {
          onReviewTranscript(customLesson, providerLabel);
        } else {
          onStartCustomPractice(customLesson);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('UPLOAD_EXPIRED')) {
          clearPendingUpload();
          setPendingUpload(null);
        } else if (!msg.includes('cancelled by user')) {
          resetPendingUploadStatus(claimed.pendingId);
          setPendingUpload(getPendingUpload());
        }
        setProcessingStage('error');
        setProcessingError(msg);
      } finally {
        cancelUploadRef.current = null;
        inFlightPendingIdRef.current = null;
      }
    },
    [buildLessonFromTranscription, onReviewTranscript, onStartCustomPractice, title]
  );

  // Resume pending uploaded clip cleanly after authentication via modal or /login -> /register redirect
  useEffect(() => {
    if (!isAuthenticated) return;
    const pending = getPendingUpload();
    if (
      pending &&
      pending.status === 'awaiting_auth' &&
      inFlightPendingIdRef.current !== pending.pendingId
    ) {
      void resumePendingTranscription(pending);
    }
  }, [isAuthenticated, resumePendingTranscription]);

  const handleDiscardPendingUpload = useCallback(async () => {
    const current = getPendingUpload();
    clearPendingUpload();
    setPendingUpload(null);
    setProcessingError(null);
    setProcessingStage('idle');
    if (current?.extracted?.videoUrl) {
      try {
        await transcribeService.deleteUploadedVideo(
          current.extracted.videoUrl,
          current.extracted.deleteToken
        );
      } catch {
        // Best-effort cleanup of abandoned temp upload
      }
    }
  }, []);

  // Submit Video Upload -> Auth Gate (if Guest) -> AI Speech Recognition
  const handleStartAiTranscription = async () => {
    // If an uploaded file is already waiting on auth/retry, avoid re-uploading unnecessarily
    if (pendingUpload && pendingUpload.status === 'awaiting_auth') {
      if (isAuthenticated) {
        await resumePendingTranscription(pendingUpload);
      } else {
        redirectToLoginForUpload();
      }
      return;
    }

    if (!videoFile) {
      setVideoError('Please select a video file first.');
      return;
    }

    setProcessingStage('uploading');
    setUploadPercent(0);
    setProcessingError(null);

    const formMeta = buildFormMetadata();
    const { promise: extractPromise, cancel: cancelExtract } =
      transcribeService.uploadAndExtractVideo(videoFile, {
        title: formMeta.title.trim() || videoFile.name,
        language: formMeta.language,
        startSec: formMeta.useClipRange ? formMeta.clipStartSec : undefined,
        endSec: formMeta.useClipRange ? formMeta.clipEndSec : undefined,
        onProgress: (percent) => {
          setUploadPercent(percent);
        },
        onStageChange: (stage) => {
          setProcessingStage(stage);
        },
      });

    cancelUploadRef.current = cancelExtract;

    try {
      const extracted = await extractPromise;

      // Authentication Redirect: preserve extracted upload and navigate directly to /login BEFORE transcription
      if (!isAuthenticated) {
        const saved = savePendingUpload({
          fileName: videoFile.name,
          fileSizeBytes: videoFile.size,
          extracted,
          formMetadata: formMeta,
        });
        setPendingUpload(saved);
        setProcessingStage('idle');
        cancelUploadRef.current = null;
        redirectToLoginForUpload();
        return;
      }

      // Authenticated user proceeds directly into Speech-to-Text without interruption
      const { promise: recognizePromise, cancel: cancelRecognize } =
        transcribeService.transcribeExtractedAudio(extracted, {
          title: formMeta.title.trim() || extracted.title,
          language: formMeta.language,
          startSec: formMeta.useClipRange ? formMeta.clipStartSec : undefined,
          endSec: formMeta.useClipRange ? formMeta.clipEndSec : undefined,
          onStageChange: (stage) => {
            setProcessingStage(stage);
          },
        });
      cancelUploadRef.current = cancelRecognize;

      const result = await recognizePromise;
      setProcessingStage('completed');

      const customLesson = buildLessonFromTranscription(result, formMeta);
      const providerLabel = result.model ? `${result.provider} · ${result.model}` : result.provider;
      if (onReviewTranscript) {
        onReviewTranscript(customLesson, providerLabel);
      } else {
        onStartCustomPractice(customLesson);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setProcessingStage('error');
      setProcessingError(msg);
    } finally {
      cancelUploadRef.current = null;
    }
  };

  // Cancel in-flight upload
  const handleCancelUpload = () => {
    if (cancelUploadRef.current) {
      cancelUploadRef.current();
      cancelUploadRef.current = null;
    }
    setProcessingStage('idle');
    setUploadPercent(0);
  };

  // Submit Manual / Subtitles Practice
  const handleSubmitManual = (e: React.FormEvent) => {
    e.preventDefault();

    if (!previewUrl || !videoFile) {
      setVideoError('Please choose a video file first.');
      return;
    }

    if (parsedSegments.length === 0) {
      setSubtitleError('Please provide subtitles or enter a transcript to practice.');
      return;
    }

    const parsedYear = parseInt(releaseYear, 10);
    const finalLesson: VideoLesson = {
      id: `user-upload-${Date.now()}`,
      title: title.trim() || 'Custom Upload Lesson',
      contentTitle:
        category === 'anime'
          ? animeTitle.trim() || contentTitle.trim() || undefined
          : contentTitle.trim() || undefined,
      sceneTitle: title.trim() || undefined,
      releaseYear: Number.isFinite(parsedYear) ? parsedYear : undefined,
      description: description.trim() || `User uploaded video practice (${parsedSegments.length} sentences).`,
      category,
      difficulty,
      audioLanguage,
      transcriptLanguage,
      ...(category === 'anime'
        ? {
            animeTitle: animeTitle.trim() || contentTitle.trim() || undefined,
            animeTheme,
          }
        : {}),
      isUserUpload: true,
      license: 'User Uploaded (Authorized Personal Practice)',
      licenseStatus: 'user-uploaded',
      videoUrl: previewUrl,
      durationMs: videoDurationMs || parsedSegments.length * 6000,
      segments: parsedSegments,
    };

    if (onReviewTranscript) {
      onReviewTranscript(finalLesson, 'Manual / Subtitles');
    } else {
      onStartCustomPractice(finalLesson);
    }
  };

  const isProcessing =
    processingStage === 'uploading' ||
    processingStage === 'extracting' ||
    processingStage === 'transcribing';

  return (
    <div className="bg-white dark:bg-surface-cardDark rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-xl max-w-4xl mx-auto space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="border-b border-slate-100 dark:border-slate-800 pb-5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 text-xs font-semibold uppercase tracking-wider mb-2">
          <Upload className="w-3.5 h-3.5" />
          <span>Upload Video</span>
        </div>
        <h2 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
          Turn Any Video Into Listening Practice
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Upload a video with spoken English dialogue. FFmpeg extracts its audio and Gemini Speech Recognition aligns every sentence for interactive typing practice.
        </p>
      </div>

      {/* Preserved Pending Upload Banner (shown if guest closed auth gate cleanly) */}
      {pendingUpload && pendingUpload.status === 'awaiting_auth' && !isProcessing && (
        <div className="p-4 sm:p-5 rounded-2xl bg-brand-50/70 dark:bg-brand-950/35 border border-brand-200 dark:border-brand-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fadeIn">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-brand-600/15 text-brand-600 dark:text-brand-400 shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Your video is ready: {pendingUpload.extracted.title || pendingUpload.fileName}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Upload succeeded and audio is preserved. Sign in or create a free account to generate its transcript without re-uploading.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                isAuthenticated
                  ? void resumePendingTranscription(pendingUpload)
                  : redirectToLoginForUpload()
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold shadow-sm transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAuthenticated ? 'Continue Transcription' : 'Continue & Sign In'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleDiscardPendingUpload()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Discard</span>
            </button>
          </div>
        </div>
      )}

      {/* Transcription Method Selector Tabs */}
      <div className="grid grid-cols-2 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setTranscriptionMethod('ai')}
          className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all ${
            transcriptionMethod === 'ai'
              ? 'bg-white dark:bg-surface-cardDark text-brand-600 dark:text-brand-400 shadow-sm'
              : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Sparkles className="w-4 h-4 text-brand-500" />
          <span>AI Automatic Transcription (Whisper)</span>
        </button>

        <button
          type="button"
          onClick={() => setTranscriptionMethod('subtitles')}
          className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all ${
            transcriptionMethod === 'subtitles'
              ? 'bg-white dark:bg-surface-cardDark text-brand-600 dark:text-brand-400 shadow-sm'
              : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <FileText className="w-4 h-4 text-emerald-500" />
          <span>Attach Subtitles (SRT / VTT)</span>
        </button>
      </div>

      {/* Step 1: Video File Picker & Drag-and-Drop */}
      <div className="space-y-2">
        <label className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center justify-between">
          <span>1. Select English Video File (MP4, WebM, MOV)</span>
          <span className="text-xs font-normal text-slate-400">Max size: {maxFileSizeMb}MB</span>
        </label>

        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all ${
            isDragging
              ? 'border-brand-500 bg-brand-50/40 dark:bg-brand-950/40 scale-[1.01]'
              : videoFile
              ? 'border-brand-500 bg-brand-50/20 dark:bg-brand-950/20'
              : 'border-slate-300 dark:border-slate-700 hover:border-brand-400 dark:hover:border-brand-600 bg-slate-50/50 dark:bg-slate-900/40'
          }`}
        >
          <input
            type="file"
            accept="video/mp4,video/webm,video/quicktime,video/x-matroska,.mp4,.webm,.mov"
            onChange={handleVideoFileChange}
            id="video-upload-input"
            className="hidden"
            disabled={isProcessing}
          />
          <label
            htmlFor="video-upload-input"
            className={`flex flex-col items-center gap-2 ${
              isProcessing ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
            }`}
          >
            <FileVideo
              className={`w-10 h-10 ${videoFile ? 'text-brand-600 dark:text-brand-400' : 'text-slate-400'}`}
            />
            {videoFile ? (
              <div>
                <p className="font-semibold text-sm text-slate-800 dark:text-slate-200">{videoFile.name}</p>
                <p className="text-xs text-slate-400">
                  {(videoFile.size / (1024 * 1024)).toFixed(1)} MB ·{' '}
                  {videoDurationMs > 0
                    ? `${Math.round(videoDurationMs / 1000)}s duration`
                    : 'Inspecting video duration...'}
                </p>
                <p className="text-[11px] text-brand-600 dark:text-brand-400 mt-1 font-medium">
                  Click or drop to replace file
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Drag and drop your video file here
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Supports MP4, WebM, MOV, and MKV with audible spoken English dialogue
                  </p>
                </div>
                <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold shadow-sm transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Browse Files</span>
                </span>
              </div>
            )}
          </label>
        </div>

        {videoError && (
          <p className="text-xs text-rose-500 flex items-center gap-1.5 mt-1 font-medium">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>{videoError}</span>
          </p>
        )}
      </div>

      {/* Step 2: Metadata (Title, Category, Difficulty, Audio & Transcript Language) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="space-y-1 md:col-span-2 lg:col-span-1">
          <label className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            2. Lesson Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={category === 'anime' ? 'e.g. Naruto Speech or Dialogue' : 'e.g. Technology Interview'}
            disabled={isProcessing}
            required
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-cardDark text-slate-900 dark:text-slate-100 text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Category
          </label>
          <select
            value={category}
            onChange={(e) => {
              const nextCat = e.target.value as VideoLessonCategory;
              setCategory(nextCat);
              if (nextCat === 'anime' && audioLanguage === 'en') {
                setAudioLanguage('en-dub');
              } else if (
                (nextCat === 'recent-movies' || nextCat === 'tv-shows') &&
                audioLanguage === 'en-dub'
              ) {
                setAudioLanguage('en');
              }
            }}
            disabled={isProcessing}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-cardDark text-slate-900 dark:text-slate-100 text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
          >
            <option value="recent-movies">Recent Movies</option>
            <option value="tv-shows">TV Shows</option>
            <option value="anime">Anime</option>
            <option value="user-upload">General Upload</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Difficulty Tier
          </label>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as LessonDifficulty)}
            disabled={isProcessing}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-cardDark text-slate-900 dark:text-slate-100 text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
          >
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
            <option value="expert">Expert</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1">
            <Languages className="w-4 h-4 text-brand-500" />
            <span>Audio Language</span>
          </label>
          <select
            value={audioLanguage}
            onChange={(e) => {
              const nextAudio = e.target.value as AudioLanguage;
              setAudioLanguage(nextAudio);
              setLanguage(nextAudio === 'ja' ? 'ja' : 'en');
              setTranscriptLanguage('en');
            }}
            disabled={isProcessing}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-cardDark text-slate-900 dark:text-slate-100 text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
          >
            <option value="en">English (Original)</option>
            <option value="en-dub">English Dub</option>
            <option value="ja">Japanese (Original Audio)</option>
          </select>
        </div>
      </div>

      {/* Anime-Specific Metadata (shown when Category is Anime) */}
      {category === 'anime' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/70 dark:border-indigo-800/40">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Anime Series Title (Optional)
            </label>
            <input
              type="text"
              list="popular-anime-list"
              value={animeTitle}
              onChange={(e) => setAnimeTitle(e.target.value)}
              placeholder="e.g. Naruto, Spy x Family, Haikyuu!!"
              disabled={isProcessing}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-cardDark text-slate-900 dark:text-slate-100 text-xs focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
            <datalist id="popular-anime-list">
              {POPULAR_ANIME_SERIES.map((series) => (
                <option key={series.title} value={series.title} />
              ))}
            </datalist>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Dialogue Style
            </label>
            <select
              value={animeTheme}
              onChange={(e) => setAnimeTheme(e.target.value as AnimeThemeTag)}
              disabled={isProcessing}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-cardDark text-slate-900 dark:text-slate-100 text-xs focus:ring-2 focus:ring-brand-500 focus:outline-none"
            >
              {Object.entries(ANIME_THEME_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Typing Transcript Language
            </label>
            <select
              value={transcriptLanguage}
              onChange={(e) => setTranscriptLanguage(e.target.value as TranscriptLanguage)}
              disabled={isProcessing}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-cardDark text-slate-900 dark:text-slate-100 text-xs focus:ring-2 focus:ring-brand-500 focus:outline-none"
            >
              <option value="en">English Transcript (Recommended for English Typing)</option>
              <option value="ja">Japanese Transcript</option>
            </select>
          </div>
        </div>
      )}

      {/* Optional Movie / Show Content Title & Release Year */}
      {category !== 'anime' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1 md:col-span-2">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              Movie / TV Show Title (Optional)
            </label>
            <input
              type="text"
              value={contentTitle}
              onChange={(e) => setContentTitle(e.target.value)}
              placeholder={
                category === 'tv-shows'
                  ? 'e.g. Severance, The Bear, Abbott Elementary'
                  : 'e.g. Oppenheimer, The Holdovers, Dune: Part Two'
              }
              disabled={isProcessing}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-cardDark text-slate-900 dark:text-slate-100 text-xs focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              Release Year (Optional)
            </label>
            <input
              type="number"
              min={1950}
              max={2030}
              value={releaseYear}
              onChange={(e) => setReleaseYear(e.target.value)}
              placeholder="e.g. 2024"
              disabled={isProcessing}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-cardDark text-slate-900 dark:text-slate-100 text-xs focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Optional Description */}
      <div className="space-y-1">
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
          Description (Optional)
        </label>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Brief description or context of this video practice..."
          disabled={isProcessing}
          className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-cardDark text-slate-900 dark:text-slate-100 text-xs focus:ring-2 focus:ring-brand-500 focus:outline-none"
        />
      </div>

      {/* Step 3: Video & Audio Preview Player (before processing) */}
      {previewUrl && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-slate-950 text-white space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span className="font-semibold flex items-center gap-1.5">
                <Volume2 className="w-4 h-4 text-emerald-400" />
                <span>Preview Video & Check Audio</span>
              </span>
              <span>{videoDurationMs > 0 ? `${(videoDurationMs / 1000).toFixed(1)}s` : ''}</span>
            </div>

            <div className="relative aspect-video max-h-56 rounded-xl overflow-hidden bg-black mx-auto">
              <video
                ref={previewVideoRef}
                src={previewUrl}
                controls
                className="w-full h-full object-contain"
                playsInline
              />
            </div>
            <p className="text-[11px] text-slate-400 text-center">
              Play the preview to confirm the spoken English dialogue is clearly audible before extracting.
            </p>
          </div>

          {/* Short Clip Selection for Long Videos */}
          <div className="p-4 rounded-2xl bg-brand-50/50 dark:bg-brand-950/20 border border-brand-200/60 dark:border-brand-800/40 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useClipRange}
                  onChange={(e) => setUseClipRange(e.target.checked)}
                  disabled={isProcessing}
                  className="w-4 h-4 rounded text-brand-600 focus:ring-brand-500 border-slate-300"
                />
                <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200">
                  Select Short Dialogue Clip (5–20s Recommended for Listening Practice)
                </span>
              </label>

              {useClipRange && (
                <span className="text-xs font-mono font-bold text-brand-700 dark:text-brand-300 bg-white dark:bg-slate-900 px-2.5 py-1 rounded-lg border border-brand-200 dark:border-brand-800 self-start sm:self-auto">
                  {(clipEndSec - clipStartSec).toFixed(1)}s Selected
                </span>
              )}
            </div>

            {useClipRange && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div>
                  <label className="text-xs text-slate-500 font-semibold block mb-1">
                    Clip Start (seconds)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={Math.max(0, clipEndSec - 1)}
                    step="0.5"
                    value={clipStartSec}
                    onChange={(e) => setClipStartSec(parseFloat(e.target.value) || 0)}
                    disabled={isProcessing}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-cardDark text-slate-900 dark:text-slate-100 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-500 font-semibold block mb-1">
                    Clip End (seconds)
                  </label>
                  <input
                    type="number"
                    min={clipStartSec + 1}
                    max={videoDurationMs > 0 ? Math.round(videoDurationMs / 1000) : 3600}
                    step="0.5"
                    value={clipEndSec}
                    onChange={(e) => setClipEndSec(parseFloat(e.target.value) || 10)}
                    disabled={isProcessing}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-cardDark text-slate-900 dark:text-slate-100 text-xs font-mono"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => {
                      if (previewVideoRef.current) {
                        previewVideoRef.current.currentTime = clipStartSec;
                        previewVideoRef.current.play();
                      }
                    }}
                    disabled={isProcessing}
                    className="w-full py-1.5 px-3 rounded-xl border border-brand-300 dark:border-brand-700 bg-white dark:bg-slate-800 hover:bg-brand-50 dark:hover:bg-brand-950/40 text-brand-600 dark:text-brand-400 font-semibold text-xs flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <span>Play From Start ({clipStartSec}s)</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mode A: AI Automatic Speech-to-Text Workflow */}
      {transcriptionMethod === 'ai' && (
        <div className="space-y-4 pt-2">
          {/* Explicit ASR Configuration Warning when backend credentials are missing */}
          {asrStatus && asrStatus.asr.configured === false && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-amber-800 dark:text-amber-300">
                  Real Speech-to-Text Credentials Missing on Server
                </h4>
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  Automatic AI transcription requires a valid{' '}
                  <code className="px-1 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 font-mono">
                    GEMINI_API_KEY
                  </code>
                  ,{' '}
                  <code className="px-1 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 font-mono">
                    OPENAI_API_KEY
                  </code>
                  , or{' '}
                  <code className="px-1 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 font-mono">
                    GROQ_API_KEY
                  </code>{' '}
                  configured in <code className="font-mono">server/.env</code>. Mock placeholder sentences have been disabled. You can configure a backend key and restart the server, or use <strong>Attach Subtitles (SRT / VTT)</strong> above.
                </p>
              </div>
            </div>
          )}

          {asrStatus && asrStatus.asr.configured && (
            <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Active Speech Recognition: <strong>{asrStatus.asr.activeProvider}</strong>
                {asrStatus.asr.model ? ` (${asrStatus.asr.model})` : ''}
              </span>
            </div>
          )}

          {asrStatusError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 text-xs text-rose-600 dark:text-rose-400">
              {asrStatusError}
            </div>
          )}

          {/* Progress / Status Display during upload & transcription */}
          {isProcessing && (
            <div className="p-5 rounded-2xl bg-brand-50/60 dark:bg-brand-950/40 border border-brand-200 dark:border-brand-800 space-y-3 animate-fadeIn">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2 font-semibold text-brand-700 dark:text-brand-300">
                  <Loader2 className="w-4 h-4 animate-spin text-brand-600 dark:text-brand-400" />
                  {processingStage === 'uploading' && <span>Uploading video to server ({uploadPercent}%)...</span>}
                  {processingStage === 'extracting' && <span>Extracting original audio track via native FFmpeg...</span>}
                  {processingStage === 'transcribing' && (
                    <span>AI Speech Recognition converting speech to timestamped text...</span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleCancelUpload}
                  className="text-xs text-slate-500 hover:text-rose-500 flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
              </div>

              {/* Progress Bar */}
              <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-brand-600 transition-all duration-300"
                  style={{
                    width:
                      processingStage === 'uploading'
                        ? `${uploadPercent}%`
                        : processingStage === 'extracting'
                        ? '80%'
                        : '95%',
                  }}
                />
              </div>

              <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span className={processingStage === 'uploading' ? 'font-bold text-brand-600' : ''}>
                  1. Upload
                </span>
                <span className={processingStage === 'extracting' ? 'font-bold text-brand-600' : ''}>
                  2. Audio Extraction
                </span>
                <span className={processingStage === 'transcribing' ? 'font-bold text-brand-600' : ''}>
                  3. Speech-to-Text
                </span>
                <span>4. Review in Editor</span>
              </div>
            </div>
          )}

          {/* Processing Error Message */}
          {processingError && (
            <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-500 flex-shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-rose-700 dark:text-rose-300">
                  Audio Extraction or Transcription Error
                </h4>
                <p className="text-xs text-rose-600 dark:text-rose-400">{processingError}</p>
                <button
                  type="button"
                  onClick={handleStartAiTranscription}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:underline pt-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Retry Transcription</span>
                </button>
              </div>
            </div>
          )}

          {/* AI Trigger Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onCancel}
              disabled={isProcessing}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-40"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleStartAiTranscription}
              disabled={(!videoFile && !(pendingUpload && pendingUpload.status === 'awaiting_auth')) || isProcessing}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold bg-brand-600 hover:bg-brand-500 text-white shadow-md transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    {processingStage === 'transcribing' ? 'Generating Transcript...' : 'Uploading Video...'}
                  </span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {isAuthenticated
                      ? 'Extract Audio & Transcribe with AI'
                      : 'Upload Video & Continue'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Mode B: Manual SRT / VTT Subtitle Upload or Paste */}
      {transcriptionMethod === 'subtitles' && (
        <form onSubmit={handleSubmitManual} className="space-y-6 pt-2">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                3. Subtitle File or Spoken Transcript
              </label>

              <div className="flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-xs">
                <button
                  type="button"
                  onClick={() => setSubtitleMode('file')}
                  className={`px-3 py-1 rounded-md font-medium transition-all ${
                    subtitleMode === 'file'
                      ? 'bg-white dark:bg-surface-cardDark text-brand-600 dark:text-brand-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Upload SRT / VTT
                </button>
                <button
                  type="button"
                  onClick={() => setSubtitleMode('manual')}
                  className={`px-3 py-1 rounded-md font-medium transition-all ${
                    subtitleMode === 'manual'
                      ? 'bg-white dark:bg-surface-cardDark text-brand-600 dark:text-brand-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Paste Text
                </button>
              </div>
            </div>

            {subtitleMode === 'file' ? (
              <div className="border border-slate-200 dark:border-slate-700 rounded-2xl p-4 bg-slate-50/50 dark:bg-slate-900/30 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <FileText className="w-8 h-8 text-brand-500 flex-shrink-0" />
                  <div>
                    <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200">
                      {subtitleFile ? subtitleFile.name : 'Select an .srt or .vtt subtitle file'}
                    </p>
                    <p className="text-xs text-slate-400">
                      Timestamps will be extracted automatically from your subtitle file.
                    </p>
                  </div>
                </div>

                <div>
                  <input
                    type="file"
                    accept=".srt,.vtt,text/vtt,application/x-subrip"
                    onChange={handleSubtitleFileChange}
                    id="subtitle-upload-input"
                    className="hidden"
                  />
                  <label
                    htmlFor="subtitle-upload-input"
                    className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer text-slate-700 dark:text-slate-200 shadow-sm block"
                  >
                    {subtitleFile ? 'Change File' : 'Browse File'}
                  </label>
                </div>
              </div>
            ) : (
              <div className="space-y-1">
                <textarea
                  value={manualTranscript}
                  onChange={(e) => handleManualTranscriptChange(e.target.value)}
                  placeholder="Paste the English sentences spoken in the video here... (Each sentence will become a practice step)"
                  rows={4}
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-cardDark text-slate-900 dark:text-slate-100 text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
                />
                <p className="text-[11px] text-slate-400 flex items-center gap-1">
                  <Info className="w-3.5 h-3.5" />
                  <span>Sentences will be proportional to the video duration for synchronized practice.</span>
                </p>
              </div>
            )}

            {subtitleError && (
              <p className="text-xs text-rose-500 flex items-center gap-1.5 mt-1 font-medium">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>{subtitleError}</span>
              </p>
            )}

            {parsedSegments.length > 0 && (
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800/40">
                <CheckCircle2 className="w-4 h-4" />
                <span>Parsed {parsedSegments.length} practice sentences from your subtitles.</span>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onCancel}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={!videoFile || parsedSegments.length === 0}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold bg-brand-600 hover:bg-brand-500 text-white shadow-md transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Sparkles className="w-4 h-4" />
              <span>Review Sentences in Editor</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
