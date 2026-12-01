import React from 'react';
import { Link } from 'react-router-dom';
import { VocaLearnLogo } from '../common/VocaLearnLogo';

const CURRENT_YEAR = new Date().getFullYear();

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-zinc-200/80 dark:border-white/[0.07] bg-white/60 dark:bg-surface-darker/80 py-5 px-4 lg:px-8 mt-auto transition-colors">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
        <div className="flex items-center gap-3">
          <VocaLearnLogo size="sm" />
          <span className="hidden sm:inline text-zinc-300 dark:text-white/15">|</span>
          <span>Learn English. Listen Better. Type Faster.</span>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <Link
            to="/dashboard"
            className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
          >
            Dashboard
          </Link>
          <Link
            to="/practice/video"
            className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
          >
            Video Practice
          </Link>
          <Link
            to="/analytics"
            className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
          >
            Analytics
          </Link>
          <span className="text-zinc-400 dark:text-zinc-500">
            &copy; {CURRENT_YEAR} VocaLearn
          </span>
        </div>
      </div>
    </footer>
  );
};
