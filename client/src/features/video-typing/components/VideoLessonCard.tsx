/**
 * VocaLearn — VideoLessonCard Component
 * Displays curated and uploaded video lessons with content title, scene title,
 * release year, thumbnail (when available), duration, difficulty, language, and status.
 */

import React from 'react';
import {
  Play,
  Clock,
  Languages,
  CheckCircle2,
  ExternalLink,
  Sparkles,
  Clapperboard,
  Tv,
  Upload,
  ShieldCheck,
  Calendar,
  Trash2,
} from 'lucide-react';
import type { AudioLanguage, VideoLesson, VideoLessonCategory } from '../types';
import { ANIME_THEME_LABELS } from '../data/animeLessons';
import { extractYouTubeVideoId } from '../utils/youtube';
import { isUserOwnedUploadedLesson } from '../utils/lessonLibrary';

export interface VideoLessonCardProps {
  lesson: VideoLesson;
  isCompleted?: boolean;
  onSelect: (lesson: VideoLesson) => void;
  onDelete?: (lesson: VideoLesson) => void;
}

function formatClipDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes > 0) {
    return `${minutes}m ${seconds.toString().padStart(2, '0')}s`;
  }
  return `${seconds}s`;
}

function formatAudioLanguageLabel(lang?: AudioLanguage): string {
  switch (lang) {
    case 'ja':
      return 'Japanese Audio';
    case 'en-dub':
      return 'English Dub';
    case 'en':
    default:
      return 'English Audio';
  }
}

function getCategoryBadge(category: VideoLessonCategory) {
  switch (category) {
    case 'anime':
      return {
        label: 'Anime',
        icon: Sparkles,
        className:
          'bg-brand-500/15 text-brand-300 border-brand-400/25',
        bannerGradient: 'from-[#171226] via-[#111118] to-[#09090d]',
      };
    case 'tv-shows':
      return {
        label: 'TV Show',
        icon: Tv,
        className:
          'bg-amber-500/15 text-amber-300 border-amber-400/25',
        bannerGradient: 'from-[#1d1812] via-[#121218] to-[#09090d]',
      };
    case 'recent-movies':
      return {
        label: 'Recent Movie',
        icon: Clapperboard,
        className:
          'bg-white/10 text-zinc-200 border-white/15',
        bannerGradient: 'from-[#181622] via-[#111116] to-[#09090d]',
      };
    case 'user-upload':
    default:
      return {
        label: 'My Upload',
        icon: Upload,
        className:
          'bg-sky-500/15 text-sky-300 border-sky-400/25',
        bannerGradient: 'from-[#111924] via-[#101016] to-[#09090d]',
      };
  }
}

