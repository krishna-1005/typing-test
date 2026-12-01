/**
 * VocaLearn — Popular Anime Dialogue Lessons & Discovery Catalog
 *
 * IMPORTANT LICENSING POLICY:
 * Popular anime series (Naruto, One Piece, Demon Slayer, Jujutsu Kaisen,
 * Solo Leveling, Attack on Titan, Death Note, Spy x Family, etc.) are
 * copyrighted works owned by their respective studios and rights holders.
 *
 * VocaLearn NEVER scrapes unauthorized anime streaming sites, bundles
 * pirated footage, bypasses DRM, or creates fake/unplayable lesson cards.
 */

import type { AnimeThemeTag, VideoLesson } from '../types';

export interface AnimeSeriesDiscovery {
  title: string;
  releaseYear: number;
  themes: AnimeThemeTag[];
  description: string;
  authorizedSourceLabel: string;
  authorizedSourceUrl: string;
  licenseStatusLabel: string;
}

export const ANIME_THEME_LABELS: Record<AnimeThemeTag, string> = {
  'character-conversations': 'Character Conversations',
  'iconic-speeches': 'Iconic Speeches',
  'emotional-dialogues': 'Emotional Dialogues',
  'motivational-speeches': 'Motivational Speeches',
  'everyday-conversations': 'Everyday Conversations',
};

/**
 * Discovery catalog of popular anime series and dialogue styles.
 * Links learners strictly to official authorized platforms (never redistributing footage).
 */
export const POPULAR_ANIME_SERIES: AnimeSeriesDiscovery[] = [
  {
    title: 'Solo Leveling',
    releaseYear: 2024,
    themes: ['motivational-speeches', 'character-conversations'],
    description: 'Modern English-dubbed dialogues on determination and tactical planning (2024–2025).',
    authorizedSourceLabel: 'Crunchyroll',
    authorizedSourceUrl: 'https://www.crunchyroll.com/series/GDKHZEJ0K/solo-leveling',
    licenseStatusLabel: 'Studio Copyright · Authorized Clip / Upload Required',
  },
  {
    title: 'Jujutsu Kaisen',
    releaseYear: 2023,
    themes: ['character-conversations', 'iconic-speeches'],
    description: 'Sharp banter, mentorship conversations, and intense ideological debates.',
    authorizedSourceLabel: 'Crunchyroll',
    authorizedSourceUrl: 'https://www.crunchyroll.com/series/GRDV0019R/jujutsu-kaisen',
    licenseStatusLabel: 'Studio Copyright · Authorized Clip / Upload Required',
  },
  {
    title: 'Demon Slayer',
    releaseYear: 2024,
    themes: ['emotional-dialogues', 'motivational-speeches'],
    description: 'Compassionate conversations, training scenes, and resolve in difficult moments.',
    authorizedSourceLabel: 'Crunchyroll',
    authorizedSourceUrl: 'https://www.crunchyroll.com/series/GY5P48XEY/demon-slayer-kimetsu-no-yaiba',
    licenseStatusLabel: 'Studio Copyright · Authorized Clip / Upload Required',
  },
  {
    title: 'Spy x Family',
    releaseYear: 2023,
    themes: ['everyday-conversations', 'character-conversations'],
    description: 'Warm family conversations and witty everyday English-dub dialogue.',
    authorizedSourceLabel: 'Crunchyroll',
    authorizedSourceUrl: 'https://www.crunchyroll.com/series/G4PH0WXVJ/spy-x-family',
    licenseStatusLabel: 'Studio Copyright · Authorized Clip / Upload Required',
  },
  {
    title: 'One Piece',
    releaseYear: 2024,
    themes: ['iconic-speeches', 'character-conversations'],
    description: 'Crew camaraderie, heartfelt promises, and memorable character speeches.',
    authorizedSourceLabel: 'Crunchyroll',
    authorizedSourceUrl: 'https://www.crunchyroll.com/series/GRMG8ZQZR/one-piece',
    licenseStatusLabel: 'Studio Copyright · Authorized Clip / Upload Required',
  },
  {
    title: 'Attack on Titan',
    releaseYear: 2023,
    themes: ['iconic-speeches', 'emotional-dialogues'],
    description: 'High-stakes briefings and deeply emotional final-season conversations.',
    authorizedSourceLabel: 'Crunchyroll',
    authorizedSourceUrl: 'https://www.crunchyroll.com/series/GR751KNZY/attack-on-titan',
    licenseStatusLabel: 'Studio Copyright · Authorized Clip / Upload Required',
  },
  {
    title: 'Naruto',
    releaseYear: 2007,
    themes: ['motivational-speeches', 'emotional-dialogues'],
    description: 'Determined speeches and heartfelt exchanges between comrades.',
    authorizedSourceLabel: 'Crunchyroll',
    authorizedSourceUrl: 'https://www.crunchyroll.com/series/GY9PJ5KWR/naruto',
    licenseStatusLabel: 'Studio Copyright · Authorized Clip / Upload Required',
  },
  {
    title: 'Death Note',
    releaseYear: 2006,
    themes: ['character-conversations', 'iconic-speeches'],
    description: 'Articulate deductive reasoning and psychological dialogue.',
    authorizedSourceLabel: 'VIZ Official',
    authorizedSourceUrl: 'https://www.viz.com/death-note',
    licenseStatusLabel: 'Studio Copyright · Authorized Clip / Upload Required',
  },
];

export const animeLessons: VideoLesson[] = [];

export function getAnimeLessonById(id: string): VideoLesson | undefined {
  return animeLessons.find((lesson) => lesson.id === id);
}

export function getAllAnimeLessons(): VideoLesson[] {
  return animeLessons;
}
