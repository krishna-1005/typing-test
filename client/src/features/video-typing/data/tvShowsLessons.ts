/**
 * VocaLearn — Popular TV Shows (2022–2026) Lessons & Discovery Catalog
 *
 * IMPORTANT LICENSING POLICY:
 * Commercial TV series from 2022–2026 are copyrighted works owned by
 * their respective networks and streaming platforms. VocaLearn never
 * bundles unauthorized episodes or scrapes streaming sites.
 */

import type { VideoLesson } from '../types';
import type { MediaDiscoveryItem } from './recentMoviesLessons';

export const POPULAR_TV_SHOWS_DISCOVERY: MediaDiscoveryItem[] = [
  {
    id: 'tv-the-bear-2022',
    contentTitle: 'The Bear',
    focusStyle: 'High-Energy Character Discussions',
    releaseYear: 2022,
    description: 'Rapid everyday dialogue and candid kitchen conversations (2022–2025).',
    recommendedDifficulty: 'advanced',
    authorizedSourceLabel: 'FX / Hulu Official',
    authorizedSourceUrl: 'https://www.fxnetworks.com/shows/the-bear',
    licenseStatusLabel: 'Network Copyright · Authorized Clip / Upload Required',
  },
  {
    id: 'tv-severance-2022',
    contentTitle: 'Severance',
    focusStyle: 'Office Conversations & Mystery Dialogue',
    releaseYear: 2025,
    description: 'Deliberate, crisp workplace dialogues ideal for careful listening (S1–S2).',
    recommendedDifficulty: 'intermediate',
    authorizedSourceLabel: 'Apple TV+ Official',
    authorizedSourceUrl: 'https://tv.apple.com/show/severance/umc.cmc.1srk2goyh2q2zdxcx605w8vtx',
    licenseStatusLabel: 'Platform Copyright · Authorized Clip / Upload Required',
  },
  {
    id: 'tv-the-last-of-us-2023',
    contentTitle: 'The Last of Us',
    focusStyle: 'Emotional Character Conversations',
    releaseYear: 2023,
    description: 'Intimate, grounded spoken exchanges focused on trust and survival.',
    recommendedDifficulty: 'intermediate',
    authorizedSourceLabel: 'HBO / Max Official',
    authorizedSourceUrl: 'https://www.hbo.com/the-last-of-us',
    licenseStatusLabel: 'Network Copyright · Authorized Clip / Upload Required',
  },
  {
    id: 'tv-wednesday-2022',
    contentTitle: 'Wednesday',
    focusStyle: 'Witty Character Dialogues',
    releaseYear: 2022,
    description: 'Clear, deadpan English enunciation and sharp conversational banter.',
    recommendedDifficulty: 'beginner',
    authorizedSourceLabel: 'Netflix Official',
    authorizedSourceUrl: 'https://www.netflix.com/title/81231974',
    licenseStatusLabel: 'Platform Copyright · Authorized Clip / Upload Required',
  },
  {
    id: 'tv-abbott-elementary-2022',
    contentTitle: 'Abbott Elementary',
    focusStyle: 'Mockumentary Interviews & Conversations',
    releaseYear: 2024,
    description: 'Natural everyday American English and interview-style commentary.',
    recommendedDifficulty: 'beginner',
    authorizedSourceLabel: 'ABC / Hulu Official',
    authorizedSourceUrl: 'https://abc.com/show/1d1261ba-f622-46c0-97a7-e052e2b6b376',
    licenseStatusLabel: 'Network Copyright · Authorized Clip / Upload Required',
  },
  {
    id: 'tv-shogun-2024',
    contentTitle: 'Shōgun',
    focusStyle: 'Diplomatic Discussions & Monologues',
    releaseYear: 2024,
    description: 'Measured, formal dialogue scenes requiring precision typing.',
    recommendedDifficulty: 'advanced',
    authorizedSourceLabel: 'FX / Hulu Official',
    authorizedSourceUrl: 'https://www.fxnetworks.com/shows/shogun',
    licenseStatusLabel: 'Network Copyright · Authorized Clip / Upload Required',
  },
];

export const tvShowsLessons: VideoLesson[] = [];

