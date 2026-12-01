import { describe, it, expect } from 'vitest';
import {
  animeLessons,
  getAllAnimeLessons,
  getAnimeLessonById,
  POPULAR_ANIME_SERIES,
} from '../data/animeLessons';
import {
  defaultLessons,
  filterLessons,
  getLessonsByCategory,
} from '../data/lessonRegistry';
import type { VideoLesson } from '../types';

describe('Anime Lessons & Modern Category Registry Suite', () => {
  it('provides discovery catalog for popular anime including modern series with authorized links only', () => {
    const titles = POPULAR_ANIME_SERIES.map((s) => s.title);
    expect(titles).toContain('Naruto');
    expect(titles).toContain('One Piece');
    expect(titles).toContain('Demon Slayer');
    expect(titles).toContain('Jujutsu Kaisen');
    expect(titles).toContain('Solo Leveling');
    expect(titles).toContain('Attack on Titan');
    expect(titles).toContain('Death Note');
    expect(titles).toContain('Spy x Family');

    for (const series of POPULAR_ANIME_SERIES) {
      expect(series.themes.length).toBeGreaterThanOrEqual(1);
      expect(series.authorizedSourceUrl).toMatch(/^https:\/\//);
      expect(series.licenseStatusLabel).toBeTruthy();
    }
  });

  it('validates any bundled animeLessons strictly for category, license, and transcript integrity', () => {
    expect(getAllAnimeLessons()).toEqual(animeLessons);

    for (const lesson of animeLessons) {
      expect(lesson.category).toBe('anime');
      expect(lesson.license).toBeTruthy();
      expect(lesson.audioLanguage).toMatch(/^(en|en-dub|ja)$/);
      expect(lesson.segments.length).toBeGreaterThanOrEqual(1);
      expect(getAnimeLessonById(lesson.id)).toEqual(lesson);
    }
  });

  it('separates Recent Movies, TV Shows, Anime, and Uploads cleanly in lessonRegistry', () => {
    const all = getLessonsByCategory('all');
    const recentMovies = getLessonsByCategory('recent-movies');
    const tvShows = getLessonsByCategory('tv-shows');
    const anime = getLessonsByCategory('anime');
    const uploads = getLessonsByCategory('uploads');

    expect(all.length).toBe(defaultLessons.length);
    expect(recentMovies.every((l) => l.category === 'recent-movies')).toBe(true);
    expect(tvShows.every((l) => l.category === 'tv-shows')).toBe(true);
    expect(anime.every((l) => l.category === 'anime')).toBe(true);
    expect(uploads).toHaveLength(0);
  });

  it('includes user-uploaded modern clips across category, all, and uploads tabs and filters accurately', () => {
    const uploadedAnimeClip: VideoLesson = {
      id: 'upload-anime-test',
      title: 'Solo Leveling — Determination Dialogue',
      contentTitle: 'Solo Leveling',
      sceneTitle: 'Determination Dialogue',
      releaseYear: 2024,
      description: 'Authorized user upload clip for listening practice',
      category: 'anime',
      animeTitle: 'Solo Leveling',
      animeTheme: 'motivational-speeches',
      difficulty: 'intermediate',
      audioLanguage: 'en-dub',
      transcriptLanguage: 'en',
      videoUrl: '/api/videos/sample.mp4',
      durationMs: 75000,
      isUserUpload: true,
      license: 'User Uploaded',
      segments: [
        {
          id: 'seg-0',
          sentenceIndex: 0,
          startMs: 500,
          endMs: 4500,
          text: 'Every challenge starts with taking one step forward.',
        },
      ],
    };

    const uploadedMovieClip: VideoLesson = {
      id: 'upload-movie-test',
      title: 'Holdovers — Library Conversation',
      contentTitle: 'The Holdovers',
      sceneTitle: 'Library Conversation',
      releaseYear: 2023,
      description: 'Authorized user upload clip for listening practice',
      category: 'recent-movies',
      difficulty: 'beginner',
      audioLanguage: 'en',
      transcriptLanguage: 'en',
      videoUrl: '/api/videos/movie.mp4',
      durationMs: 65000,
      isUserUpload: true,
      license: 'User Uploaded',
      segments: [
        {
          id: 'mseg-0',
          sentenceIndex: 0,
          startMs: 1000,
          endMs: 5000,
          text: 'History is not simply the study of the past.',
        },
      ],
    };

    const uploadedList = [uploadedAnimeClip, uploadedMovieClip];

    expect(getLessonsByCategory('anime', uploadedList).map((l) => l.id)).toEqual([
      'upload-anime-test',
    ]);
    expect(getLessonsByCategory('recent-movies', uploadedList).map((l) => l.id)).toEqual([
      'upload-movie-test',
    ]);
    expect(getLessonsByCategory('tv-shows', uploadedList)).toHaveLength(0);
    expect(getLessonsByCategory('uploads', uploadedList)).toHaveLength(2);

    expect(
      filterLessons(getLessonsByCategory('anime', uploadedList), {
        difficulty: 'intermediate',
        duration: 'medium',
        audioLanguage: 'en-dub',
        animeTitle: 'Solo Leveling',
        animeTheme: 'motivational-speeches',
      })
    ).toHaveLength(1);

    expect(
      filterLessons(getLessonsByCategory('anime', uploadedList), {
        audioLanguage: 'ja',
      })
    ).toHaveLength(0);
  });
});
