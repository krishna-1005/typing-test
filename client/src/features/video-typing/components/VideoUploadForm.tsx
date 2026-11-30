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

import React, { useState, useRef, useEffect } from 'react';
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
} from 'lucide-react';
import type { VideoLesson, LessonDifficulty, TranscriptSegment } from '../types';
import { parseSrtOrVtt, parseManualTranscript } from '../utils/subtitleParser';
import { transcribeService } from '../services/transcribeService';

export interface VideoUploadFormProps {
  onStartCustomPractice: (lesson: VideoLesson) => void;
  onReviewTranscript?: (lesson: VideoLesson, providerName?: string) => void;
  onCancel: () => void;
}

const MAX_FILE_SIZE_MB = 150;
const SUPPORTED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska'];

type ProcessingStage = 'idle' | 'uploading' | 'extracting' | 'transcribing' | 'completed' | 'error';

export const VideoUploadForm: React.FC<VideoUploadFormProps> = ({
  onStartCustomPractice,
  onReviewTranscript,
  onCancel,
}) => {
  // Workflow Mode: AI Automatic Transcription vs Manual/Subtitles
  const [transcriptionMethod, setTranscriptionMethod] = useState<'ai' | 'subtitles'>('ai');

  // Form Inputs
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [difficulty, setDifficulty] = useState<LessonDifficulty>('intermediate');
  const [language, setLanguage] = useState<string>('en');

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

  // Drag-and-drop state
  const [isDragging, setIsDragging] = useState<boolean>(false);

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
    if (sizeInMb > MAX_FILE_SIZE_MB) {
      setVideoError(`File size exceeds limit (${sizeInMb.toFixed(1)}MB). Max allowed is ${MAX_FILE_SIZE_MB}MB.`);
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

  // Submit AI Speech Recognition Upload
  const handleStartAiTranscription = async () => {
    if (!videoFile) {
      setVideoError('Please select a video file first.');
      return;
    }

    setProcessingStage('uploading');
    setUploadPercent(0);
    setProcessingError(null);

    const { promise, cancel } = transcribeService.uploadAndTranscribe(videoFile, {
      title: title.trim() || videoFile.name,
      language,
      startSec: useClipRange ? clipStartSec : undefined,
      endSec: useClipRange ? clipEndSec : undefined,
      onProgress: (percent) => {
        setUploadPercent(percent);
      },
      onStageChange: (stage) => {
        setProcessingStage(stage);
      },
    });

    cancelUploadRef.current = cancel;

    try {
      // Audio extraction + Speech recognition stage
      const result = await promise;
      setProcessingStage('completed');

      const customLesson: VideoLesson = {
        id: `upload-${Date.now()}`,
        title: result.title || title.trim() || 'Custom Upload Lesson',
        description:
          description.trim() ||
          `Video transcript generated with ${result.provider} (${result.segments.length} sentences).`,
        difficulty,
        videoUrl: result.videoUrl, // Streams via backend with HTTP 206 Range support!
        durationMs: result.durationMs || videoDurationMs,
        segments: result.segments,
      };

      if (onReviewTranscript) {
        onReviewTranscript(customLesson, result.provider);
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

    const finalLesson: VideoLesson = {
      id: `user-upload-${Date.now()}`,
      title: title.trim() || 'Custom Upload Lesson',
      description: description.trim() || `User uploaded video practice (${parsedSegments.length} sentences).`,
      difficulty,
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
          <span>Upload Custom English Video</span>
        </div>
        <h2 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
          Automatic Video-to-Transcript Practice
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Upload any English video. The system extracts its authentic audio, uses Whisper speech recognition to transcribe timestamped sentences, and lets you review them before typing.
        </p>
      </div>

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
          <span className="text-xs font-normal text-slate-400">Max size: {MAX_FILE_SIZE_MB}MB</span>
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
              <div>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Drag and drop your video file here, or click to browse
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Supports MP4, WebM, MOV with audible spoken English track
                </p>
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

      {/* Step 2: Metadata (Title, Difficulty, Language) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-1">
          <label className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            2. Lesson Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Technology Interview or TED Talk"
            disabled={isProcessing}
            required
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-cardDark text-slate-900 dark:text-slate-100 text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
          />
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
            <span>Language</span>
          </label>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            disabled={isProcessing}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-cardDark text-slate-900 dark:text-slate-100 text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
          >
            <option value="en">English (Default)</option>
            <option value="">Auto-Detect Language</option>
          </select>
        </div>
      </div>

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
          {/* Progress / Status Display during upload & transcription */}
          {isProcessing && (
            <div className="p-5 rounded-2xl bg-brand-50/60 dark:bg-brand-950/40 border border-brand-200 dark:border-brand-800 space-y-3 animate-fadeIn">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2 font-semibold text-brand-700 dark:text-brand-300">
                  <Loader2 className="w-4 h-4 animate-spin text-brand-600 dark:text-brand-400" />
                  {processingStage === 'uploading' && <span>Uploading video to server ({uploadPercent}%)...</span>}
                  {processingStage === 'extracting' && <span>Extracting original audio track via native FFmpeg...</span>}
                  {processingStage === 'transcribing' && (
                    <span>Whisper ASR converting speech to timestamped text...</span>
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
              disabled={!videoFile || isProcessing}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold bg-brand-600 hover:bg-brand-500 text-white shadow-md transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Processing Audio...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Extract Audio & Transcribe with AI</span>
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
