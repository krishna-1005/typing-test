import { describe, it, expect } from 'vitest';
import { segmentIntoShortLessons } from '../utils/clipSegmentation';
import type { TranscriptSegment } from '../types';

describe('Clip Segmentation Engine', () => {
  const mockLongSegments: TranscriptSegment[] = [
    // Group 1: 0 - 65s (6 sentences)
    { id: 's0', sentenceIndex: 0, startMs: 5000, endMs: 12000, text: 'Welcome to the historical address.' },
    { id: 's1', sentenceIndex: 1, startMs: 14000, endMs: 22000, text: 'We observe today not a victory of party.' },
    { id: 's2', sentenceIndex: 2, startMs: 23000, endMs: 31000, text: 'Signifying renewal as well as change.' },
    { id: 's3', sentenceIndex: 3, startMs: 33000, endMs: 42000, text: 'The torch has been passed to a new generation.' },
    { id: 's4', sentenceIndex: 4, startMs: 44000, endMs: 53000, text: 'Born in this century and tempered by war.' },
    { id: 's5', sentenceIndex: 5, startMs: 55000, endMs: 65000, text: 'Disciplined by a hard and bitter peace.' },

    // Silence gap: 65s to 95s (30 seconds silence)

    // Group 2: 95s - 160s (5 sentences)
    { id: 's6', sentenceIndex: 6, startMs: 95000, endMs: 104000, text: 'Let every nation know whether it wishes us well.' },
    { id: 's7', sentenceIndex: 7, startMs: 106000, endMs: 116000, text: 'That we shall pay any price and bear any burden.' },
    { id: 's8', sentenceIndex: 8, startMs: 118000, endMs: 128000, text: 'Meet any hardship and support any friend.' },
    { id: 's9', sentenceIndex: 9, startMs: 13000, endMs: 142000, text: 'Oppose any foe to assure the survival of liberty.' },
    { id: 's10', sentenceIndex: 10, startMs: 144000, endMs: 158000, text: 'This much we pledge and more to all citizens.' },
  ];

  it('divides a long video into multiple focused clips (60–120s) at natural boundaries', () => {
    const clips = segmentIntoShortLessons({
      sourceLessonId: 'jfk-speech',
      baseTitle: 'President Kennedy Inauguration',
      difficulty: 'advanced',
      videoUrl: 'https://example.com/jfk.mp4',
      sourceDurationMs: 180000,
      segments: mockLongSegments,
      minDurationMs: 50000,
      maxDurationMs: 120000,
      minSentences: 3,
    });

    expect(clips.length).toBeGreaterThanOrEqual(2);

    // Clip 1 verification
    const clip1 = clips[0];
    expect(clip1.id).toBe('jfk-speech-clip-1');
    expect(clip1.clipStartMs).toBe(4500); // 5000 - 500ms padding
    expect(clip1.clipEndMs).toBe(65500); // 65000 + 500ms padding
    expect(clip1.durationMs).toBe(61000); // ~61 seconds
    expect(clip1.segments).toHaveLength(6);
    expect(clip1.title).toContain('Part 1');

    // Clip 2 verification
    const clip2 = clips[1];
    expect(clip2.id).toBe('jfk-speech-clip-2');
    expect(clip2.clipStartMs).toBe(94500);
    expect(clip2.clipEndMs).toBe(158500);
    expect(clip2.durationMs).toBe(64000); // ~64 seconds
    expect(clip2.segments.length).toBeGreaterThanOrEqual(4);
    expect(clip2.title).toContain('Part 2');
  });

  it('handles a short single-dialogue video cleanly without over-splitting', () => {
    const shortSegments: TranscriptSegment[] = [
      { id: 'a0', sentenceIndex: 0, startMs: 2000, endMs: 8000, text: 'First spoken sentence of dialogue.' },
      { id: 'a1', sentenceIndex: 1, startMs: 9000, endMs: 16000, text: 'Second sentence continuing the topic.' },
      { id: 'a2', sentenceIndex: 2, startMs: 17000, endMs: 26000, text: 'Third sentence concluding the thought.' },
    ];

    const clips = segmentIntoShortLessons({
      sourceLessonId: 'short-video',
      baseTitle: 'Short Dialogue',
      difficulty: 'beginner',
      videoUrl: 'https://example.com/short.mp4',
      sourceDurationMs: 30000,
      segments: shortSegments,
    });

    expect(clips).toHaveLength(1);
    expect(clips[0].segments).toHaveLength(3);
    expect(clips[0].durationMs).toBeGreaterThan(20000);
  });

  it('skips non-speech noise tags like [Music] or empty lines', () => {
    const segmentsWithNoise: TranscriptSegment[] = [
      { id: 'n0', sentenceIndex: 0, startMs: 1000, endMs: 4000, text: '[Music playing]' },
      { id: 'n1', sentenceIndex: 1, startMs: 5000, endMs: 12000, text: 'Real speech sentence begins right here.' },
      { id: 'n2', sentenceIndex: 2, startMs: 13000, endMs: 20000, text: 'Second real sentence with valuable vocabulary.' },
      { id: 'n3', sentenceIndex: 3, startMs: 21000, endMs: 30000, text: 'Third sentence closing out the exercise.' },
    ];

    const clips = segmentIntoShortLessons({
      sourceLessonId: 'noise-test',
      baseTitle: 'Filtered Lesson',
      difficulty: 'intermediate',
      videoUrl: 'https://example.com/test.mp4',
      sourceDurationMs: 35000,
      segments: segmentsWithNoise,
    });

    expect(clips).toHaveLength(1);
    expect(clips[0].segments.map((s) => s.text)).not.toContain('[Music playing]');
    expect(clips[0].segments).toHaveLength(3);
  });
});
