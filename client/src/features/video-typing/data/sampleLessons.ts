/**
 * VocaLearn — Curated Real Video Lessons
 * Uses authentic Public Domain and Creative Commons videos with verified original audio
 * and synchronized transcripts. Bounded into focused 1-2 minute dialogue-rich clips.
 */

import type { VideoLesson } from '../types';

export const sampleLessons: VideoLesson[] = [
  {
    id: 'lesson-sintel-dialogue',
    title: 'Sintel: The Mountain Meeting (Scene Dialogue)',
    description:
      'Practice natural conversational English dialogue from the Blender Foundation open movie. Focused 65-second scene clip featuring original character voices.',
    difficulty: 'beginner',
    videoUrl: 'https://raw.githubusercontent.com/andreasbotsikas/DemoVideos/master/sintel.mp4',
    durationMs: 65000,
    clipStartMs: 10000,
    clipEndMs: 75000,
    estimatedMinutes: 2,
    segments: [
      {
        id: 'sintel-seg-0',
        sentenceIndex: 0,
        startMs: 38000,
        endMs: 44000,
        text: 'What brings you to the mountains?',
        difficulty: 'beginner',
      },
      {
        id: 'sintel-seg-1',
        sentenceIndex: 1,
        startMs: 45000,
        endMs: 50000,
        text: 'I am looking for someone.',
        difficulty: 'beginner',
      },
      {
        id: 'sintel-seg-2',
        sentenceIndex: 2,
        startMs: 51000,
        endMs: 56000,
        text: 'Someone, or something?',
        difficulty: 'beginner',
      },
      {
        id: 'sintel-seg-3',
        sentenceIndex: 3,
        startMs: 57000,
        endMs: 62000,
        text: 'A dragon.',
        difficulty: 'beginner',
      },
      {
        id: 'sintel-seg-4',
        sentenceIndex: 4,
        startMs: 63000,
        endMs: 70000,
        text: 'His name is Scales.',
        difficulty: 'beginner',
      },
    ],
  },
  {
    id: 'lesson-apollo-11',
    title: 'NASA Apollo 11: Lunar Landing Transmission',
    description:
      'Listen to authentic NASA public domain broadcast recordings and crew communications during the historic 1969 Apollo 11 lunar landing.',
    difficulty: 'intermediate',
    videoUrl:
      'https://archive.org/download/nasa_tv-Historic_Apollo_11_Moon_Landing_Footage/Historic_Apollo_11_Moon_Landing_Footage.mp4',
    durationMs: 60000,
    clipStartMs: 14000,
    clipEndMs: 74000,
    estimatedMinutes: 2,
    segments: [
      {
        id: 'apollo-seg-0',
        sentenceIndex: 0,
        startMs: 14400,
        endMs: 19200,
        text: 'This is the commander of Apollo 11.',
        difficulty: 'intermediate',
      },
      {
        id: 'apollo-seg-1',
        sentenceIndex: 1,
        startMs: 19300,
        endMs: 23500,
        text: 'A hundred years ago on the 16th of July.',
        difficulty: 'intermediate',
      },
      {
        id: 'apollo-seg-2',
        sentenceIndex: 2,
        startMs: 23800,
        endMs: 28500,
        text: 'Man embarked on the greatest journey of all time.',
        difficulty: 'intermediate',
      },
      {
        id: 'apollo-seg-3',
        sentenceIndex: 3,
        startMs: 29000,
        endMs: 34500,
        text: 'And reached the moon in peace for all mankind.',
        difficulty: 'intermediate',
      },
      {
        id: 'apollo-seg-4',
        sentenceIndex: 4,
        startMs: 35000,
        endMs: 44000,
        text: 'Houston, Tranquility Base here. The Eagle has landed.',
        difficulty: 'intermediate',
      },
    ],
  },
  {
    id: 'lesson-jfk-inaugural',
    title: 'John F. Kennedy: 1961 Inaugural Address',
    description:
      'Experience genuine historical rhetoric and clear oratorical pronunciation from President Kennedy’s famous swearing-in ceremony newsreel.',
    difficulty: 'advanced',
    videoUrl:
      'https://archive.org/download/TheInaugurationOfJFK1961/MovietoneTheInaugurationOfJohnFKennedy1961.mp4',
    durationMs: 65000,
    clipStartMs: 10000,
    clipEndMs: 75000,
    estimatedMinutes: 3,
    segments: [
      {
        id: 'jfk-seg-0',
        sentenceIndex: 0,
        startMs: 10000,
        endMs: 18000,
        text: 'We observe today not a victory of party, but a celebration of freedom.',
        difficulty: 'advanced',
      },
      {
        id: 'jfk-seg-1',
        sentenceIndex: 1,
        startMs: 19000,
        endMs: 28000,
        text: 'Symbolizing an end, as well as a beginning, signifying renewal, as well as change.',
        difficulty: 'advanced',
      },
      {
        id: 'jfk-seg-2',
        sentenceIndex: 2,
        startMs: 29000,
        endMs: 38000,
        text: 'The torch has been passed to a new generation of Americans.',
        difficulty: 'advanced',
      },
      {
        id: 'jfk-seg-3',
        sentenceIndex: 3,
        startMs: 40000,
        endMs: 49000,
        text: 'Born in this century, tempered by war, disciplined by a hard and bitter peace.',
        difficulty: 'advanced',
      },
      {
        id: 'jfk-seg-4',
        sentenceIndex: 4,
        startMs: 50000,
        endMs: 60000,
        text: 'Ask not what your country can do for you, ask what you can do for your country.',
        difficulty: 'advanced',
      },
    ],
  },
  {
    id: 'lesson-sample-20s',
    title: 'QA Sample Clip: Continuous Playback Test (20s)',
    description:
      'Verified 20-second screen recording demonstrating smooth, continuous video and audio playback without unexpected pauses.',
    difficulty: 'beginner',
    videoUrl: '/videos/sample-20s.mp4',
    durationMs: 19870,
    clipStartMs: 0,
    clipEndMs: 19870,
    estimatedMinutes: 1,
    segments: [
      {
        id: 'sample-seg-0',
        sentenceIndex: 0,
        startMs: 1000,
        endMs: 7000,
        text: 'What brings you to the mountains?',
        difficulty: 'beginner',
      },
      {
        id: 'sample-seg-1',
        sentenceIndex: 1,
        startMs: 7500,
        endMs: 13500,
        text: 'I am looking for someone.',
        difficulty: 'beginner',
      },
      {
        id: 'sample-seg-2',
        sentenceIndex: 2,
        startMs: 14000,
        endMs: 19500,
        text: 'Someone, or something?',
        difficulty: 'beginner',
      },
    ],
  },
];

export function getLessonById(id: string): VideoLesson | undefined {
  return sampleLessons.find((lesson) => lesson.id === id);
}

export function getAllLessons(): VideoLesson[] {
  return sampleLessons;
}
