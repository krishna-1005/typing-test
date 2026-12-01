import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Video } from 'lucide-react';
import { VocaLearnLogo } from '../components/common/VocaLearnLogo';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-surface-light dark:bg-surface-darker flex flex-col items-center justify-center px-4 text-center">
      <div className="max-w-md space-y-6">
        <div className="flex justify-center">
          <VocaLearnLogo size="lg" />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-mono font-semibold uppercase tracking-[0.16em] text-brand-600 dark:text-brand-400">
            Error 404
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
            Page not found
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            The route you requested isn&apos;t available in VocaLearn Studio. Jump back to your dashboard or launch Video Practice.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            to="/dashboard"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-zinc-300 dark:border-white/[0.12] bg-white dark:bg-white/[0.04] text-zinc-900 dark:text-white text-xs font-semibold hover:bg-zinc-50 dark:hover:bg-white/[0.08] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Dashboard
          </Link>
          <Link
            to="/practice/video"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition-colors"
          >
            <Video className="w-3.5 h-3.5" />
            Open Video Practice
          </Link>
        </div>
      </div>
    </div>
  );
};
