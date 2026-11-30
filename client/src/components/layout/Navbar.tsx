import React from 'react';
import { Link } from 'react-router-dom';
import { Menu, Compass, Sparkles, Activity } from 'lucide-react';
import { ThemeToggle } from '../common/ThemeToggle';
import { useGuide } from '../../context/GuideContext';
import type { ApiHealthResponse } from '../../types';

interface NavbarProps {
  onToggleMobileSidebar: () => void;
  health: ApiHealthResponse | null;
  healthLoading: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  onToggleMobileSidebar,
  health,
  healthLoading,
}) => {
  const { toggleGuide, completedStepsCount, steps } = useGuide();

  return (
    <header className="sticky top-0 z-30 w-full bg-white/80 dark:bg-surface-darker/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
      <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Left: Mobile hamburger & Logo */}
        <div className="flex items-center gap-3">
          <button
            onClick={onToggleMobileSidebar}
            type="button"
            className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
            aria-label="Toggle navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <Link to="/dashboard" className="flex items-center gap-2.5 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-600 to-indigo-500 flex items-center justify-center text-white shadow-md shadow-brand-500/25 group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-xl tracking-tight text-slate-900 dark:text-white">
                  Voca<span className="text-brand-600 dark:text-brand-400">Learn</span>
                </span>
                <span className="hidden md:inline-flex text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-brand-100 dark:bg-brand-950/80 text-brand-700 dark:text-brand-300 border border-brand-200 dark:border-brand-800">
                  SaaS v1.0
                </span>
              </div>
              <p className="hidden xl:block text-[11px] font-medium text-slate-400 dark:text-slate-400 leading-tight">
                Learn English. Listen Better. Type Faster.
              </p>
            </div>
          </Link>
        </div>

        {/* Center: Live Server Health status */}
        <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 text-xs">
          <div className="flex items-center gap-1.5 font-medium">
            <span
              className={`w-2 h-2 rounded-full ${
                healthLoading
                  ? 'bg-amber-400 animate-ping'
                  : health?.status === 'healthy'
                  ? 'bg-emerald-500 shadow-sm shadow-emerald-500/50'
                  : 'bg-rose-500'
              }`}
            />
            <Activity className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span className="text-slate-700 dark:text-slate-200">
              API Engine:
            </span>
            <span
              className={`font-semibold ${
                healthLoading
                  ? 'text-amber-500'
                  : health?.status === 'healthy'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-500'
              }`}
            >
              {healthLoading ? 'Connecting...' : health?.status === 'healthy' ? 'Online' : 'Offline'}
            </span>
          </div>
          {health && (
            <span className="text-[11px] text-slate-400 font-mono pl-1 border-l border-slate-300 dark:border-slate-700">
              v{health.version}
            </span>
          )}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Guide Me Button */}
          <button
            onClick={toggleGuide}
            type="button"
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-brand-50 hover:bg-brand-100 text-brand-700 dark:bg-brand-950/60 dark:hover:bg-brand-900/60 dark:text-brand-300 border border-brand-200 dark:border-brand-800 transition-all shadow-sm"
            title="Open Step-by-Step Platform Guide"
          >
            <Compass className="w-4 h-4 text-brand-600 dark:text-brand-400" />
            <span className="hidden sm:inline">Guide Me</span>
            <span className="px-1.5 py-0.2 rounded-full text-[11px] bg-brand-200 dark:bg-brand-900 text-brand-800 dark:text-brand-200 font-mono">
              {completedStepsCount}/{steps.length}
            </span>
          </button>

          {/* Theme Switcher */}
          <ThemeToggle />

          {/* User profile avatar placeholder */}
          <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-800">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm shadow-sm ring-2 ring-white dark:ring-slate-900">
              VL
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
