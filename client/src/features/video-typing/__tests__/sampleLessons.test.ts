import { describe, it, expect } from 'vitest';
import { sampleLessons, getLessonById, getAllLessons } from '../data/sampleLessons';
import {
  RECENT_MOVIES_DISCOVERY,
  recentMoviesLessons,
} from '../data/recentMoviesLessons';
import {
  POPULAR_TV_SHOWS_DISCOVERY,
  tvShowsLessons,
} from '../data/tvShowsLessons';

const REMOVED_LEGACY_IDS = [
  'lesson-mind-your-manners',
  'lesson-nina-paley-cinema',
  'lesson-speech-stage-fright',
  'lesson-eleanor-roosevelt-human-rights',
];

describe('Modern Default Video Library Suite', () => {
  it('must not contain any of the four removed legacy archival lessons', () => {
    const all = getAllLessons();
    expect(all).toEqual(sampleLessons);

    for (const legacyId of REMOVED_LEGACY_IDS) {
      expect(getLessonById(legacyId)).toBeUndefined();
      expect(all.some((l) => l.id === legacyId)).toBe(false);
    }
  });

  it('provides 2022–2026 discovery catalogs for Recent Movies and Popular TV Shows with authorized links', () => {
    expect(RECENT_MOVIES_DISCOVERY.length).toBeGreaterThanOrEqual(4);
    expect(POPULAR_TV_SHOWS_DISCOVERY.length).toBeGreaterThanOrEqual(4);

    for (const item of [...RECENT_MOVIES_DISCOVERY, ...POPULAR_TV_SHOWS_DISCOVERY]) {
      expect(item.releaseYear).toBeGreaterThanOrEqual(2022);
      expect(item.releaseYear).toBeLessThanOrEqual(2026);
      expect(item.authorizedSourceUrl).toMatch(/^https:\/\//);
      expect(item.licenseStatusLabel).toBeTruthy();
    }
  });

  it('validates any bundled recentMoviesLessons or tvShowsLessons strictly for licensing and spoken segments', () => {
    for (const lesson of [...recentMoviesLessons, ...tvShowsLessons]) {
      expect(['recent-movies', 'tv-shows']).toContain(lesson.category);
      expect(lesson.license).toBeTruthy();
      expect(lesson.videoUrl).toMatch(/\.(mp4|webm)(\?.*)?$/i);
      expect(lesson.durationMs).toBeGreaterThanOrEqual(60000);
      expect(lesson.durationMs).toBeLessThanOrEqual(180000);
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
});
