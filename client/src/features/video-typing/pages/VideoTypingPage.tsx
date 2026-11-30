/**
 * VocaLearn — VideoTypingPage Orchestrator
 * Master page for video-based listening and typing practice:
 * - Curated real video library with original audio and verified transcripts
 * - Custom user video & subtitle (SRT/VTT) upload
 * - Synchronized typing workspace and post-session performance results
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Film,
  Play,
  Settings2,
  ShieldCheck,
  ArrowLeft,
  BookOpen,
  Clock,
  Upload,
  Volume2,
} from 'lucide-react';
import type {
  VideoLesson,
  PracticeMode,
  VideoSyncSettings,
  SentenceSessionResult,
  LessonSessionReport,
  TypingMetrics,
} from '../types';
import { aggregateSessionMetrics, calculateXpReward } from '../utils/typingMetrics';
import { sampleLessons } from '../data/sampleLessons';
import { useTypingEngine } from '../hooks/useTypingEngine';
import { useVideoSync } from '../hooks/useVideoSync';
import { VideoPlayer } from '../components/VideoPlayer';
import { TranscriptDisplay } from '../components/TranscriptDisplay';
import { TypingWorkspace } from '../components/TypingWorkspace';
import { TypingStats } from '../components/TypingStats';
import { PracticeControls } from '../components/PracticeControls';
import { SessionResults } from '../components/SessionResults';
import { VideoUploadForm } from '../components/VideoUploadForm';
import { TranscriptEditor } from '../components/TranscriptEditor';
import { ClipResultFeedback } from '../components/ClipResultFeedback';

function formatClipDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes > 0) {
    return `${minutes}m ${seconds.toString().padStart(2, '0')}s`;
  }
  return `${seconds}s`;
}

export const VideoTypingPage: React.FC = () => {
  const navigate = useNavigate();

  // Navigation / Tab Mode
  const [activeTab, setActiveTab] = useState<'library' | 'upload'>('library');

  // Subtitle / Transcript Editor state for custom uploads
  const [editorLesson, setEditorLesson] = useState<{
    lesson: VideoLesson;
    providerName?: string;
  } | null>(null);

  // Selection & Configuration State
  const [selectedLesson, setSelectedLesson] = useState<VideoLesson | null>(null);
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('strict');
  const [settings, setSettings] = useState<VideoSyncSettings>({
    autoPauseAtSentenceEnd: false, // Disabled by default for smooth continuous video playback
    playbackSpeed: 1.0,
    loopCurrentSentence: false,
  });

  // Listening-Only Practice State: Transcript is strictly hidden by default!
  const [isTranscriptRevealed, setIsTranscriptRevealed] = useState<boolean>(false);
  const [submittedClipResult, setSubmittedClipResult] = useState<{
    targetSentence: string;
    typedSentence: string;
    metrics: TypingMetrics;
  } | null>(null);

  // Session Progress State
  const [currentSegmentIndex, setCurrentSegmentIndex] = useState<number>(0);
  const [completedIndices, setCompletedIndices] = useState<Set<number>>(new Set());
  const [, setSentenceResults] = useState<SentenceSessionResult[]>([]);
  const [sessionReport, setSessionReport] = useState<LessonSessionReport | null>(null);
  const [isAdvancing, setIsAdvancing] = useState<boolean>(false);

  // Input ref for focus management
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Active segment text
  const currentSegment = selectedLesson?.segments[currentSegmentIndex];
  const targetSentence = currentSegment?.text || '';

  // Video Sync Hook (plays genuine original video audio with bounded clip support)
  const video = useVideoSync({
    segments: selectedLesson?.segments || [],
    settings,
    clipStartMs: selectedLesson?.clipStartMs,
    clipEndMs: selectedLesson?.clipEndMs,
  });

  // Advance to next sentence callback
  const advanceToNextSentence = useCallback(
    (resultsAccumulated: SentenceSessionResult[]) => {
      if (!selectedLesson) return;

      const nextIndex = currentSegmentIndex + 1;
      if (nextIndex < selectedLesson.segments.length) {
        setIsAdvancing(true);
        setTimeout(() => {
          setCurrentSegmentIndex(nextIndex);
          setIsAdvancing(false);
          video.seekToSegment(nextIndex);
          video.play();
          if (inputRef.current) {
            inputRef.current.focus();
          }
        }, 600);
      } else {
        // All sentences completed! Finalize session
        const overallMetrics = aggregateSessionMetrics(resultsAccumulated);
        const xpEarned = calculateXpReward(overallMetrics, selectedLesson.difficulty);

        const report: LessonSessionReport = {
          lessonId: selectedLesson.id,
          lessonTitle: selectedLesson.title,
          difficulty: selectedLesson.difficulty,
          practiceMode,
          overallMetrics,
          sentenceResults: resultsAccumulated,
          totalReplays: 0,
          xpEarned,
          completedAt: new Date().toISOString(),
        };

        setSessionReport(report);
      }
    },
    [currentSegmentIndex, selectedLesson, practiceMode, video]
  );

  // Typing Engine Hook
  const typing = useTypingEngine({
    targetSentence,
    mode: practiceMode,
  });

  // Submission handler for listening practice clip
  const handleSubmitClip = useCallback(() => {
    if (typing.typed.trim().length === 0) return;

    setSubmittedClipResult({
      targetSentence,
      typedSentence: typing.typed,
      metrics: typing.metrics,
    });
  }, [typing.typed, typing.metrics, targetSentence]);

  // Proceed to next clip after reviewing feedback
  const handleProceedNext = useCallback(() => {
    if (!currentSegment || !submittedClipResult) return;

    const enrichedResult: SentenceSessionResult = {
      segmentId: currentSegment.id,
      sentenceIndex: currentSegmentIndex,
      targetText: currentSegment.text,
      typedText: submittedClipResult.typedSentence,
      metrics: submittedClipResult.metrics,
      replayCount: 0,
    };

    setCompletedIndices((prev) => new Set(prev).add(currentSegmentIndex));
    setSentenceResults((prev) => {
      const nextResults = [...prev, enrichedResult];
      advanceToNextSentence(nextResults);
      return nextResults;
    });

    setSubmittedClipResult(null);
    setIsTranscriptRevealed(false);
    typing.reset();
  }, [currentSegment, currentSegmentIndex, submittedClipResult, advanceToNextSentence, typing]);

  // Retry active clip
  const handleRetryClip = useCallback(() => {
    setSubmittedClipResult(null);
    typing.reset();
    video.replayCurrentSegment();
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, [typing, video]);

  // Handle manual segment switch from transcript click
  const handleSegmentClick = (index: number) => {
    if (index === currentSegmentIndex) {
      video.replayCurrentSegment();
      typing.reset();
      setSubmittedClipResult(null);
      return;
    }
    setCurrentSegmentIndex(index);
    video.seekToSegment(index);
    video.play();
    setSubmittedClipResult(null);
    setIsTranscriptRevealed(false);
    typing.reset();
  };

  // Replay current sentence (seeks original video audio back to start of sentence)
  const handleReplayCurrent = () => {
    video.replayCurrentSegment();
    typing.reset();
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  // Navigation controls
  const handlePrevious = () => {
    if (currentSegmentIndex > 0) {
      const prevIdx = currentSegmentIndex - 1;
      setCurrentSegmentIndex(prevIdx);
      video.seekToSegment(prevIdx);
      video.play();
      typing.reset();
    }
  };

  const handleNext = () => {
    if (selectedLesson && currentSegmentIndex < selectedLesson.segments.length - 1) {
      const nextIdx = currentSegmentIndex + 1;
      setCurrentSegmentIndex(nextIdx);
      video.seekToSegment(nextIdx);
      video.play();
      typing.reset();
    }
  };

  const handleResetCurrent = () => {
    typing.reset();
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  const handlePauseResume = () => {
    if (typing.sessionStatus === 'active') {
      typing.pause();
      video.pause();
    } else if (typing.sessionStatus === 'paused') {
      typing.resume();
      video.play();
    }
  };

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Replay shortcut: Ctrl+R (prevent browser page reload)
      if (e.ctrlKey && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault();
        handleReplayCurrent();
        return;
      }

      // Next / Previous shortcuts: Ctrl+ArrowRight / Ctrl+ArrowLeft
      if (e.ctrlKey && e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
        return;
      }
      if (e.ctrlKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrevious();
        return;
      }

      // Pause shortcut: Ctrl+P (prevent print modal)
      if (e.ctrlKey && (e.key === 'p' || e.key === 'P')) {
        e.preventDefault();
        handlePauseResume();
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  // Explicit lesson selection
  const handleSelectLesson = (lesson: VideoLesson) => {
    setSelectedLesson(lesson);
    setCurrentSegmentIndex(0);
    setCompletedIndices(new Set());
    setSentenceResults([]);
    setSubmittedClipResult(null);
    setIsTranscriptRevealed(false);
    typing.reset();
    setTimeout(() => {
      if (typeof lesson.clipStartMs === 'number' && lesson.clipStartMs > 0) {
        video.seekToMs(lesson.clipStartMs);
      } else if (lesson.segments[0]) {
        video.seekToSegment(0);
      }
      video.play();
    }, 100);
  };

  // Reset entire lesson practice
  const handleRetryLesson = () => {
    setCurrentSegmentIndex(0);
    setCompletedIndices(new Set());
    setSentenceResults([]);
    setSessionReport(null);
    setSubmittedClipResult(null);
    setIsTranscriptRevealed(false);
    typing.reset();
    if (typeof selectedLesson?.clipStartMs === 'number' && selectedLesson.clipStartMs > 0) {
      video.seekToMs(selectedLesson.clipStartMs);
    } else {
      video.seekToSegment(0);
    }
    video.play();
  };

  // Return to lesson selection
  const handleBackToPicker = () => {
    setSelectedLesson(null);
    setSessionReport(null);
    setCurrentSegmentIndex(0);
    setCompletedIndices(new Set());
    setSentenceResults([]);
    setSubmittedClipResult(null);
    setIsTranscriptRevealed(false);
    typing.reset();
  };

  // 1. Session Results View
  if (sessionReport) {
    return (
      <div className="py-4">
        <SessionResults
          report={sessionReport}
          onRetry={handleRetryLesson}
          onBackToDashboard={() => navigate('/dashboard')}
        />
      </div>
    );
  }

  // 2. Transcript Review & Fine-Tuning View (for uploaded videos)
  if (editorLesson) {
    return (
      <div className="py-2">
        <TranscriptEditor
          initialLesson={editorLesson.lesson}
          providerName={editorLesson.providerName}
          onConfirmPractice={(finalLesson) => {
            handleSelectLesson(finalLesson);
            setEditorLesson(null);
          }}
          onBack={() => setEditorLesson(null)}
        />
      </div>
    );
  }

  // 3. Lesson Selection View (Tabs: Default Library vs Upload Custom Video)
  if (!selectedLesson) {
    return (
      <div className="space-y-8 animate-fadeIn">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 text-xs font-semibold uppercase tracking-wider mb-2">
              <Film className="w-3.5 h-3.5" />
              <span>Real Video Listening & Typing Practice</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
              Video-Based English Practice
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Watch real English videos, listen to authentic spoken audio, and practice typing what you hear.
            </p>
          </div>

          {/* Quick Practice Mode Toggle */}
          <div className="flex items-center gap-3 bg-white dark:bg-surface-cardDark p-2 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm self-start">
            <span className="text-xs font-medium text-slate-500 pl-2">Mode:</span>
            <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setPracticeMode('strict')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  practiceMode === 'strict'
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Strict Mode
              </button>
              <button
                type="button"
                onClick={() => setPracticeMode('relaxed')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  practiceMode === 'relaxed'
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Relaxed Mode
              </button>
            </div>
          </div>
        </div>

        {/* Top Selection Navigation Tabs */}
        <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('library')}
            className={`flex items-center gap-2 pb-3 px-1 text-sm font-semibold border-b-2 transition-all ${
              activeTab === 'library'
                ? 'border-brand-600 text-brand-600 dark:text-brand-400'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Default Video Library</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('upload')}
            className={`flex items-center gap-2 pb-3 px-1 text-sm font-semibold border-b-2 transition-all ${
              activeTab === 'upload'
                ? 'border-brand-600 text-brand-600 dark:text-brand-400'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Upload className="w-4 h-4" />
            <span>Upload Your Video</span>
          </button>
        </div>

        {/* Tab Content: Upload Your Video */}
        {activeTab === 'upload' ? (
          <VideoUploadForm
            onReviewTranscript={(lesson, providerName) => {
              setEditorLesson({ lesson, providerName });
            }}
            onStartCustomPractice={(customLesson) => {
              handleSelectLesson(customLesson);
            }}
            onCancel={() => setActiveTab('library')}
          />
        ) : (
          /* Tab Content: Default Video Library */
          <div className="space-y-6">
            {/* Preferences Bar */}
            <div className="bg-white dark:bg-surface-cardDark p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-brand-50 dark:bg-brand-950/40 text-brand-600 dark:text-brand-400">
                  <Settings2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Video Audio & Playback Sync
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {practiceMode === 'strict'
                      ? 'Strict Mode: Correct every mistake before advancing to the next spoken sentence.'
                      : 'Relaxed Mode: Finish sentences with mistakes allowed (penalized in Net WPM).'}
                  </p>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer self-start sm:self-auto">
                <input
                  type="checkbox"
                  checked={settings.autoPauseAtSentenceEnd}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      autoPauseAtSentenceEnd: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 rounded text-brand-600 focus:ring-brand-500 border-slate-300"
                />
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Auto-pause at sentence boundary
                </span>
              </label>
            </div>

            {/* Curated Lessons Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {sampleLessons.map((lesson) => {
                const difficultyColors = {
                  beginner:
                    'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800',
                  intermediate:
                    'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-300 dark:border-amber-800',
                  advanced:
                    'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-300 dark:border-rose-800',
                  expert:
                    'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 border-purple-300 dark:border-purple-800',
                }[lesson.difficulty];

                const estMins =
                  lesson.estimatedMinutes ||
                  Math.max(1, Math.ceil(lesson.durationMs / 60000));

                return (
                  <div
                    key={lesson.id}
                    className="bg-white dark:bg-surface-cardDark rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-brand-300 dark:hover:border-brand-700/60 transition-all flex flex-col justify-between group"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${difficultyColors}`}
                        >
                          {lesson.difficulty}
                        </span>
                        <div className="flex items-center gap-1.5 text-xs font-mono text-slate-400">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{formatClipDuration(lesson.durationMs)}</span>
                          <span className="text-slate-300 dark:text-slate-700">•</span>
                          <span>~{estMins}m practice</span>
                        </div>
                      </div>

                      <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">
                        {lesson.title}
                      </h3>

                      <p className="text-sm text-slate-500 dark:text-slate-400 line-clamp-3">
                        {lesson.description}
                      </p>

                      <div className="pt-2 text-[11px] text-slate-400 flex items-center gap-1.5">
                        <Volume2 className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Genuine spoken English audio • Dialogue clip</span>
                      </div>
                    </div>

                    <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-500">
                        {lesson.segments.length} Sentences
                      </span>

                      <button
                        type="button"
                        onClick={() => handleSelectLesson(lesson)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-brand-600 hover:bg-brand-700 text-white shadow-sm group-hover:scale-105 active:scale-95 transition-all"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Start Practice</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // 3. Active Practice Workspace View
  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Navigation & Status Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-surface-cardDark p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleBackToPicker}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
            title="Return to lesson list"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-brand-100 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300">
                {selectedLesson.difficulty}
              </span>
              <span className="text-xs font-medium text-slate-400">
                Sentence {currentSegmentIndex + 1} of {selectedLesson.segments.length}
              </span>
            </div>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
              {selectedLesson.title}
            </h1>
          </div>
        </div>

        {/* Mode & Auto-Pause Quick Indicator */}
        <div className="flex items-center gap-3 text-xs self-start sm:self-auto">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            <ShieldCheck className="w-3.5 h-3.5 text-brand-500" />
            <span className="capitalize">{practiceMode} Mode</span>
          </span>

          <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.autoPauseAtSentenceEnd}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  autoPauseAtSentenceEnd: e.target.checked,
                }))
              }
              className="w-3.5 h-3.5 rounded text-brand-600"
            />
            <span className="hidden sm:inline">Auto-Pause</span>
          </label>
        </div>
      </div>

      {/* Main Two-Column Practice Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Video with Original Audio & Synchronized Subtitles (col-span-5) */}
        <div className="lg:col-span-5 space-y-4">
          <VideoPlayer
            videoUrl={selectedLesson.videoUrl}
            videoRef={video.videoRef}
            syncState={video.syncState}
            onPlay={video.play}
            onPause={video.pause}
            onPlaying={video.handlePlaying}
            onWaiting={video.handleWaiting}
            onEnded={video.handleEnded}
            onTogglePlayPause={video.togglePlayPause}
            onTimeUpdate={video.handleTimeUpdate}
            onLoadedMetadata={video.handleLoadedMetadata}
            onSetPlaybackSpeed={(speed) => {
              video.setPlaybackSpeed(speed);
              setSettings((prev) => ({
                ...prev,
                playbackSpeed: speed as 0.75 | 1.0 | 1.25 | 1.5,
              }));
            }}
            currentSentenceText={targetSentence}
            isTranscriptRevealed={isTranscriptRevealed}
            clipStartMs={selectedLesson.clipStartMs}
            clipEndMs={selectedLesson.clipEndMs}
          />

          <TranscriptDisplay
            segments={selectedLesson.segments}
            activeSegmentIndex={currentSegmentIndex}
            completedSegmentIndices={completedIndices}
            onSegmentClick={handleSegmentClick}
            isRevealed={isTranscriptRevealed}
            onToggleReveal={() => setIsTranscriptRevealed((prev) => !prev)}
          />
        </div>

        {/* Right Column: Real-time Stats, Typing Workspace, & Practice Controls (col-span-7) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Live Metrics Grid */}
          <TypingStats
            metrics={typing.metrics}
            sessionStatus={typing.sessionStatus}
            completedSentences={completedIndices.size}
            totalSentences={selectedLesson.segments.length}
          />

          {/* Conditional: Post-Submission Word-Level Feedback vs Active Listening Workspace */}
          {submittedClipResult ? (
            <ClipResultFeedback
              targetSentence={submittedClipResult.targetSentence}
              typedSentence={submittedClipResult.typedSentence}
              mode={practiceMode}
              metrics={submittedClipResult.metrics}
              onProceedNext={handleProceedNext}
              onRetryClip={handleRetryClip}
              onReplayAudio={handleReplayCurrent}
              isLastClip={currentSegmentIndex === selectedLesson.segments.length - 1}
            />
          ) : (
            <TypingWorkspace
              targetSentence={targetSentence}
              typed={typing.typed}
              isActive={!isAdvancing}
              onInput={typing.handleInput}
              onSubmit={handleSubmitClip}
              onReplay={handleReplayCurrent}
              inputRef={inputRef}
              isTranscriptRevealed={isTranscriptRevealed}
              onToggleRevealTranscript={() => setIsTranscriptRevealed((prev) => !prev)}
              mode={practiceMode}
            />
          )}

          {/* Interactive Navigation & Session Controls */}
          <PracticeControls
            onReplay={handleReplayCurrent}
            onPrevious={handlePrevious}
            onNext={handleNext}
            onPauseResume={handlePauseResume}
            onReset={handleResetCurrent}
            isPaused={typing.sessionStatus === 'paused'}
            canGoPrevious={currentSegmentIndex > 0}
            canGoNext={currentSegmentIndex < selectedLesson.segments.length - 1}
            sessionStatus={typing.sessionStatus}
          />
        </div>
      </div>
    </div>
  );
};