export const VideoLessonCard: React.FC<VideoLessonCardProps> = ({
  lesson,
  isCompleted = false,
  onSelect,
  onDelete,
}) => {
  const difficultyColors = {
    beginner:
      'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
    intermediate:
      'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20',
    advanced:
      'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20',
    expert:
      'bg-brand-500/10 text-brand-700 dark:text-brand-300 border-brand-500/20',
  }[lesson.difficulty];

  const estMins =
    lesson.estimatedMinutes || Math.max(1, Math.ceil(lesson.durationMs / 60000));

  const categoryMeta = getCategoryBadge(lesson.category);
  const CategoryIcon = categoryMeta.icon;

  const displayContentTitle =
    lesson.contentTitle || lesson.animeTitle || lesson.title;
  const displaySceneTitle = lesson.sceneTitle || lesson.title;
  const showSeparateSceneTitle =
    displaySceneTitle.toLowerCase() !== displayContentTitle.toLowerCase();

  const audioLabel = formatAudioLanguageLabel(lesson.audioLanguage);
  const transcriptLabel =
    lesson.transcriptLanguage === 'ja' ? 'Japanese Transcript' : 'English Transcript';
  const isPlayable = Boolean(
    lesson.videoUrl || lesson.youtubeVideoId || extractYouTubeVideoId(lesson.videoUrl)
  );

  return (
    <div className="bg-white dark:bg-surface-cardDark rounded-2xl overflow-hidden border border-zinc-200/80 dark:border-white/[0.08] shadow-studio dark:shadow-studio-dark hover:border-brand-500/40 dark:hover:border-brand-400/40 transition-all duration-200 flex flex-col justify-between group">
      {/* Visual Header */}
      {lesson.thumbnailUrl ? (
        <div className="relative aspect-video w-full bg-[#09090d] overflow-hidden">
          <img
            src={lesson.thumbnailUrl}
            alt={displayContentTitle}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
          <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-white">
            <span className="text-xs font-semibold tracking-wide uppercase opacity-95">
              {displayContentTitle}
            </span>
            {lesson.releaseYear && (
              <span className="px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-sm border border-white/10 text-[11px] font-mono tabular-nums">
                {lesson.releaseYear}
              </span>
            )}
          </div>
        </div>
      ) : (
        <div
          className={`relative h-28 w-full bg-gradient-to-br ${categoryMeta.bannerGradient} p-4 flex flex-col justify-between border-b border-white/[0.06]`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider border ${categoryMeta.className}`}
            >
              <CategoryIcon className="w-3 h-3" />
              <span>{categoryMeta.label}</span>
            </span>

            {lesson.releaseYear && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.08] text-zinc-200 text-xs font-mono tabular-nums">
                <Calendar className="w-3 h-3" />
                <span>{lesson.releaseYear}</span>
              </span>
            )}
          </div>

          <div className="flex items-end justify-between gap-2 text-white">
            <span className="text-sm font-bold tracking-tight truncate">
              {displayContentTitle}
            </span>
            <span className="text-[11px] font-mono tabular-nums text-zinc-400 shrink-0">
              {formatClipDuration(lesson.durationMs)}
            </span>
          </div>
        </div>
      )}

      <div className="p-5 flex-1 flex flex-col justify-between">
        <div className="space-y-3">
          {/* Metadata Tags */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider border ${difficultyColors}`}
              >
                {lesson.difficulty}
              </span>

              {lesson.animeTheme && (
                <span className="px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 text-[11px] font-medium">
                  {ANIME_THEME_LABELS[lesson.animeTheme]}
                </span>
              )}

              {isCompleted && (
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
                  title="Lesson completed"
                >
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Completed</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 text-xs font-mono tabular-nums text-zinc-400">
              <Clock className="w-3.5 h-3.5" />
              <span>~{estMins}m</span>
            </div>
          </div>

          {/* Scene Title & Description */}
          <div>
            <h3 className="text-base font-bold tracking-tight text-zinc-950 dark:text-zinc-100 group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">
              {showSeparateSceneTitle ? displaySceneTitle : lesson.title}
            </h3>
            <p className="mt-1 text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 line-clamp-2 leading-relaxed">
              {lesson.description}
            </p>
          </div>

          {/* Audio Language & Source/License Status */}
          <div className="pt-1.5 space-y-1 text-[11px] text-zinc-500 dark:text-zinc-400">
            <div className="flex items-center gap-1.5">
              <Languages className="w-3.5 h-3.5 text-brand-500 shrink-0" />
              <span>
                {audioLabel} · {transcriptLabel}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span className="truncate">{lesson.license || 'Authorized Source'}</span>
            </div>
          </div>
        </div>

        {/* Card Footer */}
        <div className="mt-5 pt-4 border-t border-zinc-200/70 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-mono font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
            {lesson.segments.length} Sentences
          </span>

          <div className="flex items-center gap-2">
            {isUserOwnedUploadedLesson(lesson) && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(lesson)}
                aria-label={`Delete ${lesson.title}`}
                title={`Delete ${lesson.title}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/[0.08] hover:bg-rose-500/[0.16] border border-rose-500/20 hover:border-rose-500/35 active:scale-[0.98] transition-all"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            )}

            {isPlayable ? (
              <button
                type="button"
                onClick={() => onSelect(lesson)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-brand-600 hover:bg-brand-500 text-white shadow-sm active:scale-[0.98] transition-all"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Start Practice</span>
              </button>
            ) : lesson.sourceUrl ? (
              <a
                href={lesson.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.1] text-zinc-800 dark:text-zinc-200 transition-all"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Authorized Source</span>
              </a>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};
