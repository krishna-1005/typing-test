/**
 * VocaLearn — TranscriptEditor Component
 * Interactive editor allowing users to review, edit, tweak timestamps,
 * preview audio segments, add/delete sentences, and export SRT/VTT before starting typing practice.
 */

import React, { useState, useRef } from 'react';
import {
  Play,
  Pause,
  Download,
  Trash2,
  Plus,
  Sparkles,
  ArrowLeft,
  Volume2,
  Clock,
} from 'lucide-react';
import type { TranscriptSegment, VideoLesson, LessonDifficulty } from '../types';
import { resolveMediaUrl } from '../../../services/api';
import {
  exportToSrt,
  exportToVtt,
  downloadFile,
  formatMsToTimestamp,
} from '../utils/subtitleParser';

export interface TranscriptEditorProps {
  initialLesson: VideoLesson;
  providerName?: string;
  onConfirmPractice: (finalLesson: VideoLesson) => void;
  onBack: () => void;
}

export const TranscriptEditor: React.FC<TranscriptEditorProps> = ({
  initialLesson,
  providerName,
  onConfirmPractice,
  onBack,
}) => {
  const [title, setTitle] = useState(initialLesson.title);
  const [difficulty, setDifficulty] = useState<LessonDifficulty>(initialLesson.difficulty);
  const [segments, setSegments] = useState<TranscriptSegment[]>(initialLesson.segments);

  // Video preview player state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTimeMs, setCurrentTimeMs] = useState<number>(0);
  const [auditioningSegmentId, setAuditioningSegmentId] = useState<string | null>(null);
  const [videoLoadError, setVideoLoadError] = useState<string | null>(null);
  const auditionEndMsRef = useRef<number | null>(null);
  const pendingPlayAfterSeekRef = useRef<boolean>(false);

  // Time formatting helper for inputs (e.g. "00:03.500")
  const formatSecondsInput = (ms: number): string => {
    const totalSec = ms / 1000;
    return totalSec.toFixed(2);
  };

  const parseSecondsInput = (val: string): number => {
    const num = parseFloat(val);
    return isNaN(num) ? 0 : Math.round(num * 1000);
  };

  // Video timeupdate tracking
  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    const nowMs = Math.round(videoRef.current.currentTime * 1000);
    setCurrentTimeMs(nowMs);

    // Stop if auditioning a specific segment and reached its endMs
    if (auditionEndMsRef.current !== null && nowMs >= auditionEndMsRef.current) {
      videoRef.current.pause();
      setIsPlaying(false);
      setAuditioningSegmentId(null);
      auditionEndMsRef.current = null;
    }
  };

  // Audition a specific segment (plays the exact original audio segment between startMs and endMs)
  const playSegment = (segment: TranscriptSegment) => {
    const video = videoRef.current;
    if (!video) return;

    if (auditioningSegmentId === segment.id && isPlaying) {
      video.pause();
      setIsPlaying(false);
      auditionEndMsRef.current = null;
      setAuditioningSegmentId(null);
      pendingPlayAfterSeekRef.current = false;
      return;
    }

    const targetSec = Math.max(0, segment.startMs / 1000);
    auditionEndMsRef.current = segment.playbackEndMs ?? segment.endMs;
    setAuditioningSegmentId(segment.id);
    setVideoLoadError(null);

    if (Math.abs(video.currentTime - targetSec) > 0.05) {
      pendingPlayAfterSeekRef.current = true;
      video.currentTime = targetSec;
    } else {
      pendingPlayAfterSeekRef.current = false;
      video
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const handleSeeked = () => {
    const video = videoRef.current;
    if (!video || !pendingPlayAfterSeekRef.current) return;
    pendingPlayAfterSeekRef.current = false;
    video
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => setIsPlaying(false));
  };

  const togglePlayPause = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
      auditionEndMsRef.current = null;
      setAuditioningSegmentId(null);
    } else {
      auditionEndMsRef.current = null;
      setAuditioningSegmentId(null);
      videoRef.current.play().then(() => {
        setIsPlaying(true);
      });
    }
  };

  // Segment editing handlers
  const updateSegmentText = (id: string, text: string) => {
    setSegments((prev) =>
      prev.map((seg) => (seg.id === id ? { ...seg, text } : seg))
    );
  };

  const updateSegmentTimes = (id: string, startMs: number, endMs: number) => {
    setSegments((prev) =>
      prev.map((seg) => {
        if (seg.id !== id) return seg;
        const endEdited = endMs !== seg.endMs;
        return {
          ...seg,
          startMs,
          endMs,
          ...(endEdited
            ? { playbackEndMs: endMs, boundaryDetectionMethod: 'manual-override' as const }
            : {}),
        };
      })
    );
  };

  const deleteSegment = (id: string) => {
    setSegments((prev) => {
      const filtered = prev.filter((seg) => seg.id !== id);
      return filtered.map((seg, idx) => ({
        ...seg,
        sentenceIndex: idx,
      }));
    });
  };

  const addSegment = (afterIndex: number) => {
    const prevSeg = segments[afterIndex];
    const newStartMs = prevSeg ? prevSeg.endMs + 200 : 0;
    const newEndMs = newStartMs + 4000;

    const newSegment: TranscriptSegment = {
      id: `custom-seg-${Date.now()}`,
      sentenceIndex: afterIndex + 1,
      startMs: newStartMs,
      endMs: newEndMs,
      text: 'New spoken sentence here.',
    };

    const next = [...segments];
    next.splice(afterIndex + 1, 0, newSegment);

    // Re-index
    const reindexed = next.map((seg, idx) => ({
      ...seg,
      sentenceIndex: idx,
    }));
    setSegments(reindexed);
  };

  // Export handlers
  const handleExportSrt = () => {
    const srt = exportToSrt(segments);
    const safeName = title.toLowerCase().replace(/[^a-z0-9]/g, '_') || 'transcript';
    downloadFile(srt, `${safeName}.srt`, 'text/plain');
  };

  const handleExportVtt = () => {
    const vtt = exportToVtt(segments);
    const safeName = title.toLowerCase().replace(/[^a-z0-9]/g, '_') || 'transcript';
    downloadFile(vtt, `${safeName}.vtt`, 'text/vtt');
  };

  // Launch practice session
  const handleStartPractice = () => {
    const cleanedSegments = segments
      .map((s, idx) => ({
        ...s,
        sentenceIndex: idx,
        text: s.text.trim(),
      }))
      .filter((s) => s.text.length > 0);

    if (cleanedSegments.length === 0) {
      alert('Please provide at least one valid spoken sentence to practice.');
      return;
    }

    const finalLesson: VideoLesson = {
      ...initialLesson,
      title: title.trim() || initialLesson.title,
      difficulty,
      segments: cleanedSegments,
      boundaryAligned: true,
    };

    onConfirmPractice(finalLesson);
  };

  return (
    <div className="bg-white dark:bg-surface-cardDark rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-xl max-w-5xl mx-auto space-y-8 animate-fadeIn">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
            title="Back to upload"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Transcript Review & Editor</span>
              {providerName && (
                <span className="text-[10px] font-mono opacity-80">({providerName})</span>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              Review & Fine-Tune Sentences
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Listen to the video, verify timestamps, edit any detected words, and confirm before typing practice.
            </p>
          </div>
        </div>

        {/* Export and Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportSrt}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-all shadow-sm"
            title="Download SRT Subtitle file"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export SRT</span>
          </button>

          <button
            type="button"
            onClick={handleExportVtt}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-all shadow-sm"
            title="Download WebVTT file"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export VTT</span>
          </button>

          <button
            type="button"
            onClick={handleStartPractice}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold bg-brand-600 hover:bg-brand-500 text-white shadow-md transition-all active:scale-95"
          >
            <Sparkles className="w-4 h-4" />
            <span>Start Practice ({segments.length} Sentences)</span>
          </button>
        </div>
      </div>

      {/* Lesson Metadata Inputs */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-slate-50/70 dark:bg-slate-900/40 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="md:col-span-3 space-y-1">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Lesson Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-cardDark text-slate-900 dark:text-slate-100 text-sm font-semibold focus:ring-2 focus:ring-brand-500 focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Difficulty Tier
          </label>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as LessonDifficulty)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-cardDark text-slate-900 dark:text-slate-100 text-sm font-semibold focus:ring-2 focus:ring-brand-500 focus:outline-none"
          >
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
            <option value="expert">Expert</option>
          </select>
        </div>
      </div>

      {/* Interactive Video Preview Player */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-3 sticky top-6">
          <div className="bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 shadow-lg relative group">
            <video
              ref={videoRef}
              src={resolveMediaUrl(initialLesson.videoUrl)}
              onTimeUpdate={handleTimeUpdate}
              onSeeked={handleSeeked}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => {
                setIsPlaying(false);
                auditionEndMsRef.current = null;
                setAuditioningSegmentId(null);
              }}
              onError={() => {
                setIsPlaying(false);
                setVideoLoadError('Unable to play the video preview stream.');
              }}
              className="w-full aspect-video object-contain bg-black"
              playsInline
            />
            {videoLoadError && (
              <div className="px-3 py-2 bg-rose-950/90 text-rose-200 text-xs text-center">
                {videoLoadError}
              </div>
            )}

            {/* Video overlay controls */}
            <div className="p-3 bg-slate-900/90 flex items-center justify-between text-xs text-white">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={togglePlayPause}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                </button>
                <span className="font-mono text-slate-300">
                  {formatMsToTimestamp(currentTimeMs, '.')}
                </span>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Auditioning Audio</span>
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-brand-50/50 dark:bg-brand-950/20 border border-brand-200/50 dark:border-brand-800/40 text-xs text-slate-600 dark:text-slate-400 space-y-1">
            <p className="font-semibold text-brand-700 dark:text-brand-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>Interactive Segment Audition</span>
            </p>
            <p>
              Click the <Play className="w-3 h-3 inline fill-current mx-0.5 text-brand-600" /> button beside any sentence to play just that sentence's audio clip in the video.
            </p>
          </div>
        </div>

        {/* Sentence Segments List */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider px-2">
            <span>Sentences & Timestamps ({segments.length})</span>
            <button
              type="button"
              onClick={() => addSegment(segments.length - 1)}
              className="inline-flex items-center gap-1 text-brand-600 dark:text-brand-400 hover:underline capitalize"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add sentence at bottom</span>
            </button>
          </div>

          <div className="space-y-3 max-h-[550px] overflow-y-auto pr-1">
            {segments.map((seg, idx) => {
              const isAuditioning = auditioningSegmentId === seg.id;
              const hasTimeError = seg.startMs >= seg.endMs;

              return (
                <div
                  key={seg.id}
                  className={`p-4 rounded-2xl border transition-all ${
                    isAuditioning
                      ? 'border-brand-500 bg-brand-50/30 dark:bg-brand-950/30 ring-2 ring-brand-500/20 shadow-md'
                      : hasTimeError
                      ? 'border-rose-400 bg-rose-50/30 dark:bg-rose-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-cardDark hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold flex items-center justify-center">
                        {idx + 1}
                      </span>

                      {/* Audition Button */}
                      <button
                        type="button"
                        onClick={() => playSegment(seg)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                          isAuditioning
                            ? 'bg-brand-600 text-white shadow-sm'
                            : 'bg-slate-100 dark:bg-slate-800 hover:bg-brand-50 hover:text-brand-600 dark:hover:bg-brand-950 dark:hover:text-brand-400 text-slate-600 dark:text-slate-300'
                        }`}
                        title="Audition this sentence in video"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>{isAuditioning ? 'Playing' : 'Listen'}</span>
                      </button>
                    </div>

                    {/* Timing Inputs (in seconds or mm:ss) */}
                    <div className="flex items-center gap-2 text-xs">
                      <div className="flex items-center gap-1 font-mono">
                        <span className="text-slate-400">Start:</span>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          value={formatSecondsInput(seg.startMs)}
                          onChange={(e) =>
                            updateSegmentTimes(seg.id, parseSecondsInput(e.target.value), seg.endMs)
                          }
                          className="w-16 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-xs text-center focus:ring-1 focus:ring-brand-500 focus:outline-none"
                        />
                        <span className="text-slate-400">s</span>
                      </div>

                      <span className="text-slate-300 dark:text-slate-700">→</span>

                      <div className="flex items-center gap-1 font-mono">
                        <span className="text-slate-400">End:</span>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          value={formatSecondsInput(seg.endMs)}
                          onChange={(e) =>
                            updateSegmentTimes(seg.id, seg.startMs, parseSecondsInput(e.target.value))
                          }
                          className="w-16 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-xs text-center focus:ring-1 focus:ring-brand-500 focus:outline-none"
                        />
                        <span className="text-slate-400">s</span>
                      </div>

                      {/* Delete segment button */}
                      <button
                        type="button"
                        onClick={() => deleteSegment(seg.id)}
                        disabled={segments.length <= 1}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                        title="Delete this sentence"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Sentence Textarea */}
                  <textarea
                    value={seg.text}
                    onChange={(e) => updateSegmentText(seg.id, e.target.value)}
                    rows={2}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-cardDark text-slate-900 dark:text-slate-100 text-sm font-sans focus:ring-2 focus:ring-brand-500 focus:outline-none transition-all"
                    placeholder="Enter or edit spoken sentence text..."
                  />

                  {hasTimeError && (
                    <p className="text-[11px] text-rose-500 font-medium mt-1">
                      Start time must be strictly before end time.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
