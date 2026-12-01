/**
 * VocaLearn — Default Video Lessons Entry Point
 *
 * All legacy pre-2010 educational/public-domain archival lessons
 * ("Mind Your Manners", "Nina Paley Cinema", "Facing Stage Fright",
 * "Eleanor Roosevelt Address") have been permanently removed.
 *
 * VocaLearn strictly hosts only genuinely licensed, authorized, or
 * user-uploaded 2022–2026 clips. No fake or unverified clips are bundled.
 */

import type { VideoLesson } from '../types';
import { recentMoviesLessons } from './recentMoviesLessons';
import { tvShowsLessons } from './tvShowsLessons';
import { animeLessons } from './animeLessons';

export const sampleLessons: VideoLesson[] = [
  ...recentMoviesLessons,
  ...tvShowsLessons,
  ...animeLessons,
];

export function getLessonById(id: string): VideoLesson | undefined {
  return sampleLessons.find((lesson) => lesson.id === id);
}

export function getAllLessons(): VideoLesson[] {
  return sampleLessons;
}
