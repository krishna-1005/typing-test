import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, Sparkles, User, Compass } from 'lucide-react';
import { ThemeToggle } from '../common/ThemeToggle';
import { VocaLearnLogo } from '../common/VocaLearnLogo';
import { AuthModal } from '../common/AuthModal';
import { useGuide } from '../../context/GuideContext';
import { loadLearnerProfile, type LearnerProfile } from '../../services/userProfileService';

interface NavbarProps {
  onToggleSidebar: () => void;
  apiStatus: 'online' | 'offline' | 'checking';
}

export const Navbar: React.FC<NavbarProps> = ({ onToggleSidebar, apiStatus }) => {
  const { toggleGuide, completedStepsCount, steps } = useGuide();
  const totalSteps = steps.length;
  const completedSteps = completedStepsCount;
  const [profile, setProfile] = useState<LearnerProfile>(() => loadLearnerProfile());
  const [isAuthOpen, setIsAuthOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-30 h-16 bg-white/85 dark:bg-surface-darker/85 backdrop-blur-xl border-b border-zinc-200/80 dark:border-white/[0.07] px-4 lg:px-6 flex items-center justify-between transition-colors">
        {/* Left: Mobile Sidebar Trigger + Brand */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="lg:hidden p-2 rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors"
            aria-label="Toggle navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <Link to="/" className="group focus:outline-none">
            <VocaLearnLogo size="md" showTagline />
          </Link>
        </div>

        {/* Right: Engine status pill + Guide Me + Theme Toggle + Workspace profile */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* API Engine Status */}
          <div
            className={`hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-medium border transition-colors ${
              apiStatus === 'online'
                ? 'bg-emerald-500/[0.07] text-emerald-700 border-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/20'
                : apiStatus === 'offline'
                  ? 'bg-rose-500/[0.07] text-rose-700 border-rose-500/20 dark:text-rose-300'
                  : 'bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-white/[0.04] dark:text-zinc-400 dark:border-white/[0.08]'
            }`}
            title="ASR & Video Processing Engine Status"
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                apiStatus === 'online'
                  ? 'bg-emerald-500'
                  : apiStatus === 'offline'
                    ? 'bg-rose-500'
                    : 'bg-amber-400 animate-pulse'
              }`}
            />
            <span>
              {apiStatus === 'online'
                ? 'Engine Ready'
                : apiStatus === 'offline'
                  ? 'Engine Offline'
                  : 'Checking Engine'}
            </span>
          </div>

          {/* Guide Me Trigger */}
          <button
            type="button"
            onClick={toggleGuide}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border border-zinc-200/90 dark:border-white/[0.09] bg-zinc-50 dark:bg-white/[0.04] text-zinc-700 dark:text-zinc-200 hover:border-brand-500/40 hover:text-brand-700 dark:hover:text-brand-300 transition-all"
            title="Open Guided Onboarding & Architecture Review"
          >
            <Compass className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
            <span className="hidden sm:inline">Guide Me</span>
            <span className="px-1.5 py-0.5 text-[10px] font-mono tabular-nums rounded-md bg-brand-600 text-white">
              {completedSteps}/{totalSteps}
            </span>
          </button>

          {/* Theme Switcher */}
          <ThemeToggle />

          {/* User Profile / Workspace Button */}
          <button
            type="button"
            onClick={() => setIsAuthOpen(true)}
            className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-white/[0.03] hover:border-zinc-300 dark:hover:border-white/[0.15] transition-colors"
            title={profile.isSignedIn ? `Workspace: ${profile.name}` : 'Personalize workspace'}
          >
            <span className="w-7 h-7 rounded-lg bg-brand-600/15 dark:bg-brand-500/20 text-brand-700 dark:text-brand-300 flex items-center justify-center">
              {profile.isSignedIn ? (
                <span className="text-xs font-bold uppercase">
                  {profile.name.slice(0, 1)}
                </span>
              ) : (
                <User className="w-3.5 h-3.5" />
              )}
            </span>
            <span className="hidden md:inline text-xs font-medium text-zinc-700 dark:text-zinc-300 max-w-[96px] truncate">
              {profile.isSignedIn ? profile.name : 'Workspace'}
            </span>
            {!profile.isSignedIn && (
              <Sparkles className="hidden md:inline w-3 h-3 text-brand-500" />
            )}
          </button>
        </div>
      </header>

      <AuthModal
        isOpen={isAuthOpen}
        initialMode={profile.isSignedIn ? 'signin' : 'signup'}
        onClose={() => setIsAuthOpen(false)}
        onSuccess={(updated) => setProfile(updated)}
      />
    </>
  );
};
