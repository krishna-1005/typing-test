/**
 * VocaLearn — Module 1: Video-Based Typing Practice Engine
 * Domain Types and Contracts
 */

export type PracticeMode = 'strict' | 'relaxed';

/**
 * Listening workflow modes. Extensible for future `'custom'` practice segments.
 */
export type ListeningPracticeMode = 'smart-sentence' | 'continuous' | 'custom';

/**
 * Mode-agnostic playable practice unit supporting Smart Sentence, Continuous Listening,
 * and future Custom Practice ranges.
 */
export interface PlaybackRange {
  id: string;
  label?: string;
  startMs: number;
  endMs: number;
  playbackEndMs?: number;
  transcriptText: string;
  segments?: TranscriptSegment[];
  isCustom?: boolean;
}

export type CharacterState = 'pending' | 'correct' | 'incorrect' | 'cursor';

export type LessonDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'expert';

export type VideoLessonCategory = 'recent-movies' | 'tv-shows' | 'anime' | 'user-upload';

export type AudioLanguage = 'en' | 'ja' | 'en-dub';

export type TranscriptLanguage = 'en' | 'ja';

export type LicenseStatus =
  | 'licensed'
  | 'authorized-embed'
  | 'cc-licensed'
  | 'user-uploaded'
  | 'requires-license';

export type AnimeThemeTag =
  | 'character-conversations'
  | 'iconic-speeches'
  | 'emotional-dialogues'
  | 'motivational-speeches'
  | 'everyday-conversations';

/**
 * Detailed representation of each character in the active target sentence.
 */
export interface EvaluatedCharacter {
  char: string;
  typedChar?: string;
  status: CharacterState;
  index: number;
}

/**
 * Keystroke & error tracking metrics.
 * Strictly separates raw keystroke errors from currently unresolved errors.
 */
export interface KeystrokeStats {
  /** Total printable characters typed into the active session/sentence */
  totalKeystrokes: number;
  /** Number of characters that exactly match expected character at index */
  correctCharacters: number;
  /** Total incorrect keystrokes ever registered (including subsequently backspaced) */
  rawErrors: number;
  /** Errors currently present in the typed text that have not been backspaced */
  unresolvedErrors: number;
  /** Previously erroneous characters that the user corrected via backspace */
  correctedErrors: number;
}

/**
 * Complete calculated metrics for a sentence or an entire lesson session.
 */
export interface TypingMetrics {
  /** Gross Words Per Minute: (totalKeystrokes / 5) / minutes */
  wpm: number;
  /** Net Words Per Minute: max(0, Gross WPM - (unresolvedErrors / (5 * minutes))) */
  netWpm: number;
  /**
   * Final / Net Accuracy %: (correctCharacters / totalKeystrokes) * 100
   * Evaluates to null before the first keystroke (rendered as 'N/A' in UI).
   */
  accuracy: number | null;
  /**
   * Raw Keystroke Accuracy %: max(0, (totalKeystrokes - rawErrors) / totalKeystrokes * 100)
   * Evaluates to null before the first keystroke (rendered as 'N/A' in UI).
   */
  rawAccuracy: number | null;
  /** Time spent typing in seconds */
  elapsedSeconds: number;
  /** Total characters typed */
  totalKeystrokes: number;
  /** Matching characters */
  correctCharacters: number;
  /** Total error keystrokes ever made */
  rawErrors: number;
  /** Current active mismatches */
  unresolvedErrors: number;
  /** Number of errors fixed with backspace */
  correctedErrors: number;
  /** Percentage of target sentence completed (0 - 100) */
  completionPercentage: number;
  /** Whether the sentence qualifies as completed under the active PracticeMode */
  isComplete: boolean;
}

export type BoundaryDetectionMethod =
  | 'word-timestamp'
  | 'audio-silence'
  | 'fallback'
  | 'manual-override';

/**
 * Video Transcript Segment (sentence-level subtitle chunk)
 */
export interface TranscriptSegment {
  id: string;
  sentenceIndex: number;
  startMs: number;
  endMs: number;
  /** Refined acoustic playback stop boundary in ms (original endMs is preserved for display/transcript) */
  playbackEndMs?: number;
  boundaryDetectionMethod?: BoundaryDetectionMethod;
  /** Alignment confidence score in [0, 1] */
  confidence?: number;
  /** Flagged true when acoustic alignment is uncertain and benefits from manual review */
  needsReview?: boolean;
  speaker?: string;
  /** Future Custom Practice compatibility flag */
  isCustomSegment?: boolean;
  text: string;
  difficulty?: LessonDifficulty;
}

/**
 * Video Lesson definition
 */
export interface VideoLesson {
  id: string;
  title: string;
  contentTitle?: string;
  sceneTitle?: string;
  description: string;
  category: VideoLessonCategory;
  difficulty: LessonDifficulty;
  releaseYear?: number;
  sourceType?: 'video' | 'youtube';
  youtubeVideoId?: string;
  videoUrl: string;
  durationMs: number;
  segments: TranscriptSegment[];
  /** Preserved original full recognized transcript text before segment splitting */
  rawTranscript?: string;
  clipStartMs?: number;
  clipEndMs?: number;
  estimatedMinutes?: number;
  sourceVideoUrl?: string;
  license?: string;
  licenseStatus?: LicenseStatus;
  animeTitle?: string;
  animeTheme?: AnimeThemeTag;
  audioLanguage?: AudioLanguage;
  transcriptLanguage?: TranscriptLanguage;
  thumbnailUrl?: string;
  sourceUrl?: string;
  isUserUpload?: boolean;
  /** Ownership token returned by backend on upload for authorized DELETE cleanup */
  deleteToken?: string;
  /** True once segments have passed acoustic phrase splitting & boundary alignment */
  boundaryAligned?: boolean;
}

/**
 * Video playback and synchronization settings
 */
export interface VideoSyncSettings {
  /** If true, video pauses at endMs of the sentence until the user completes typing */
  autoPauseAtSentenceEnd: boolean;
  /** Video playback rate: 0.75x, 1.0x, 1.25x, 1.5x */
  playbackSpeed: 0.75 | 1.0 | 1.25 | 1.5;
  /** If true, active sentence replays automatically when it reaches endMs */
  loopCurrentSentence: boolean;
}

/**
 * Video player real-time playback state
 */
export interface VideoSyncState {
  isPlaying: boolean;
  currentTimeMs: number;
  activeSegmentIndex: number;
  playbackSpeed: number;
  isBuffering: boolean;
  durationMs: number;
}

export type SentenceCompletionStatus =
  | 'exact'
  | 'completed-with-errors'
  | 'skipped';

/**
 * Individual sentence result within a completed or in-progress session
 */
export interface SentenceSessionResult {
  segmentId: string;
  sentenceIndex: number;
  targetText: string;
  typedText: string;
  metrics: TypingMetrics;
  replayCount: number;
  missingWords?: string[];
  extraWords?: string[];
  completionStatus?: SentenceCompletionStatus;
}

/**
 * Post-session performance diagnostic report
 */
export interface LessonSessionReport {
  lessonId: string;
  lessonTitle: string;
  difficulty: LessonDifficulty;
  practiceMode: PracticeMode;
  overallMetrics: TypingMetrics;
  sentenceResults: SentenceSessionResult[];
  totalSentences?: number;
  totalReplays: number;
  xpEarned: number;
  completedAt: string;
}
