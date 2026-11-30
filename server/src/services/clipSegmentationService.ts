/**
 * VocaLearn — Backend Clip Segmentation Service
 * Groups timestamped speech recognition segments into dialogue-dense clips (60–180 seconds).
 */

import type { SubtitleSegment } from './speechToTextService';

export interface GeneratedClipLesson {
  id: string;
  title: string;
  clipStartMs: number;
  clipEndMs: number;
  durationMs: number;
  estimatedMinutes: number;
  segments: SubtitleSegment[];
}

function createSnippetTitle(text: string): string {
  const words = text
    .replace(/[.,/#!$%^&*;:{}=\-_`~()?"'’]/g, '')
    .trim()
    .split(/\s+/)
    .slice(0, 5);
  const phrase = words.join(' ');
  return phrase ? phrase.charAt(0).toUpperCase() + phrase.slice(1) : 'Dialogue Clip';
}

export class ClipSegmentationService {
  /**
   * Clusters timestamped segments into 60–180 second dialogue-rich clips.
   */
  public generateClips(
    segments: SubtitleSegment[],
    totalDurationMs: number,
    baseTitle: string,
    minDurationMs = 50000,
    maxDurationMs = 180000,
    minSentences = 3
  ): GeneratedClipLesson[] {
    if (!segments || segments.length === 0) {
      return [];
    }

    const cleanSegments = segments.filter(
      (s) => s.text.trim().length > 3 && !/^\[.+\]$/.test(s.text.trim())
    );

    if (cleanSegments.length === 0) {
      return [];
    }

    const clips: GeneratedClipLesson[] = [];
    let currentGroup: SubtitleSegment[] = [];
    let clipStartMs = Math.max(0, cleanSegments[0].startMs - 500);

    for (let i = 0; i < cleanSegments.length; i++) {
      const seg = cleanSegments[i];
      const prevSeg = currentGroup[currentGroup.length - 1];

      const hasLongSilence = prevSeg && seg.startMs - prevSeg.endMs > 25000;
      const currentDurationMs = seg.endMs - clipStartMs;

      const shouldClose =
        (currentDurationMs >= minDurationMs &&
          currentGroup.length >= minSentences &&
          (hasLongSilence || currentDurationMs >= 80000)) ||
        currentDurationMs >= maxDurationMs;

      if (shouldClose && currentGroup.length >= minSentences) {
        const lastSeg = currentGroup[currentGroup.length - 1];
        const clipEndMs = Math.min(totalDurationMs || lastSeg.endMs + 500, lastSeg.endMs + 500);
        const clipIndex = clips.length;

        const snippet = createSnippetTitle(currentGroup[0].text);
        const clipTitle = `${baseTitle} — Part ${clipIndex + 1}: ${snippet}`;

        clips.push({
          id: `clip-${clipIndex + 1}`,
          title: clipTitle,
          clipStartMs,
          clipEndMs,
          durationMs: clipEndMs - clipStartMs,
          estimatedMinutes: Math.max(1, Math.ceil((clipEndMs - clipStartMs) / 60000)),
          segments: currentGroup.map((s, idx) => ({
            ...s,
            sentenceIndex: idx,
          })),
        });

        currentGroup = [seg];
        clipStartMs = Math.max(0, seg.startMs - 500);
      } else {
        currentGroup.push(seg);
      }
    }

    // Handle trailing group
    if (currentGroup.length > 0) {
      const lastSeg = currentGroup[currentGroup.length - 1];
      const clipEndMs = Math.min(totalDurationMs || lastSeg.endMs + 500, lastSeg.endMs + 500);
      const duration = clipEndMs - clipStartMs;

      if (currentGroup.length >= minSentences || (duration >= 30000 && currentGroup.length >= 2)) {
        const clipIndex = clips.length;
        const snippet = createSnippetTitle(currentGroup[0].text);
        const clipTitle =
          clips.length > 0
            ? `${baseTitle} — Part ${clipIndex + 1}: ${snippet}`
            : `${baseTitle}: ${snippet}`;

        clips.push({
          id: `clip-${clipIndex + 1}`,
          title: clipTitle,
          clipStartMs,
          clipEndMs,
          durationMs: duration,
          estimatedMinutes: Math.max(1, Math.ceil(duration / 60000)),
          segments: currentGroup.map((s, idx) => ({
            ...s,
            sentenceIndex: idx,
          })),
        });
      } else if (clips.length > 0) {
        const prevClip = clips[clips.length - 1];
        prevClip.segments = [...prevClip.segments, ...currentGroup].map((s, idx) => ({
          ...s,
          sentenceIndex: idx,
        }));
        prevClip.clipEndMs = clipEndMs;
        prevClip.durationMs = clipEndMs - prevClip.clipStartMs;
        prevClip.estimatedMinutes = Math.max(1, Math.ceil(prevClip.durationMs / 60000));
      }
    }

    return clips;
  }
}

export const clipSegmentationService = new ClipSegmentationService();
