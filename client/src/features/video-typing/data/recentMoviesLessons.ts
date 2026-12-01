/**
 * VocaLearn — Recent Movies (2022–2026) Lessons & Discovery Catalog
 *
 * IMPORTANT LICENSING POLICY:
 * Commercial studio movies from 2022–2026 are copyrighted works owned by
 * their respective studios and distributors. VocaLearn never scrapes
 * unauthorized streaming sites, bypasses DRM, or bundles pirated clips.
 *
 * `recentMoviesLessons` contains only verified, legally licensed/authorized
 * playable lessons. Currently empty until licensed studio clips or API access
 * are connected; learners can discover modern films via official links or
 * upload authorized personal clips.
 */

import type { VideoLesson } from '../types';

export interface MediaDiscoveryItem {
  id: string;
  contentTitle: string;
  focusStyle: string;
  releaseYear: number;
  description: string;
  recommendedDifficulty: 'beginner' | 'intermediate' | 'advanced';
  authorizedSourceLabel: string;
  authorizedSourceUrl: string;
  licenseStatusLabel: string;
}

export const RECENT_MOVIES_DISCOVERY: MediaDiscoveryItem[] = [
  {
    id: 'movie-oppenheimer-2023',
    contentTitle: 'Oppenheimer',
    focusStyle: 'Character Discussions & Hearings',
    releaseYear: 2023,
    description: 'Sharp, fast-paced spoken debates and conversational exchanges.',
    recommendedDifficulty: 'advanced',
    authorizedSourceLabel: 'Universal Pictures / Official Streaming',
    authorizedSourceUrl: 'https://www.uphe.com/movies/oppenheimer',
    licenseStatusLabel: 'Studio Copyright · Authorized Clip / Upload Required',
  },
  {
    id: 'movie-everything-everywhere-2022',
    contentTitle: 'Everything Everywhere All at Once',
    focusStyle: 'Emotional Dialogues',
    releaseYear: 2022,
    description: 'Heartfelt family conversations and reflective monologues.',
    recommendedDifficulty: 'intermediate',
    authorizedSourceLabel: 'A24 Official',
    authorizedSourceUrl: 'https://a24films.com/films/everything-everywhere-all-at-once',
    licenseStatusLabel: 'Studio Copyright · Authorized Clip / Upload Required',
  },
  {
    id: 'movie-the-holdovers-2023',
    contentTitle: 'The Holdovers',
    focusStyle: 'Everyday Conversations & Mentorship',
    releaseYear: 2023,
    description: 'Articulate, dialogue-driven exchanges with clear spoken pacing.',
    recommendedDifficulty: 'intermediate',
    authorizedSourceLabel: 'Focus Features Official',
    authorizedSourceUrl: 'https://www.focusfeatures.com/the-holdovers',
    licenseStatusLabel: 'Studio Copyright · Authorized Clip / Upload Required',
  },
  {
    id: 'movie-dune-part-two-2024',
    contentTitle: 'Dune: Part Two',
    focusStyle: 'Memorable Speeches & Council Dialogue',
    releaseYear: 2024,
    description: 'Commanding speeches and dramatic one-on-one conversations.',
    recommendedDifficulty: 'advanced',
    authorizedSourceLabel: 'Warner Bros. Official',
    authorizedSourceUrl: 'https://www.warnerbros.com/movies/dune-part-two',
    licenseStatusLabel: 'Studio Copyright · Authorized Clip / Upload Required',
  },
  {
    id: 'movie-inside-out-2-2024',
    contentTitle: 'Inside Out 2',
    focusStyle: 'Everyday Conversations',
    releaseYear: 2024,
    description: 'Clear voice-acted dialogue ideal for intermediate listening practice.',
    recommendedDifficulty: 'beginner',
    authorizedSourceLabel: 'Disney / Pixar Official',
    authorizedSourceUrl: 'https://movies.disney.com/inside-out-2',
    licenseStatusLabel: 'Studio Copyright · Authorized Clip / Upload Required',
  },
  {
    id: 'movie-wicked-2024',
    contentTitle: 'Wicked',
    focusStyle: 'Character Conversations',
    releaseYear: 2024,
    description: 'Expressive spoken scenes between contrasting personalities.',
    recommendedDifficulty: 'intermediate',
    authorizedSourceLabel: 'Universal Pictures Official',
    authorizedSourceUrl: 'https://www.uphe.com/movies/wicked',
    licenseStatusLabel: 'Studio Copyright · Authorized Clip / Upload Required',
  },
];

export const recentMoviesLessons: VideoLesson[] = [];

