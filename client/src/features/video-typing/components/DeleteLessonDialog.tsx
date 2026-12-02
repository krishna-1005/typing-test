/**
 * VocaLearn — DeleteLessonDialog Component
 * Polished confirmation modal before deleting a user-uploaded video lesson.
 * Displays the exact video title, supports Escape/Cancel, and surfaces server errors gracefully.
 */

import React, { useEffect } from 'react';
import { Trash2, AlertCircle, Loader2, X } from 'lucide-react';
import type { VideoLesson } from '../types';

export interface DeleteLessonDialogProps {
  lesson: VideoLesson | null;
  isDeleting?: boolean;
  errorMessage?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export const DeleteLessonDialog: React.FC<DeleteLessonDialogProps> = ({
  lesson,
  isDeleting = false,
  errorMessage = null,
  onCancel,
  onConfirm,
}) => {
  useEffect(() => {
    if (!lesson) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lesson, isDeleting, onCancel]);

  if (!lesson) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-lesson-dialog-title"
      onClick={() => {
        if (!isDeleting) onCancel();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#14141b] border border-zinc-200/90 dark:border-white/[0.1] shadow-2xl overflow-hidden animate-fadeSlideUp"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-zinc-200/70 dark:border-white/[0.06] flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/12 border border-rose-500/25 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="delete-lesson-dialog-title"
                className="text-base font-bold text-zinc-950 dark:text-white"
              >
                Delete Uploaded Video
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                This action cannot be undone.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            aria-label="Close confirmation dialog"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4">
          <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
            Are you sure you want to permanently remove this uploaded clip, its saved transcript, and its associated audio/video files?
          </p>

          <div className="px-4 py-3 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/[0.08]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
              Selected Video
            </span>
            <p className="text-sm font-semibold text-zinc-950 dark:text-white mt-0.5 break-words">
              {lesson.title}
            </p>
            <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 mt-1 inline-block">
              {lesson.segments.length}{' '}
              {lesson.segments.length === 1 ? 'sentence' : 'sentences'}
            </span>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-zinc-50/70 dark:bg-white/[0.02] border-t border-zinc-200/70 dark:border-white/[0.06] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-semibold border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] hover:bg-zinc-100 dark:hover:bg-white/[0.08] text-zinc-700 dark:text-zinc-200 transition-colors disabled:opacity-40"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white shadow-sm transition-all active:scale-[0.98] disabled:opacity-50"
          >
            {isDeleting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Deleting...</span>
              </>
            ) : (
              <>
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Video</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

