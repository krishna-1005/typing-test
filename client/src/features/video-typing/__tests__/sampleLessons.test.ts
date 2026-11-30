import { describe, it, expect } from 'vitest';
import { sampleLessons, getLessonById, getAllLessons } from '../data/sampleLessons';

describe('Sample Lessons Data Suite', () => {
  it('should provide curated practice lessons including QA sample', () => {
    expect(sampleLessons).toHaveLength(4);
    expect(getAllLessons()).toHaveLength(4);
  });

  it('should contain beginner, intermediate, and advanced lessons', () => {
    const difficulties = sampleLessons.map((l) => l.difficulty);
    expect(difficulties).toContain('beginner');
    expect(difficulties).toContain('intermediate');
    expect(difficulties).toContain('advanced');
  });

  it('should find lesson by ID correctly', () => {
    const lesson = getLessonById('lesson-sintel-dialogue');
    expect(lesson).toBeDefined();
    expect(lesson?.title).toContain('Sintel');

    const notFound = getLessonById('non-existent-lesson-id');
    expect(notFound).toBeUndefined();
  });

  it('each lesson must have valid video source and non-empty segments', () => {
    for (const lesson of sampleLessons) {
      expect(lesson.id).toBeTruthy();
      expect(lesson.title).toBeTruthy();
      expect(lesson.description).toBeTruthy();
      expect(lesson.videoUrl).toMatch(/\.mp4$/);
      expect(lesson.durationMs).toBeGreaterThan(0);
      expect(lesson.segments.length).toBeGreaterThanOrEqual(3);

      let lastStart = -1;
      lesson.segments.forEach((seg, idx) => {
        expect(seg.id).toBeTruthy();
        expect(seg.sentenceIndex).toBe(idx);
        expect(seg.text.trim().length).toBeGreaterThan(5);
        expect(seg.startMs).toBeGreaterThanOrEqual(0);
        expect(seg.endMs).toBeGreaterThan(seg.startMs);
        expect(seg.startMs).toBeGreaterThanOrEqual(lastStart);
        lastStart = seg.startMs;
      });
    }
  });

  it('each lesson must have valid clip boundaries and estimated practice time', () => {
    for (const lesson of sampleLessons) {
      if (lesson.clipStartMs !== undefined && lesson.clipEndMs !== undefined) {
        expect(lesson.clipEndMs).toBeGreaterThan(lesson.clipStartMs);
        expect(lesson.clipEndMs - lesson.clipStartMs).toBeGreaterThanOrEqual(15000);
      }
      expect(lesson.estimatedMinutes).toBeGreaterThanOrEqual(1);
    }
  });
});
