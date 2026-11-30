import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, ArrowLeft } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-surface-light dark:bg-surface-darker text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center p-6 text-center">
      <div className="w-16 h-16 rounded-2xl bg-brand-50 dark:bg-brand-950 text-brand-600 dark:text-brand-400 flex items-center justify-center mb-6 shadow-md shadow-brand-500/10">
        <Sparkles className="w-8 h-8" />
      </div>

      <h1 className="text-4xl font-extrabold tracking-tight">404 — Page Not Found</h1>
      <p className="mt-3 text-sm text-slate-500 dark:text-slate-400 max-w-md">
        The destination you are looking for does not exist or may have been reorganized in the VocaLearn platform.
      </p>

      <div className="mt-8 flex items-center gap-4">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-semibold text-sm shadow-md transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors"
        >
          Landing Page
        </Link>
      </div>
    </div>
  );
};

