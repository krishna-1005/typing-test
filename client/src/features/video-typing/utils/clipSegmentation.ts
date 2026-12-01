/**
 * VocaLearn — Dialogue-Rich Clip Segmentation Engine
 * Automatically divides long source videos into multiple short, focused video typing lessons:
 * - Minimum duration: ~60 seconds (ideal: 1–3 minutes)
 * - Identifies dialogue-dense clusters and natural conversation boundaries
 * - Avoids cutting off words mid-sentence
 * - Skips long stretches of silence
 * - Preserves exact original video/audio timestamp references
 */

import type {
  TranscriptSegment,
  VideoLesson,
  LessonDifficulty,
  VideoLessonCategory,
} from '../types';

export interface ClipSegmentationOptions {
  sourceLessonId: string;
  baseTitle: string;
  description?: string;
  category?: VideoLessonCategory;
  difficulty: LessonDifficulty;
  videoUrl: string;
  sourceDurationMs: number;
  segments: TranscriptSegment[];
  minDurationMs?: number; // default: 60,000 (60s)
  maxDurationMs?: number; // default: 180,000 (3m)
  minSentences?: number; // default: 3
}

export interface CandidateClip {
  clipIndex: number;
  title: string;
  description: string;
  clipStartMs: number;
  clipEndMs: number;
  durationMs: number;
  segments: TranscriptSegment[];
  estimatedMinutes: number;
}

/**
 * Extracts a concise human-readable phrase from the first sentence for naming the clip
 */
function createClipSnippetTitle(sentenceText: string): string {
  const clean = sentenceText.replace(/[.,/#!$%^&*;:{}=\-_`~()?"'’]/g, '').trim();
  const words = clean.split(/\s+/).slice(0, 5);
  const snippet = words.join(' ');
  return snippet ? snippet.charAt(0).toUpperCase() + snippet.slice(1) : 'Dialogue Clip';
}

/**
 * Automatically groups timestamped transcript segments into dialogue-rich 60–180 second lesson clips.
 */
export function segmentIntoShortLessons(options: ClipSegmentationOptions): VideoLesson[] {
  const {
    sourceLessonId,
    baseTitle,
    description = '',
    category = 'user-upload',
    difficulty,
    videoUrl,
    sourceDurationMs,
    segments,
    minDurationMs = 50000, // 50s-60s minimum
    maxDurationMs = 180000, // 3 minutes maximum
    minSentences = 3,
  } = options;

  if (!segments || segments.length === 0) {
    return [];
  }

  // Filter out any empty segments or non-dialogue tags (like [Music])
  const cleanSegments = segments.filter(
    (s) => s.text.trim().length > 3 && !/^\[.+\]$/.test(s.text.trim())
  );

  if (cleanSegments.length === 0) {
    return [];
  }

  const clips: VideoLesson[] = [];
  let currentGroup: TranscriptSegment[] = [];
  let clipStartMs = Math.max(0, cleanSegments[0].startMs - 500);

  for (let i = 0; i < cleanSegments.length; i++) {
    const seg = cleanSegments[i];
    const prevSeg = currentGroup[currentGroup.length - 1];

    // Detect if there is a long silence gap (> 25 seconds) before this sentence
    const hasLongSilence = prevSeg && seg.startMs - prevSeg.endMs > 25000;
    const currentDurationMs = seg.endMs - clipStartMs;

    // Check if we should close the current group:
    // 1. Current duration reached target and we have enough sentences, OR
    // 2. We hit a long silence break and have enough sentences for a lesson, OR
    // 3. We are approaching the max duration limit (180s)
    const shouldCloseGroup =
      (currentDurationMs >= minDurationMs && currentGroup.length >= minSentences && (hasLongSilence || currentDurationMs >= 80000)) ||
      currentDurationMs >= maxDurationMs;

    if (shouldCloseGroup && currentGroup.length >= minSentences) {
      const lastSeg = currentGroup[currentGroup.length - 1];
      const clipEndMs = Math.min(sourceDurationMs || lastSeg.endMs + 500, lastSeg.endMs + 500);
      const clipIndex = clips.length;

      const snippet = createClipSnippetTitle(currentGroup[0].text);
      const clipTitle = `${baseTitle} — Part ${clipIndex + 1}: ${snippet}`;

      clips.push({
        id: `${sourceLessonId}-clip-${clipIndex + 1}`,
        title: clipTitle,
        description:
          description ||
          `Focused English listening clip (${currentGroup.length} sentences, ${Math.round((clipEndMs - clipStartMs) / 1000)}s duration).`,
        category,
        difficulty,
        videoUrl,
        durationMs: clipEndMs - clipStartMs,
        clipStartMs,
        clipEndMs,
        sourceVideoUrl: videoUrl,
        estimatedMinutes: Math.max(1, Math.ceil((clipEndMs - clipStartMs) / 60000)),
        segments: currentGroup.map((s, idx) => ({
          ...s,
          sentenceIndex: idx,
        })),
      });

      // Start new group
      currentGroup = [seg];
      clipStartMs = Math.max(0, seg.startMs - 500);
    } else {
      currentGroup.push(seg);
    }
  }

  // Handle final remaining group
  if (currentGroup.length > 0) {
    const lastSeg = currentGroup[currentGroup.length - 1];
    const clipEndMs = Math.min(sourceDurationMs || lastSeg.endMs + 500, lastSeg.endMs + 500);
    const duration = clipEndMs - clipStartMs;

    // If final group has at least minSentences or is reasonably long, create a clip
    if (currentGroup.length >= minSentences || (duration >= 30000 && currentGroup.length >= 2)) {
      const clipIndex = clips.length;
      const snippet = createClipSnippetTitle(currentGroup[0].text);
      const clipTitle =
        clips.length > 0
          ? `${baseTitle} — Part ${clipIndex + 1}: ${snippet}`
          : `${baseTitle}: ${snippet}`;

      clips.push({
        id: `${sourceLessonId}-clip-${clipIndex + 1}`,
        title: clipTitle,
        description:
          description ||
          `Focused English listening clip (${currentGroup.length} sentences, ${Math.round(duration / 1000)}s duration).`,
        category,
        difficulty,
        videoUrl,
        durationMs: duration,
        clipStartMs,
        clipEndMs,
        sourceVideoUrl: videoUrl,
        estimatedMinutes: Math.max(1, Math.ceil(duration / 60000)),
        segments: currentGroup.map((s, idx) => ({
          ...s,
          sentenceIndex: idx,
        })),
      });
    } else if (clips.length > 0) {
      // If trailing group is too small (e.g. 1 short sentence), append it to the previous clip
      const prevClip = clips[clips.length - 1];
      prevClip.segments = [...prevClip.segments, ...currentGroup].map((s, idx) => ({
        ...s,
        sentenceIndex: idx,
      }));
      prevClip.clipEndMs = clipEndMs;
      prevClip.durationMs = clipEndMs - (prevClip.clipStartMs || 0);
      prevClip.estimatedMinutes = Math.max(1, Math.ceil(prevClip.durationMs / 60000));
    }
  }

  return clips;
}
