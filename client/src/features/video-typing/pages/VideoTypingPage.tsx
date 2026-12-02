/**
 * VocaLearn — VideoTypingPage Orchestrator
 * Master page for video-based listening and typing practice:
 * - Curated real video library with original audio and verified transcripts
 * - Custom user video & subtitle (SRT/VTT) upload
 * - Synchronized typing workspace and post-session performance results
 */

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Film,
  Settings2,
  ArrowLeft,
  BookOpen,
  Upload,
  Sparkles,
  Tv,
  Clapperboard,
  Filter,
  ExternalLink,
  ShieldCheck,
  FolderOpen,
  Calendar,
  Clock,
} from 'lucide-react';
import { transcribeService } from '../services/transcribeService';
import { hasPendingUpload } from '../services/pendingUploadService';
import {
  recordPracticeSession,
  getPreviousSessionForComparison,
} from '../../../services/sessionHistoryService';
import { useAuth } from '../../../context/AuthContext';
import type {
  VideoLesson,
  PracticeMode,
  ListeningPracticeMode,
  PlaybackRange,
  VideoSyncSettings,
  SentenceSessionResult,
  LessonSessionReport,
  TypingMetrics,
  LessonDifficulty,
  AudioLanguage,
  AnimeThemeTag,
  VideoLessonCategory,
} from '../types';
import { calculateXpReward } from '../utils/typingMetrics';
import {
  buildSmartSentenceReport,
  submitSmartSentenceStep,
} from '../utils/smartSentenceSession';
import { evaluateSpeechCueState } from '../utils/speechCue';
import {
  RECENT_MOVIES_DISCOVERY,
  type MediaDiscoveryItem,
} from '../data/recentMoviesLessons';
import { POPULAR_TV_SHOWS_DISCOVERY } from '../data/tvShowsLessons';
import {
  ANIME_THEME_LABELS,
  POPULAR_ANIME_SERIES,
} from '../data/animeLessons';
import {
  getLessonsByCategory,
  filterLessons,
  type LibraryTabCategory,
  type DurationFilter,
} from '../data/lessonRegistry';
import { useTypingEngine } from '../hooks/useTypingEngine';
import { useVideoSync } from '../hooks/useVideoSync';
import { VideoPlayer } from '../components/VideoPlayer';
import { YouTubePlayer } from '../components/YouTubePlayer';
import { extractYouTubeVideoId } from '../utils/youtube';
import { TranscriptDisplay } from '../components/TranscriptDisplay';
import { TypingWorkspace } from '../components/TypingWorkspace';
import { TypingStats } from '../components/TypingStats';
import { PracticeControls } from '../components/PracticeControls';
import { SessionResults } from '../components/SessionResults';
import { VideoUploadForm } from '../components/VideoUploadForm';
import { TranscriptEditor } from '../components/TranscriptEditor';
import { ClipResultFeedback } from '../components/ClipResultFeedback';
import { VideoLessonCard } from '../components/VideoLessonCard';
import { DeleteLessonDialog } from '../components/DeleteLessonDialog';
import { PracticeModeSelector } from '../components/PracticeModeSelector';
import { ContinuousRangePanel } from '../components/ContinuousRangePanel';
import {
  loadCompletedLessonIds,
  loadPersistedUploadedLessons,
  performDeleteUploadedLesson,
  saveCompletedLessonIds,
  savePersistedUploadedLessons,
} from '../utils/lessonLibrary';

