/**
 * VocaLearn — Unified Video Lesson Registry & Filter Helpers
 * Combines authorized Recent Movies, Popular TV Shows, Anime clips, and User Uploads.
 */

import type {
  AudioLanguage,
  AnimeThemeTag,
  LessonDifficulty,
  VideoLesson,
} from '../types';
import { recentMoviesLessons } from './recentMoviesLessons';
import { tvShowsLessons } from './tvShowsLessons';
import { animeLessons } from './animeLessons';

export type LibraryTabCategory =
  | 'all'
  | 'recent-movies'
  | 'tv-shows'
  | 'anime'
  | 'uploads';

export type DurationFilter = 'all' | 'short' | 'medium' | 'long';

export interface LessonFilterCriteria {
  category?: LibraryTabCategory;
  difficulty?: LessonDifficulty | 'all';
  duration?: DurationFilter;
  audioLanguage?: AudioLanguage | 'all';
  animeTitle?: string;
  animeTheme?: AnimeThemeTag | 'all';
}

export const defaultLessons: VideoLesson[] = [
  ...recentMoviesLessons,
  ...tvShowsLessons,
  ...animeLessons,
];

export function getLessonsByCategory(
  category: LibraryTabCategory,
  uploadedLessons: VideoLesson[] = []
): VideoLesson[] {
  const combined = [...uploadedLessons, ...defaultLessons];

  if (category === 'all') {
    return combined;
  }

  if (category === 'uploads') {
    return combined.filter(
      (lesson) => lesson.isUserUpload || lesson.category === 'user-upload'
    );
  }

  return combined.filter((lesson) => lesson.category === category);
}

export function matchesDurationFilter(
  durationMs: number,
  durationFilter: DurationFilter
): boolean {
  if (durationFilter === 'all') return true;
  const seconds = durationMs / 1000;
  if (durationFilter === 'short') return seconds <= 65;
  if (durationFilter === 'medium') return seconds > 65 && seconds <= 120;
  return seconds > 120;
}

export function filterLessons(
  lessons: VideoLesson[],
  criteria: LessonFilterCriteria
): VideoLesson[] {
  const {
    difficulty = 'all',
    duration = 'all',
    audioLanguage = 'all',
    animeTitle = '',
    animeTheme = 'all',
  } = criteria;

  return lessons.filter((lesson) => {
    if (difficulty !== 'all' && lesson.difficulty !== difficulty) {
      return false;
    }

    if (!matchesDurationFilter(lesson.durationMs, duration)) {
      return false;
    }

    if (audioLanguage !== 'all') {
      const lessonAudio = lesson.audioLanguage || 'en';
      if (lessonAudio !== audioLanguage) {
        return false;
      }
    }

    if (animeTitle && lesson.animeTitle) {
      if (lesson.animeTitle.toLowerCase() !== animeTitle.toLowerCase()) {
        return false;
      }
    } else if (animeTitle && !lesson.animeTitle) {
      return false;
    }

    if (animeTheme !== 'all' && lesson.animeTheme !== animeTheme) {
      return false;
    }

    return true;
  });
}
