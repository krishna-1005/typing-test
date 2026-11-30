import React from 'react';
import { Sparkles, Heart } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-surface-darker/50 py-6 px-4 sm:px-6 lg:px-8 transition-colors">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded bg-brand-600 flex items-center justify-center text-white text-[10px] font-bold">
            VL
          </div>
          <span className="font-semibold text-slate-700 dark:text-slate-300">
            VocaLearn SaaS
          </span>
          <span>— Learn English. Listen Better. Type Faster.</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1">
            Engineered with <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" /> for English mastery
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono text-[10px]">
            <Sparkles className="w-3 h-3 text-brand-500" /> Phase 1 Foundation
          </span>
        </div>
      </div>
    </footer>
  );
};