export const VideoTypingPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    user,
    isAuthenticated,
    learningData,
    syncCompletedSession,
    syncUploadedLesson,
    removeUploadedLesson,
  } = useAuth();

  // Category & Library Navigation State
  const [activeCategory, setActiveCategory] = useState<LibraryTabCategory>(() =>
    searchParams.get('tab') === 'upload' || hasPendingUpload() ? 'uploads' : 'all'
  );
  const [uploadDefaultCategory, setUploadDefaultCategory] =
    useState<VideoLessonCategory>('recent-movies');
  const [uploadDefaultTitle, setUploadDefaultTitle] = useState<string>('');
  const [uploadDefaultYear, setUploadDefaultYear] = useState<number | undefined>(undefined);

  // Filter State
  const [difficultyFilter, setDifficultyFilter] = useState<LessonDifficulty | 'all'>('all');
  const [durationFilter, setDurationFilter] = useState<DurationFilter>('all');
  const [audioLanguageFilter, setAudioLanguageFilter] = useState<AudioLanguage | 'all'>('all');
  const [animeTitleFilter, setAnimeTitleFilter] = useState<string>('');
  const [animeThemeFilter, setAnimeThemeFilter] = useState<AnimeThemeTag | 'all'>('all');

  // Strict Guest vs Authenticated User Library & Progress Isolation
  const [localUploadedLessons, setUploadedLessons] = useState<VideoLesson[]>(
    loadPersistedUploadedLessons
  );
  const [localCompletedLessonIds, setCompletedLessonIds] = useState<Set<string>>(
    loadCompletedLessonIds
  );
  const [accountSessionBlobsByUid, setAccountSessionBlobsByUid] = useState<
    Record<string, VideoLesson[]>
  >({});

  const uploadedLessons = useMemo(() => {
    if (isAuthenticated && user) {
      const accountSaved = (learningData?.uploadedLessons ?? []).map((item) => ({
        ...item,
        isUserUpload: true,
      }));
      const sessionBlobs = accountSessionBlobsByUid[user.id] ?? [];
      const seenIds = new Set(accountSaved.map((l) => l.id));
      return [...sessionBlobs.filter((l) => !seenIds.has(l.id)), ...accountSaved];
    }
    return localUploadedLessons;
  }, [isAuthenticated, user, learningData, accountSessionBlobsByUid, localUploadedLessons]);

  const completedLessonIds = useMemo(() => {
    if (isAuthenticated && user) {
      return new Set(learningData?.completedLessonIds ?? []);
    }
    return localCompletedLessonIds;
  }, [localCompletedLessonIds, isAuthenticated, user, learningData]);

  // Subtitle / Transcript Editor state for custom uploads
  const [editorLesson, setEditorLesson] = useState<{
    lesson: VideoLesson;
    providerName?: string;
  } | null>(null);

  // Uploaded Video Deletion Dialog State
  const [lessonPendingDelete, setLessonPendingDelete] = useState<VideoLesson | null>(null);
  const [isDeletingLesson, setIsDeletingLesson] = useState<boolean>(false);
  const [deleteLessonError, setDeleteLessonError] = useState<string | null>(null);

  // Selection & Configuration State
  const [selectedLesson, setSelectedLesson] = useState<VideoLesson | null>(null);
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('strict');
  const [listeningMode, setListeningMode] = useState<ListeningPracticeMode>('smart-sentence');
  const [settings, setSettings] = useState<VideoSyncSettings>({
    autoPauseAtSentenceEnd: false, // Disabled by default for smooth continuous video playback
    playbackSpeed: 1.0,
    loopCurrentSentence: false,
  });

  // Listening-Only Practice State: Transcript is strictly hidden by default!
  const [isTranscriptRevealed, setIsTranscriptRevealed] = useState<boolean>(false);

  // Separate Continuous Listening State (kept isolated from Smart Sentence progress)
  const [continuousRangeIndices, setContinuousRangeIndices] = useState<{
    startIndex: number;
    endIndex: number;
  }>({ startIndex: 0, endIndex: 0 });
  const [continuousSubmittedResult, setContinuousSubmittedResult] = useState<{
    targetSentence: string;
    typedSentence: string;
    metrics: TypingMetrics;
  } | null>(null);
  const [continuousCompletedCount, setContinuousCompletedCount] = useState<number>(0);
  const [continuousIsTranscriptRevealed, setContinuousIsTranscriptRevealed] =
    useState<boolean>(false);

  // Session Progress State
  const [currentSegmentIndex, setCurrentSegmentIndex] = useState<number>(0);
  const [completedIndices, setCompletedIndices] = useState<Set<number>>(new Set());
  const [, setSentenceResults] = useState<SentenceSessionResult[]>([]);
  const sentenceResultsRef = useRef<SentenceSessionResult[]>([]);
  const [sessionReport, setSessionReport] = useState<LessonSessionReport | null>(null);

  // Synchronous duplicate-submission / replay-tracking refs (isolated per mode)
  const smartSubmitLockRef = useRef<boolean>(false);
  const continuousSubmitLockRef = useRef<boolean>(false);
  const lastAdvanceTimestampRef = useRef<number>(-Infinity);
  const currentReplayCountRef = useRef<number>(0);

  // Input & stage refs for focus management and mobile video jump
  const inputRef = useRef<HTMLInputElement | null>(null);
  const videoStageRef = useRef<HTMLDivElement | null>(null);
  const boundaryAnalyzedIdsRef = useRef<Set<string>>(new Set());

  // Automatically align/split segments with acoustic speech pauses for uploaded lessons
  useEffect(() => {
    if (!selectedLesson) return;
    if (!selectedLesson.videoUrl.startsWith('/api/transcribe/video/')) return;
    const hasManualOverride = selectedLesson.segments.some(
      (seg) => seg.boundaryDetectionMethod === 'manual-override'
    );
    if (selectedLesson.boundaryAligned && !selectedLesson.segments.some((s) => typeof s.playbackEndMs !== 'number')) {
      return;
    }
    if (hasManualOverride) return;
    if (boundaryAnalyzedIdsRef.current.has(selectedLesson.id)) return;

    boundaryAnalyzedIdsRef.current.add(selectedLesson.id);
    const lessonId = selectedLesson.id;
    let isCancelled = false;

    transcribeService
      .analyzeBoundaries(selectedLesson.videoUrl, selectedLesson.segments)
      .then(({ segments: alignedSegments, boundaries }) => {
        if (isCancelled || (alignedSegments.length === 0 && boundaries.length === 0)) return;
        const byId = new Map(boundaries.map((b) => [b.id, b]));
        const resolveNextSegments = (prevSegments: VideoLesson['segments']) => {
          if (alignedSegments.length > 0) {
            return alignedSegments;
          }
          return prevSegments.map((seg) => {
            const match = byId.get(seg.id);
            if (!match) return seg;
            return {
              ...seg,
              playbackEndMs: match.playbackEndMs,
              boundaryDetectionMethod: match.detectionMethod,
            };
          });
        };

        setSelectedLesson((prev) => {
          if (!prev || prev.id !== lessonId) return prev;
          const nextSegments = resolveNextSegments(prev.segments);
          setCurrentSegmentIndex((idx) => Math.min(idx, Math.max(0, nextSegments.length - 1)));
          setContinuousRangeIndices({
            startIndex: 0,
            endIndex: Math.max(0, nextSegments.length - 1),
          });
          return { ...prev, segments: nextSegments, boundaryAligned: true };
        });
        setUploadedLessons((prev) => {
          const next = prev.map((lesson) =>
            lesson.id === lessonId
              ? { ...lesson, segments: resolveNextSegments(lesson.segments), boundaryAligned: true }
              : lesson
          );
          savePersistedUploadedLessons(next);
          return next;
        });
      });

    return () => {
      isCancelled = true;
    };
  }, [selectedLesson]);

  // Active segment text (Smart Sentence)
  const currentSegment = selectedLesson?.segments[currentSegmentIndex];
  const targetSentence = currentSegment?.text || '';

  // Active PlaybackRange for Continuous Listening Mode (reusable for future Custom Practice Mode)
  const activeContinuousRange = useMemo<PlaybackRange>(() => {
    const segs = selectedLesson?.segments || [];
    if (segs.length === 0) {
      return {
        id: 'continuous-empty',
        startMs: selectedLesson?.clipStartMs ?? 0,
        endMs: selectedLesson?.clipEndMs ?? 0,
        transcriptText: selectedLesson?.rawTranscript || '',
        segments: [],
      };
    }

    const safeStart = Math.max(0, Math.min(continuousRangeIndices.startIndex, segs.length - 1));
    const safeEnd = Math.max(safeStart, Math.min(continuousRangeIndices.endIndex, segs.length - 1));
    const slice = segs.slice(safeStart, safeEnd + 1);
    const first = slice[0];
    const last = slice[slice.length - 1];
    const startMs = first.startMs;
    const endMs = last.playbackEndMs ?? last.endMs;
    const isFullRange = safeStart === 0 && safeEnd === segs.length - 1;
    const sliceText = slice
      .map((s) => s.text.trim())
      .filter(Boolean)
      .join(' ');
    const transcriptText =
      isFullRange && selectedLesson?.rawTranscript && selectedLesson.rawTranscript.trim().length > 0
        ? selectedLesson.rawTranscript.trim()
        : sliceText;

    return {
      id: `continuous-${safeStart}-${safeEnd}`,
      label: `Clips #${safeStart + 1}–#${safeEnd + 1}`,
      startMs,
      endMs,
      playbackEndMs: endMs,
      transcriptText,
      segments: slice,
    };
  }, [selectedLesson, continuousRangeIndices]);

  // Unlock Smart Sentence submit guard once the newly active segment commits
  useEffect(() => {
    smartSubmitLockRef.current = false;
  }, [currentSegmentIndex, selectedLesson?.id]);

  // Sync active timeline highlight when user seeks or plays across segments
  const handleSyncedSegmentChange = useCallback(
    (index: number) => {
      setCurrentSegmentIndex((prev) => {
        if (prev === index) return prev;
        if (listeningMode === 'smart-sentence') {
          smartSubmitLockRef.current = false;
          currentReplayCountRef.current = 0;
        }
        return index;
      });
    },
    [listeningMode]
  );

  // Video Sync Hook (plays genuine original video audio with bounded clip support)
  const video = useVideoSync({
    segments: selectedLesson?.segments || [],
    settings,
    clipStartMs: selectedLesson?.clipStartMs,
    clipEndMs: selectedLesson?.clipEndMs,
    onSegmentChange: handleSyncedSegmentChange,
  });

  // Typing Engine Hook (Smart Sentence Mode)
  const typing = useTypingEngine({
    targetSentence,
    mode: practiceMode,
  });

  // Separate Continuous Listening Typing Engine (isolated from Smart Sentence metrics)
  const continuousTyping = useTypingEngine({
    targetSentence: activeContinuousRange.transcriptText,
    mode: practiceMode,
  });

  // Switch between Smart Sentence and Continuous Listening without losing session progress
  const handleListeningModeChange = useCallback(
    (nextMode: ListeningPracticeMode) => {
      if (nextMode === listeningMode) return;
      smartSubmitLockRef.current = false;
      continuousSubmitLockRef.current = false;
      video.pause();
      video.clearPlaybackBoundaries();
      setListeningMode(nextMode);
    },
    [listeningMode, video]
  );

  // Continuous Smart Sentence submission: evaluate silently, save/upsert result,
  // auto-advance immediately to next clip, and show SessionResults only after final clip
  const handleSubmitClip = useCallback(() => {
    if (!selectedLesson || !currentSegment) return;
    if (smartSubmitLockRef.current || sessionReport !== null) return;

    // Absorb accidental double-Enter immediately after advancing to a fresh empty sentence
    if (
      typing.typed.trim().length === 0 &&
      performance.now() - lastAdvanceTimestampRef.current < 350
    ) {
      return;
    }

    smartSubmitLockRef.current = true;

    const transition = submitSmartSentenceStep({
      segments: selectedLesson.segments,
      currentSegmentIndex,
      existingResults: sentenceResultsRef.current,
      typedText: typing.typed,
      elapsedSeconds: typing.metrics.elapsedSeconds,
      rawErrors: typing.metrics.rawErrors,
      totalKeystrokes: typing.metrics.totalKeystrokes,
      mode: practiceMode,
      replayCount: currentReplayCountRef.current,
      metricsOverride: typing.metrics,
    });

    if (!transition) {
      smartSubmitLockRef.current = false;
      return;
    }

    sentenceResultsRef.current = transition.results;
    setSentenceResults(transition.results);
    setCompletedIndices((prev) => new Set(prev).add(currentSegmentIndex));
    setIsTranscriptRevealed(false);
    currentReplayCountRef.current = 0;

    if (transition.action === 'advance') {
      lastAdvanceTimestampRef.current = performance.now();
      setCurrentSegmentIndex(transition.nextSegmentIndex);
      typing.reset();
      video.playSegment(transition.nextSegmentIndex);
      requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    } else {
      // Final sentence completed: compile report and transition to full results screen
      typing.reset();
      video.pause();
      video.clearPlaybackBoundaries();

      const report = buildSmartSentenceReport({
        lesson: selectedLesson,
        practiceMode,
        results: transition.results,
      });

      setSessionReport(report);

      if (isAuthenticated && user) {
        const sessionId = `${report.lessonId}-${report.completedAt}-${Math.random().toString(36).slice(2, 7)}`;
        void syncCompletedSession(
          {
            clientSessionId: sessionId,
            lessonId: report.lessonId,
            lessonTitle: report.lessonTitle,
            difficulty: report.difficulty,
            practiceMode: report.practiceMode,
            listeningMode: 'smart-sentence',
            wpm: report.overallMetrics.wpm,
            netWpm: report.overallMetrics.netWpm,
            accuracy: report.overallMetrics.accuracy,
            elapsedSeconds: report.overallMetrics.elapsedSeconds,
            sentenceCount: report.sentenceResults.length,
            xpEarned: report.xpEarned,
            completedAt: report.completedAt,
          },
          true
        );
      } else {
        recordPracticeSession(report, 'smart-sentence');
        setCompletedLessonIds((prev) => {
          const next = new Set(prev);
          next.add(selectedLesson.id);
          saveCompletedLessonIds(next);
          return next;
        });
      }
    }
  }, [
    selectedLesson,
    currentSegment,
    currentSegmentIndex,
    sessionReport,
    typing,
    practiceMode,
    video,
    isAuthenticated,
    user,
    syncCompletedSession,
  ]);

  // Submission handler for Continuous Listening full range (preserved independently)
  const handleSubmitContinuousRange = useCallback(() => {
    if (continuousSubmitLockRef.current || continuousSubmittedResult !== null) return;
    if (continuousTyping.typed.trim().length === 0) return;

    continuousSubmitLockRef.current = true;
    setContinuousSubmittedResult({
      targetSentence: activeContinuousRange.transcriptText,
      typedSentence: continuousTyping.typed,
      metrics: continuousTyping.metrics,
    });
    setContinuousCompletedCount((c) => c + 1);

    if (selectedLesson) {
      const xpEarned = calculateXpReward(continuousTyping.metrics, selectedLesson.difficulty);
      const report: LessonSessionReport = {
        lessonId: selectedLesson.id,
        lessonTitle: `${selectedLesson.title} (Continuous)`,
        difficulty: selectedLesson.difficulty,
        practiceMode,
        overallMetrics: continuousTyping.metrics,
        sentenceResults: [
          {
            segmentId: activeContinuousRange.id,
            sentenceIndex: continuousRangeIndices.startIndex,
            targetText: activeContinuousRange.transcriptText,
            typedText: continuousTyping.typed,
            metrics: continuousTyping.metrics,
            replayCount: 0,
          },
        ],
        totalReplays: 0,
        xpEarned,
        completedAt: new Date().toISOString(),
      };
      if (isAuthenticated && user) {
        const sessionId = `${report.lessonId}-${report.completedAt}-${Math.random().toString(36).slice(2, 7)}`;
        void syncCompletedSession(
          {
            clientSessionId: sessionId,
            lessonId: report.lessonId,
            lessonTitle: report.lessonTitle,
            difficulty: report.difficulty,
            practiceMode: report.practiceMode,
            listeningMode: 'continuous',
            wpm: report.overallMetrics.wpm,
            netWpm: report.overallMetrics.netWpm,
            accuracy: report.overallMetrics.accuracy,
            elapsedSeconds: report.overallMetrics.elapsedSeconds,
            sentenceCount: report.sentenceResults.length,
            xpEarned: report.xpEarned,
            completedAt: report.completedAt,
          },
          false
        );
      } else {
        recordPracticeSession(report, 'continuous');
      }
    }
  }, [
    continuousSubmittedResult,
    continuousTyping.typed,
    continuousTyping.metrics,
    activeContinuousRange.id,
    activeContinuousRange.transcriptText,
    continuousRangeIndices.startIndex,
    practiceMode,
    selectedLesson,
    isAuthenticated,
    user,
    syncCompletedSession,
  ]);

  const handlePlayContinuousRange = useCallback(() => {
    video.playRange(
      activeContinuousRange.startMs,
      activeContinuousRange.playbackEndMs ?? activeContinuousRange.endMs
    );
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, [video, activeContinuousRange]);

  const handleRetryContinuousRange = useCallback(() => {
    continuousSubmitLockRef.current = false;
    setContinuousSubmittedResult(null);
    continuousTyping.reset();
    handlePlayContinuousRange();
  }, [continuousTyping, handlePlayContinuousRange]);

  const handleCompleteContinuousReview = useCallback(() => {
    continuousSubmitLockRef.current = false;
    setContinuousSubmittedResult(null);
    setContinuousIsTranscriptRevealed(false);
    continuousTyping.reset();
  }, [continuousTyping]);

  // Handle manual segment switch from Audio Clip Timeline click (row or timestamp)
  const handleSegmentClick = (index: number) => {
    if (listeningMode === 'continuous') {
      const clickedSeg = selectedLesson?.segments[index];
      if (!clickedSeg) return;
      const rangeEndMs =
        activeContinuousRange.playbackEndMs ?? activeContinuousRange.endMs;
      const playEndMs =
        clickedSeg.startMs < rangeEndMs
          ? rangeEndMs
          : clickedSeg.playbackEndMs ?? clickedSeg.endMs;
      setCurrentSegmentIndex(index);
      video.playRange(clickedSeg.startMs, playEndMs);
      return;
    }

    if (index === currentSegmentIndex) {
      currentReplayCountRef.current += 1;
      video.playSegment(index);
      return;
    }
    smartSubmitLockRef.current = false;
    currentReplayCountRef.current = 0;
    setCurrentSegmentIndex(index);
    setIsTranscriptRevealed(false);
    typing.reset();
    video.playSegment(index);
  };

  // Replay current sentence or active continuous range without erasing typed progress
  const handleReplayCurrent = () => {
    if (listeningMode === 'continuous') {
      handlePlayContinuousRange();
      return;
    }
    currentReplayCountRef.current += 1;
    video.playSegment(currentSegmentIndex);
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  // Navigation controls (preserving prior saved sentence results without duplication)
  const handlePrevious = () => {
    if (listeningMode === 'continuous') return;
    if (currentSegmentIndex > 0) {
      const prevIdx = currentSegmentIndex - 1;
      smartSubmitLockRef.current = false;
      currentReplayCountRef.current = 0;
      setCurrentSegmentIndex(prevIdx);
      setIsTranscriptRevealed(false);
      video.playSegment(prevIdx);
      typing.reset();
    }
  };

  const handleNext = () => {
    if (listeningMode === 'continuous') return;
    if (selectedLesson && currentSegmentIndex < selectedLesson.segments.length - 1) {
      const nextIdx = currentSegmentIndex + 1;
      smartSubmitLockRef.current = false;
      currentReplayCountRef.current = 0;
      setCurrentSegmentIndex(nextIdx);
      setIsTranscriptRevealed(false);
      video.playSegment(nextIdx);
      typing.reset();
    }
  };

  const handleResetCurrent = () => {
    if (listeningMode === 'continuous') {
      continuousSubmitLockRef.current = false;
      setContinuousSubmittedResult(null);
      continuousTyping.reset();
    } else {
      smartSubmitLockRef.current = false;
      currentReplayCountRef.current = 0;
      typing.reset();
    }
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  const handlePauseResume = () => {
    const activeEngine = listeningMode === 'continuous' ? continuousTyping : typing;
    if (activeEngine.sessionStatus === 'active') {
      activeEngine.pause();
      video.pause();
    } else if (activeEngine.sessionStatus === 'paused') {
      activeEngine.resume();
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

  // Explicit lesson selection (defaults to Smart Sentence Mode)
  const handleSelectLesson = (lesson: VideoLesson) => {
    smartSubmitLockRef.current = false;
    continuousSubmitLockRef.current = false;
    lastAdvanceTimestampRef.current = -Infinity;
    currentReplayCountRef.current = 0;
    sentenceResultsRef.current = [];
    setSelectedLesson(lesson);
    setListeningMode('smart-sentence');
    setCurrentSegmentIndex(0);
    setCompletedIndices(new Set());
    setSentenceResults([]);
    setIsTranscriptRevealed(false);
    setContinuousRangeIndices({
      startIndex: 0,
      endIndex: Math.max(0, lesson.segments.length - 1),
    });
    setContinuousSubmittedResult(null);
    setContinuousCompletedCount(0);
    setContinuousIsTranscriptRevealed(false);
    typing.reset();
    continuousTyping.reset();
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
    smartSubmitLockRef.current = false;
    continuousSubmitLockRef.current = false;
    lastAdvanceTimestampRef.current = -Infinity;
    currentReplayCountRef.current = 0;
    sentenceResultsRef.current = [];
    setCurrentSegmentIndex(0);
    setCompletedIndices(new Set());
    setSentenceResults([]);
    setSessionReport(null);
    setIsTranscriptRevealed(false);
    setContinuousSubmittedResult(null);
    setContinuousCompletedCount(0);
    setContinuousIsTranscriptRevealed(false);
    typing.reset();
    continuousTyping.reset();
    if (typeof selectedLesson?.clipStartMs === 'number' && selectedLesson.clipStartMs > 0) {
      video.seekToMs(selectedLesson.clipStartMs);
    } else {
      video.seekToSegment(0);
    }
    video.play();
  };

  // Return to lesson selection
  const handleBackToPicker = () => {
    smartSubmitLockRef.current = false;
    continuousSubmitLockRef.current = false;
    lastAdvanceTimestampRef.current = -Infinity;
    currentReplayCountRef.current = 0;
    sentenceResultsRef.current = [];
    setSelectedLesson(null);
    setSessionReport(null);
    setCurrentSegmentIndex(0);
    setCompletedIndices(new Set());
    setSentenceResults([]);
    setIsTranscriptRevealed(false);
    setContinuousSubmittedResult(null);
    setContinuousCompletedCount(0);
    setContinuousIsTranscriptRevealed(false);
    typing.reset();
    continuousTyping.reset();
  };

  const registerUploadedLesson = useCallback(
    (lesson: VideoLesson) => {
      const normalized: VideoLesson = {
        ...lesson,
        isUserUpload: true,
      };
      if (isAuthenticated && user) {
        if (normalized.videoUrl && !normalized.videoUrl.startsWith('blob:')) {
          void syncUploadedLesson(normalized);
        } else {
          setAccountSessionBlobsByUid((prev) => {
            const current = prev[user.id] ?? [];
            return {
              ...prev,
              [user.id]: [normalized, ...current.filter((l) => l.id !== normalized.id)],
            };
          });
        }
      } else {
        setUploadedLessons((prev) => {
          const deduped = [normalized, ...prev.filter((l) => l.id !== normalized.id)];
          savePersistedUploadedLessons(deduped);
          return deduped;
        });
      }
      return normalized;
    },
    [isAuthenticated, user, syncUploadedLesson]
  );

  const handleRequestDeleteLesson = useCallback((lesson: VideoLesson) => {
    setDeleteLessonError(null);
    setLessonPendingDelete(lesson);
  }, []);

  const handleCancelDeleteLesson = useCallback(() => {
    if (isDeletingLesson) return;
    setLessonPendingDelete(null);
    setDeleteLessonError(null);
  }, [isDeletingLesson]);

  const handleConfirmDeleteLesson = useCallback(async () => {
    if (!lessonPendingDelete || isDeletingLesson) return;
    const target = lessonPendingDelete;

    setIsDeletingLesson(true);
    setDeleteLessonError(null);

    try {
      const nextState = await performDeleteUploadedLesson({
        lesson: target,
        uploadedLessons,
        completedLessonIds,
        persistGuestStorage: !(isAuthenticated && user),
      });

      if (isAuthenticated && user) {
        await removeUploadedLesson(target.id);
        setAccountSessionBlobsByUid((prev) => ({
          ...prev,
          [user.id]: (prev[user.id] ?? []).filter((l) => l.id !== target.id),
        }));
      } else {
        setUploadedLessons(nextState.uploadedLessons);
        setCompletedLessonIds(nextState.completedLessonIds);
      }

      boundaryAnalyzedIdsRef.current.delete(target.id);
      setEditorLesson((prev) => (prev?.lesson.id === target.id ? null : prev));
      setLessonPendingDelete(null);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to delete uploaded video. Please try again.';
      setDeleteLessonError(message);
    } finally {
      setIsDeletingLesson(false);
    }
  }, [
    lessonPendingDelete,
    isDeletingLesson,
    uploadedLessons,
    completedLessonIds,
    isAuthenticated,
    user,
    removeUploadedLesson,
  ]);

  const categoryLessons = useMemo(
    () => getLessonsByCategory(activeCategory, uploadedLessons),
    [activeCategory, uploadedLessons]
  );

  const filteredLessons = useMemo(
    () =>
      filterLessons(categoryLessons, {
        difficulty: difficultyFilter,
        duration: durationFilter,
        audioLanguage: audioLanguageFilter,
        animeTitle: activeCategory === 'anime' ? animeTitleFilter : '',
        animeTheme: activeCategory === 'anime' ? animeThemeFilter : 'all',
      }),
    [
      categoryLessons,
      difficultyFilter,
      durationFilter,
      audioLanguageFilter,
      activeCategory,
      animeTitleFilter,
      animeThemeFilter,
    ]
  );

  const filteredDiscoverySeries = useMemo(() => {
    return POPULAR_ANIME_SERIES.filter((series) => {
      if (animeTitleFilter && series.title !== animeTitleFilter) {
        return false;
      }
      if (animeThemeFilter !== 'all' && !series.themes.includes(animeThemeFilter)) {
        return false;
      }
      return true;
    });
  }, [animeTitleFilter, animeThemeFilter]);

  // 1. Session Results View
  if (sessionReport) {
    const previousSession = getPreviousSessionForComparison(
      sessionReport.lessonId,
      sessionReport.completedAt
    );
    return (
      <div className="py-4">
        <SessionResults
          report={sessionReport}
          previousSession={previousSession}
          onRetry={handleRetryLesson}
          onBackToDashboard={() => navigate('/dashboard')}
        />
      </div>
    );
  }

  // 2. Transcript Review & Fine-Tuning View (for uploaded or HTML5 video lessons)
  if (editorLesson) {
    return (
      <div className="py-2">
        <TranscriptEditor
          initialLesson={editorLesson.lesson}
          providerName={editorLesson.providerName}
          onConfirmPractice={(finalLesson) => {
            const targetLesson = finalLesson.isUserUpload
              ? registerUploadedLesson(finalLesson)
              : finalLesson;
            handleSelectLesson(targetLesson);
            setEditorLesson(null);
          }}
          onBack={() => setEditorLesson(null)}
        />
      </div>
    );
  }

  // 3. Lesson Selection View (Categories: All, Recent Movies, TV Shows, Anime, My Uploads)
  if (!selectedLesson) {
    const recentMoviesCount = getLessonsByCategory('recent-movies', uploadedLessons).length;
    const tvShowsCount = getLessonsByCategory('tv-shows', uploadedLessons).length;
    const animeCount = getLessonsByCategory('anime', uploadedLessons).length;
    const allCount = getLessonsByCategory('all', uploadedLessons).length;
    const uploadsCount = getLessonsByCategory('uploads', uploadedLessons).length;

    const resetFilters = () => {
      setDifficultyFilter('all');
      setDurationFilter('all');
      setAudioLanguageFilter('all');
      setAnimeTitleFilter('');
      setAnimeThemeFilter('all');
    };

    const hasActiveFilters =
      difficultyFilter !== 'all' ||
      durationFilter !== 'all' ||
      audioLanguageFilter !== 'all' ||
      animeTitleFilter !== '' ||
      animeThemeFilter !== 'all';

    const openUploadFor = (
      category: VideoLessonCategory,
      contentTitle = '',
      releaseYear?: number
    ) => {
      setUploadDefaultCategory(category);
      setUploadDefaultTitle(contentTitle);
      setUploadDefaultYear(releaseYear);
      setActiveCategory('uploads');
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };

    const handlePersistentUploadClick = () => {
      const targetCategory: VideoLessonCategory =
        activeCategory === 'anime'
          ? 'anime'
          : activeCategory === 'tv-shows'
          ? 'tv-shows'
          : 'recent-movies';
      openUploadFor(targetCategory);
    };

    const uploadedCompletedCount = uploadedLessons.filter((l) =>
      completedLessonIds.has(l.id)
    ).length;
    const filteredCompletedCount = filteredLessons.filter((l) =>
      completedLessonIds.has(l.id)
    ).length;

    const discoveryEntries: {
      item: MediaDiscoveryItem;
      targetCategory: VideoLessonCategory;
      badgeLabel: string;
    }[] =
      activeCategory === 'recent-movies'
        ? RECENT_MOVIES_DISCOVERY.map((item) => ({
            item,
            targetCategory: 'recent-movies',
            badgeLabel: 'Recent Movie',
          }))
        : activeCategory === 'tv-shows'
        ? POPULAR_TV_SHOWS_DISCOVERY.map((item) => ({
            item,
            targetCategory: 'tv-shows',
            badgeLabel: 'TV Show',
          }))
        : activeCategory === 'all'
        ? [
            ...RECENT_MOVIES_DISCOVERY.slice(0, 3).map((item) => ({
              item,
              targetCategory: 'recent-movies' as VideoLessonCategory,
              badgeLabel: 'Recent Movie',
            })),
            ...POPULAR_TV_SHOWS_DISCOVERY.slice(0, 3).map((item) => ({
              item,
              targetCategory: 'tv-shows' as VideoLessonCategory,
              badgeLabel: 'TV Show',
            })),
          ]
        : [];

    return (
      <div className="space-y-8 animate-fadeSlideUp">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-200/80 dark:border-white/[0.08] pb-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-500/10 border border-brand-500/20 text-brand-700 dark:text-brand-300 text-xs font-semibold uppercase tracking-wider mb-2.5">
              <Film className="w-3.5 h-3.5" />
              <span>Real Video Listening &amp; Typing Studio</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
              Video-Based English Practice
            </h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Practice modern movie, series, and dialogue clips, or upload your own video to transcribe and segment with Gemini + FFmpeg.
            </p>
          </div>

          {/* Primary Persistent Upload Action + Practice Mode Toggle */}
          <div className="flex flex-wrap items-center gap-3 self-start md:self-auto">
            <button
              type="button"
              onClick={handlePersistentUploadClick}
              data-testid="persistent-upload-button"
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold shadow-sm transition-all active:scale-[0.98] ${
                activeCategory === 'uploads'
                  ? 'bg-brand-700 text-white ring-2 ring-brand-500/30'
                  : 'bg-brand-600 hover:bg-brand-500 text-white'
              }`}
            >
              <Upload className="w-4 h-4" />
              <span>Upload Video</span>
            </button>

            {/* Quick Practice Mode Toggle */}
            <div className="flex items-center gap-2.5 bg-white dark:bg-surface-cardDark p-1.5 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] shadow-sm">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 pl-2">
                Mode
              </span>
              <div className="flex bg-zinc-100 dark:bg-white/[0.04] p-0.5 rounded-lg">
                <button
                  type="button"
                  onClick={() => setPracticeMode('strict')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                    practiceMode === 'strict'
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  Strict Mode
                </button>
                <button
                  type="button"
                  onClick={() => setPracticeMode('relaxed')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                    practiceMode === 'relaxed'
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  Relaxed Mode
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Category Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-5 border-b border-zinc-200/80 dark:border-white/[0.08]">
          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            className={`flex items-center gap-2 pb-3 px-1.5 text-sm font-semibold border-b-2 transition-all ${
              activeCategory === 'all'
                ? 'border-brand-600 text-brand-600 dark:text-brand-400'
                : 'border-transparent text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-200'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>All</span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-mono tabular-nums bg-zinc-100 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300">
              {allCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveCategory('recent-movies')}
            className={`flex items-center gap-2 pb-3 px-1.5 text-sm font-semibold border-b-2 transition-all ${
              activeCategory === 'recent-movies'
                ? 'border-brand-600 text-brand-600 dark:text-brand-400'
                : 'border-transparent text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-200'
            }`}
          >
            <Clapperboard className="w-4 h-4" />
            <span>Recent Movies</span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-mono tabular-nums bg-zinc-100 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300">
              {recentMoviesCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveCategory('tv-shows')}
            className={`flex items-center gap-2 pb-3 px-1.5 text-sm font-semibold border-b-2 transition-all ${
              activeCategory === 'tv-shows'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400'
                : 'border-transparent text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-200'
            }`}
          >
            <Tv className="w-4 h-4" />
            <span>TV Shows</span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-mono tabular-nums bg-amber-500/10 text-amber-700 dark:text-amber-300">
              {tvShowsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveCategory('anime')}
            className={`flex items-center gap-2 pb-3 px-1.5 text-sm font-semibold border-b-2 transition-all ${
              activeCategory === 'anime'
                ? 'border-brand-500 text-brand-600 dark:text-brand-400'
                : 'border-transparent text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-200'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Anime</span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-mono tabular-nums bg-brand-500/10 text-brand-700 dark:text-brand-300">
              {animeCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => openUploadFor('recent-movies')}
            className={`flex items-center gap-2 pb-3 px-1.5 text-sm font-semibold border-b-2 transition-all ${
              activeCategory === 'uploads'
                ? 'border-brand-600 text-brand-600 dark:text-brand-400'
                : 'border-transparent text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-200'
            }`}
          >
            <Upload className="w-4 h-4" />
            <span>My Uploads</span>
            {uploadsCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono tabular-nums bg-zinc-100 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300">
                {uploadsCount}
              </span>
            )}
          </button>
        </div>

        {/* Tab Content: My Uploads */}
        {activeCategory === 'uploads' ? (
          <div className="space-y-8">
            <VideoUploadForm
              defaultCategory={uploadDefaultCategory}
              defaultContentTitle={uploadDefaultTitle}
              defaultReleaseYear={uploadDefaultYear}
              onReviewTranscript={(lesson, providerName) => {
                setEditorLesson({ lesson, providerName });
              }}
              onStartCustomPractice={(customLesson) => {
                const registered = registerUploadedLesson(customLesson);
                handleSelectLesson(registered);
              }}
              onCancel={() => setActiveCategory('all')}
            />

            {uploadedLessons.length > 0 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <FolderOpen className="w-5 h-5 text-brand-500" />
                    <span>Your Uploaded Practice Clips ({uploadedLessons.length})</span>
                  </h2>
                  <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {uploadedCompletedCount}/{uploadedLessons.length} completed
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {uploadedLessons.map((lesson) => (
                    <VideoLessonCard
                      key={lesson.id}
                      lesson={lesson}
                      isCompleted={completedLessonIds.has(lesson.id)}
                      onSelect={handleSelectLesson}
                      onDelete={handleRequestDeleteLesson}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Tab Content: All / Recent Movies / TV Shows / Anime Library */
          <div className="space-y-6">
            {/* Preferences & Playback Sync Bar */}
            <div className="bg-white dark:bg-surface-cardDark p-5 rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] shadow-studio dark:shadow-studio-dark flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-brand-500/10 border border-brand-500/20 text-brand-600 dark:text-brand-400">
                  <Settings2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                    Video Audio &amp; Playback Sync
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {practiceMode === 'strict'
                      ? 'Strict Mode: Practice continuously and review every word and spelling mistake in the final report.'
                      : 'Relaxed Mode: Practice continuously with mistakes penalized in Net WPM and summarized after the final clip.'}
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
                  className="w-4 h-4 rounded text-brand-600 focus:ring-brand-500 border-zinc-300"
                />
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Auto-pause at sentence boundary
                </span>
              </label>
            </div>

            {/* Filtering Bar (only displayed when clips exist in the active category) */}
            {categoryLessons.length > 0 && (
            <div className="bg-white dark:bg-surface-cardDark p-4 rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] shadow-studio dark:shadow-studio-dark space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-500 dark:text-zinc-400">
                  <Filter className="w-3.5 h-3.5 text-brand-500" />
                  <span>
                    Filter{' '}
                    {activeCategory === 'anime'
                      ? 'Anime Clips'
                      : activeCategory === 'recent-movies'
                      ? 'Recent Movies'
                      : activeCategory === 'tv-shows'
                      ? 'TV Shows'
                      : 'All Clips'}
                  </span>
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                  >
                    Clear Filters
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                <select
                  aria-label="Filter by difficulty"
                  value={difficultyFilter}
                  onChange={(e) =>
                    setDifficultyFilter(e.target.value as LessonDifficulty | 'all')
                  }
                  className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-surface-dark text-xs font-medium text-zinc-800 dark:text-zinc-200 focus:ring-2 focus:ring-brand-500 focus:outline-none"
                >
                  <option value="all">All Difficulties</option>
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                  <option value="expert">Expert</option>
                </select>

                <select
                  aria-label="Filter by duration"
                  value={durationFilter}
                  onChange={(e) => setDurationFilter(e.target.value as DurationFilter)}
                  className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-surface-dark text-xs font-medium text-zinc-800 dark:text-zinc-200 focus:ring-2 focus:ring-brand-500 focus:outline-none"
                >
                  <option value="all">All Durations</option>
                  <option value="short">Short (Up to 1m)</option>
                  <option value="medium">Medium (1m – 2m)</option>
                  <option value="long">Longer (2m+)</option>
                </select>

                <select
                  aria-label="Filter by audio language"
                  value={audioLanguageFilter}
                  onChange={(e) =>
                    setAudioLanguageFilter(e.target.value as AudioLanguage | 'all')
                  }
                  className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-surface-dark text-xs font-medium text-zinc-800 dark:text-zinc-200 focus:ring-2 focus:ring-brand-500 focus:outline-none"
                >
                  <option value="all">All Audio Languages</option>
                  <option value="en">English (Original)</option>
                  <option value="en-dub">English Dub</option>
                  <option value="ja">Japanese Audio</option>
                </select>

                {activeCategory === 'anime' && (
                  <>
                    <select
                      aria-label="Filter by anime series"
                      value={animeTitleFilter}
                      onChange={(e) => setAnimeTitleFilter(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/30 text-xs font-medium text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    >
                      <option value="">All Anime Series</option>
                      {POPULAR_ANIME_SERIES.map((series) => (
                        <option key={series.title} value={series.title}>
                          {series.title}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Filter by anime dialogue theme"
                      value={animeThemeFilter}
                      onChange={(e) =>
                        setAnimeThemeFilter(e.target.value as AnimeThemeTag | 'all')
                      }
                      className="px-3 py-2 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/30 text-xs font-medium text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    >
                      <option value="all">All Dialogue Styles</option>
                      {Object.entries(ANIME_THEME_LABELS).map(([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </>
                )}
              </div>
            </div>
            )}

            {/* Category-Specific Playable Grid or Honest Empty State + Authorized Discovery Guide */}
            {filteredLessons.length === 0 ? (
              activeCategory === 'anime' ? (
                <div className="space-y-6">
                  {/* Honest Empty State for Anime Clips */}
                  <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-8 sm:p-10 border border-dashed border-indigo-300 dark:border-indigo-800 text-center space-y-4">
                    <div className="w-12 h-12 mx-auto rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                      <Sparkles className="w-6 h-6" />
                    </div>
                    <div className="space-y-2 max-w-xl mx-auto">
                      <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                        No Licensed Anime Clips Bundled Yet
                      </h3>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        VocaLearn never scrapes unauthorized streaming sites or redistributes copyrighted anime episodes. Upload an authorized English-dub or Japanese-audio clip to generate automatic speech-to-text listening &amp; typing lessons.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => openUploadFor('anime')}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition-all"
                      >
                        <Upload className="w-4 h-4" />
                        <span>Upload Authorized Anime Clip</span>
                      </button>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all"
                        >
                          Reset Filters
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Popular Anime Authorized Discovery Guide */}
                  <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                          Popular Anime Discovery Guide &amp; Official Sources
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          External links to official licensed platforms (not hosted or playable inside VocaLearn without studio licensing or your own authorized upload).
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1 rounded-full self-start">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Authorized Links Only</span>
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {filteredDiscoverySeries.map((series) => (
                        <div
                          key={series.title}
                          className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex flex-col justify-between gap-3"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                                {series.title}
                              </h4>
                              <span className="text-[11px] font-mono text-slate-400">
                                {series.releaseYear}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {series.description}
                            </p>
                            <div className="flex flex-wrap gap-1">
                              {series.themes.map((theme) => (
                                <span
                                  key={theme}
                                  className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-medium"
                                >
                                  {ANIME_THEME_LABELS[theme]}
                                </span>
                              ))}
                            </div>
                            <p className="text-[10px] text-slate-400">
                              {series.licenseStatusLabel}
                            </p>
                          </div>

                          <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2">
                            <a
                              href={series.authorizedSourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                            >
                              <span>{series.authorizedSourceLabel}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                            <button
                              type="button"
                              onClick={() =>
                                openUploadFor('anime', series.title, series.releaseYear)
                              }
                              className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400"
                            >
                              + Upload Clip
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : uploadedLessons.length === 0 && !hasActiveFilters ? (
                <div className="space-y-8">
                  {/* Guest-First Empty Video Library Onboarding Section */}
                  <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-8 border border-slate-200 dark:border-slate-800 shadow-sm text-center space-y-3">
                    <div className="w-12 h-12 mx-auto rounded-2xl bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 flex items-center justify-center">
                      <Film className="w-6 h-6" />
                    </div>
                    <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100">
                      Start your listening journey
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
                      Upload a video and turn its dialogue into an interactive English typing exercise. Your library starts empty with no preloaded clips.
                    </p>
                  </div>

                  {/* Prominent Direct Upload Section (Drag & Drop + Browse Files) */}
                  <VideoUploadForm
                    defaultCategory={uploadDefaultCategory}
                    defaultContentTitle={uploadDefaultTitle}
                    defaultReleaseYear={uploadDefaultYear}
                    onReviewTranscript={(lesson, providerName) => {
                      setEditorLesson({ lesson, providerName });
                    }}
                    onStartCustomPractice={(customLesson) => {
                      const registered = registerUploadedLesson(customLesson);
                      handleSelectLesson(registered);
                    }}
                    onCancel={() => setActiveCategory('all')}
                  />
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Filtered Empty State when clips exist but filters exclude them */}
                  <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-8 sm:p-10 border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-4">
                    <div className="w-12 h-12 mx-auto rounded-2xl bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 flex items-center justify-center">
                      {activeCategory === 'tv-shows' ? (
                        <Tv className="w-6 h-6" />
                      ) : (
                        <Clapperboard className="w-6 h-6" />
                      )}
                    </div>
                    <div className="space-y-2 max-w-xl mx-auto">
                      <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                        {hasActiveFilters
                          ? 'No Matching Clips Found'
                          : activeCategory === 'recent-movies'
                          ? 'No Licensed Recent Movie Clips Hosted Yet (2022–2026)'
                          : activeCategory === 'tv-shows'
                          ? 'No Licensed TV Show Clips Hosted Yet (2022–2026)'
                          : 'No Default Licensed Video Clips Hosted Yet'}
                      </h3>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        {hasActiveFilters
                          ? 'Try adjusting or clearing your difficulty, duration, or audio language filters.'
                          : 'Legacy archival videos have been removed, and commercial 2022–2026 movies and TV shows require studio licensing. Upload any dialogue-rich clip you are authorized to use to extract audio and start practicing immediately.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all"
                        >
                          Reset Filters
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          openUploadFor(
                            activeCategory === 'tv-shows' ? 'tv-shows' : 'recent-movies'
                          )
                        }
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-brand-600 hover:bg-brand-700 text-white shadow-sm transition-all"
                      >
                        <Upload className="w-4 h-4" />
                        <span>Upload Authorized Clip</span>
                      </button>
                    </div>
                  </div>

                  {/* Modern 2022–2026 Discovery Guide (Official External Links Only) */}
                  {discoveryEntries.length > 0 && (
                    <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                            {activeCategory === 'tv-shows'
                              ? 'Popular TV Shows Discovery Guide (2022–2026)'
                              : activeCategory === 'recent-movies'
                              ? 'Recent Movies Discovery Guide (2022–2026)'
                              : 'Modern Movies & TV Discovery Guide (2022–2026)'}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Recognizable recent titles linked to official studio pages. Not playable in-app without licensing or your own authorized clip upload.
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1 rounded-full self-start">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Official Sources Only</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {discoveryEntries.map(({ item, targetCategory, badgeLabel }) => (
                          <div
                            key={item.id}
                            className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex flex-col justify-between gap-3"
                          >
                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="px-2 py-0.5 rounded-md bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 text-[10px] font-bold uppercase tracking-wider">
                                  {badgeLabel}
                                </span>
                                <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-400">
                                  <Calendar className="w-3 h-3" />
                                  <span>{item.releaseYear}</span>
                                </span>
                              </div>
                              <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                                {item.contentTitle}
                              </h4>
                              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                {item.focusStyle}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {item.description}
                              </p>
                              <p className="text-[10px] text-slate-400">
                                {item.licenseStatusLabel}
                              </p>
                            </div>

                            <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2">
                              <a
                                href={item.authorizedSourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                              >
                                <span>{item.authorizedSourceLabel}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                              <button
                                type="button"
                                onClick={() =>
                                  openUploadFor(
                                    targetCategory,
                                    item.contentTitle,
                                    item.releaseYear
                                  )
                                }
                                className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-400"
                              >
                                + Upload Clip
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <span className="font-medium">
                    Showing {filteredLessons.length}{' '}
                    {filteredLessons.length === 1 ? 'clip' : 'clips'}
                  </span>
                  <span className="font-mono tabular-nums">
                    {filteredCompletedCount}/{filteredLessons.length} completed
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {filteredLessons.map((lesson) => (
                    <VideoLessonCard
                      key={lesson.id}
                      lesson={lesson}
                      isCompleted={completedLessonIds.has(lesson.id)}
                      onSelect={handleSelectLesson}
                      onDelete={handleRequestDeleteLesson}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <DeleteLessonDialog
          lesson={lessonPendingDelete}
          isDeleting={isDeletingLesson}
          errorMessage={deleteLessonError}
          onCancel={handleCancelDeleteLesson}
          onConfirm={handleConfirmDeleteLesson}
        />
      </div>
    );
  }

  const activeYouTubeId =
    selectedLesson.sourceType === 'youtube' || selectedLesson.youtubeVideoId
      ? selectedLesson.youtubeVideoId || extractYouTubeVideoId(selectedLesson.videoUrl)
      : extractYouTubeVideoId(selectedLesson.videoUrl);

  const speechCueSegments =
    listeningMode === 'continuous' && activeContinuousRange.segments?.length
      ? activeContinuousRange.segments
      : selectedLesson.segments;

  const activeSpeechCue = evaluateSpeechCueState({
    segments: speechCueSegments,
    currentTimeMs: video.syncState.currentTimeMs,
    isPlaying: video.syncState.isPlaying,
    activeSegmentIndex: currentSegmentIndex,
    listeningMode,
    continuousFallbackText: activeContinuousRange.transcriptText,
  });

  // 3. Active Practice Workspace View
  return (
    <div className="flex flex-col gap-3 md:h-full md:min-h-0 animate-fadeSlideUp">
      {/* Compact Studio Lesson Header */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 bg-white dark:bg-[#121218] px-3.5 py-2 rounded-xl border border-zinc-200/85 dark:border-white/[0.08]">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={handleBackToPicker}
            className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 transition-colors shrink-0"
            title="Return to lesson list"
            aria-label="Back to lesson library"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <span className="w-px h-4 bg-zinc-200 dark:bg-white/[0.1] shrink-0" aria-hidden="true" />

          <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-brand-500/12 text-brand-700 dark:text-brand-300 border border-brand-500/20 shrink-0">
            {selectedLesson.difficulty}
          </span>

          <h1 className="text-sm sm:text-base font-semibold tracking-tight text-zinc-950 dark:text-white truncate max-w-[180px] sm:max-w-xs lg:max-w-md">
            {selectedLesson.title}
          </h1>

          <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded bg-zinc-100 dark:bg-white/[0.05] text-[11px] font-mono tabular-nums text-zinc-600 dark:text-zinc-300 shrink-0">
            {currentSegmentIndex + 1} / {selectedLesson.segments.length}
          </span>
        </div>

        {/* Studio Header Controls: Timestamp Editor, Strict/Relaxed Toggle, Auto-Pause */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {(selectedLesson.isUserUpload || !activeYouTubeId) && (
            <button
              type="button"
              onClick={() => setEditorLesson({ lesson: selectedLesson })}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-50 dark:bg-white/[0.04] hover:bg-zinc-100 dark:hover:bg-white/[0.08] text-zinc-700 dark:text-zinc-200 border border-zinc-200/80 dark:border-white/[0.08] transition-colors font-medium"
              title="Adjust sentence timestamps or transcript text"
            >
              <Clock className="w-3.5 h-3.5 text-brand-500" />
              <span>Edit Timestamps</span>
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              setPracticeMode((prev) => (prev === 'strict' ? 'relaxed' : 'strict'))
            }
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-50 dark:bg-white/[0.04] hover:bg-zinc-100 dark:hover:bg-white/[0.08] border border-zinc-200/80 dark:border-white/[0.08] text-zinc-700 dark:text-zinc-200 transition-colors"
            title="Switch between Strict Mode and Relaxed Mode"
            aria-label={`Practice evaluation mode: ${practiceMode}. Click to switch.`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-brand-500" />
            <span className="capitalize font-medium">{practiceMode} Mode</span>
          </button>

          <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-50 dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={settings.autoPauseAtSentenceEnd}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  autoPauseAtSentenceEnd: e.target.checked,
                }))
              }
              className="w-3.5 h-3.5 rounded text-brand-600 focus:ring-brand-500"
            />
            <span className="font-medium">Auto-Pause</span>
          </label>
        </div>
      </header>

      {/* Main Viewport-Aware Two-Column Practice Studio
          - Desktop/Tablet (md+): Left Column (Video + Stats + Scrolling Timeline) | Right Column (Mode + Typing + Controls)
          - Mobile (< md): Flat ergonomic order (Video -> Typing -> Stats + Controls -> Mode -> Timeline) via `contents md:flex` */}
      <div className="flex flex-col md:grid md:grid-cols-12 md:gap-4 md:flex-1 md:min-h-0 gap-3">
        {/* LEFT COLUMN — Video Workspace (Player + Compact Stats + Independent Scroll Timeline) */}
        <section
          aria-label="Video workspace"
          className="contents md:flex md:flex-col md:col-span-6 lg:col-span-7 md:h-full md:min-h-0 md:gap-2.5"
        >
          <div ref={videoStageRef} className="order-1 md:order-none shrink-0">
            {activeYouTubeId ? (
              <YouTubePlayer
                youtubeVideoId={activeYouTubeId}
                ytPlayerRef={video.ytPlayerRef}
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
                currentSentenceText={
                  listeningMode === 'continuous'
                    ? activeContinuousRange.transcriptText
                    : targetSentence
                }
                isTranscriptRevealed={
                  listeningMode === 'continuous'
                    ? continuousIsTranscriptRevealed
                    : isTranscriptRevealed
                }
                clipStartMs={selectedLesson.clipStartMs}
                clipEndMs={selectedLesson.clipEndMs}
              />
            ) : (
              <VideoPlayer
                videoUrl={selectedLesson.videoUrl}
                videoRef={video.videoRef}
                syncState={video.syncState}
                onPlay={video.handlePlay}
                onPause={video.handlePause}
                onPlaying={video.handlePlaying}
                onWaiting={video.handleWaiting}
                onEnded={video.handleEnded}
                onTogglePlayPause={video.togglePlayPause}
                onTimeUpdate={video.handleTimeUpdate}
                onSeeked={video.handleSeeked}
                onLoadedMetadata={video.handleLoadedMetadata}
                onSetPlaybackSpeed={(speed) => {
                  video.setPlaybackSpeed(speed);
                  setSettings((prev) => ({
                    ...prev,
                    playbackSpeed: speed as 0.75 | 1.0 | 1.25 | 1.5,
                  }));
                }}
                currentSentenceText={
                  listeningMode === 'continuous'
                    ? activeContinuousRange.transcriptText
                    : targetSentence
                }
                isTranscriptRevealed={
                  listeningMode === 'continuous'
                    ? continuousIsTranscriptRevealed
                    : isTranscriptRevealed
                }
                clipStartMs={selectedLesson.clipStartMs}
                clipEndMs={selectedLesson.clipEndMs}
              />
            )}
          </div>

          <div className="order-3 md:order-none shrink-0">
            {listeningMode === 'continuous' ? (
              <TypingStats
                metrics={continuousTyping.metrics}
                sessionStatus={continuousTyping.sessionStatus}
                completedSentences={continuousCompletedCount}
                totalSentences={1}
                progressLabel="Continuous"
              />
            ) : (
              <TypingStats
                metrics={typing.metrics}
                sessionStatus={typing.sessionStatus}
                completedSentences={completedIndices.size}
                totalSentences={selectedLesson.segments.length}
              />
            )}
          </div>

          <div className="order-5 md:order-none md:flex-1 md:min-h-0 flex flex-col">
            <TranscriptDisplay
              segments={selectedLesson.segments}
              activeSegmentIndex={currentSegmentIndex}
              completedSegmentIndices={completedIndices}
              onSegmentClick={handleSegmentClick}
              isRevealed={
                listeningMode === 'continuous'
                  ? continuousIsTranscriptRevealed
                  : isTranscriptRevealed
              }
              onToggleReveal={() => {
                if (listeningMode === 'continuous') {
                  setContinuousIsTranscriptRevealed((prev) => !prev);
                } else {
                  setIsTranscriptRevealed((prev) => !prev);
                }
              }}
              highlightedRange={
                listeningMode === 'continuous'
                  ? {
                      startIndex: continuousRangeIndices.startIndex,
                      endIndex: Math.min(
                        continuousRangeIndices.endIndex,
                        Math.max(0, selectedLesson.segments.length - 1)
                      ),
                    }
                  : undefined
              }
              onPreviousClip={handlePrevious}
              onNextClip={handleNext}
              canGoPrevious={listeningMode === 'smart-sentence' && currentSegmentIndex > 0}
              canGoNext={
                listeningMode === 'smart-sentence' &&
                currentSegmentIndex < selectedLesson.segments.length - 1
              }
            />
          </div>
        </section>

        {/* RIGHT COLUMN — Typing Workspace (Mode Selector + Dictation Input / Feedback + Transport Controls) */}
        <section
          aria-label="Typing workspace"
          className="contents md:flex md:flex-col md:col-span-6 lg:col-span-5 md:h-full md:min-h-0 md:gap-2.5 md:overflow-hidden"
        >
          <div className="order-4 md:order-none shrink-0">
            <PracticeModeSelector
              activeMode={listeningMode}
              onModeChange={handleListeningModeChange}
            />
          </div>

          {listeningMode === 'continuous' && (
            <div className="order-4 md:order-none shrink-0">
              <ContinuousRangePanel
                segments={selectedLesson.segments}
                startIndex={continuousRangeIndices.startIndex}
                endIndex={Math.min(
                  continuousRangeIndices.endIndex,
                  Math.max(0, selectedLesson.segments.length - 1)
                )}
                rangeStartMs={activeContinuousRange.startMs}
                rangeEndMs={activeContinuousRange.playbackEndMs ?? activeContinuousRange.endMs}
                isPlaying={video.syncState.isPlaying}
                onChangeStartIndex={(startIdx) => {
                  continuousSubmitLockRef.current = false;
                  setContinuousSubmittedResult(null);
                  setContinuousRangeIndices((prev) => ({
                    startIndex: startIdx,
                    endIndex: Math.max(startIdx, prev.endIndex),
                  }));
                }}
                onChangeEndIndex={(endIdx) => {
                  continuousSubmitLockRef.current = false;
                  setContinuousSubmittedResult(null);
                  setContinuousRangeIndices((prev) => ({
                    startIndex: Math.min(prev.startIndex, endIdx),
                    endIndex: endIdx,
                  }));
                }}
                onSelectFullRange={() => {
                  continuousSubmitLockRef.current = false;
                  setContinuousSubmittedResult(null);
                  setContinuousRangeIndices({
                    startIndex: 0,
                    endIndex: Math.max(0, selectedLesson.segments.length - 1),
                  });
                }}
                onPlayOrReplayRange={handlePlayContinuousRange}
                onPausePlayback={video.pause}
              />
            </div>
          )}

          <div className="order-2 md:order-none md:flex-1 md:min-h-0 md:overflow-y-auto flex flex-col">
            {listeningMode === 'continuous' ? (
              continuousSubmittedResult ? (
                <ClipResultFeedback
                  targetSentence={continuousSubmittedResult.targetSentence}
                  typedSentence={continuousSubmittedResult.typedSentence}
                  mode={practiceMode}
                  metrics={continuousSubmittedResult.metrics}
                  onProceedNext={handleCompleteContinuousReview}
                  onRetryClip={handleRetryContinuousRange}
                  onReplayAudio={handlePlayContinuousRange}
                  isLastClip={true}
                  proceedLabel="Practice Another Range"
                />
              ) : (
                <TypingWorkspace
                  targetSentence={activeContinuousRange.transcriptText}
                  typed={continuousTyping.typed}
                  isActive={true}
                  onInput={continuousTyping.handleInput}
                  onSubmit={handleSubmitContinuousRange}
                  onReplay={handlePlayContinuousRange}
                  inputRef={inputRef}
                  isTranscriptRevealed={continuousIsTranscriptRevealed}
                  onToggleRevealTranscript={() =>
                    setContinuousIsTranscriptRevealed((prev) => !prev)
                  }
                  mode={practiceMode}
                  subtitleHint={`Listening continuously (${activeContinuousRange.label || 'Selected Range'}): type all spoken dialogue`}
                  replayLabel="Replay Range"
                  submitLabel="Submit Passage"
                  onScrollToVideo={() =>
                    videoStageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                  speechCue={activeSpeechCue}
                />
              )
            ) : (
              <TypingWorkspace
                targetSentence={targetSentence}
                typed={typing.typed}
                isActive={true}
                onInput={typing.handleInput}
                onSubmit={handleSubmitClip}
                onReplay={handleReplayCurrent}
                inputRef={inputRef}
                isTranscriptRevealed={isTranscriptRevealed}
                onToggleRevealTranscript={() => setIsTranscriptRevealed((prev) => !prev)}
                mode={practiceMode}
                allowEmptySubmit={true}
                submitLabel={
                  currentSegmentIndex === selectedLesson.segments.length - 1
                    ? 'Submit & Finish'
                    : 'Submit'
                }
                subtitleHint="Type what you hear and press Enter to save and advance to the next sentence"
                onScrollToVideo={() =>
                  videoStageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
                speechCue={activeSpeechCue}
              />
            )}
          </div>

          <div className="order-3 md:order-none shrink-0">
            <PracticeControls
              onReplay={handleReplayCurrent}
              onPrevious={handlePrevious}
              onNext={handleNext}
              onPauseResume={handlePauseResume}
              onReset={handleResetCurrent}
              isPaused={
                listeningMode === 'continuous'
                  ? continuousTyping.sessionStatus === 'paused'
                  : typing.sessionStatus === 'paused'
              }
              canGoPrevious={listeningMode === 'smart-sentence' && currentSegmentIndex > 0}
              canGoNext={
                listeningMode === 'smart-sentence' &&
                currentSegmentIndex < selectedLesson.segments.length - 1
              }
              sessionStatus={
                listeningMode === 'continuous'
                  ? continuousTyping.sessionStatus
                  : typing.sessionStatus
              }
            />
          </div>
        </section>
      </div>
    </div>
  );
};
