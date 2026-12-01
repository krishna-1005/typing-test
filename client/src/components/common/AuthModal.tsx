import React, { useState } from 'react';
import { X, ArrowRight, CheckCircle2, Headphones } from 'lucide-react';
import { VocaLearnLogo } from './VocaLearnLogo';
import { loadLearnerProfile, saveLearnerProfile, type LearnerProfile } from '../../services/userProfileService';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'signin' | 'signup';
  onClose: () => void;
  onSuccess?: (profile: LearnerProfile) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'signup',
  onClose,
  onSuccess,
}) => {
  const existing = loadLearnerProfile();
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [name, setName] = useState(existing.name !== 'Learner' ? existing.name : '');
  const [email, setEmail] = useState(existing.email || '');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(existing.dailyGoalMinutes || 15);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'signup' && !name.trim()) {
      setError('Please enter your preferred display name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    const updated = saveLearnerProfile({
      name: name.trim() || email.split('@')[0] || 'Learner',
      email: email.trim(),
      dailyGoalMinutes,
      isSignedIn: true,
    });
    setError(null);
    onSuccess?.(updated);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-panelEnter"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-surface-cardDark border border-zinc-200/90 dark:border-white/[0.1] shadow-studio-dark overflow-hidden">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close authentication modal"
          className="absolute top-4 right-4 p-2 rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="space-y-3">
            <VocaLearnLogo size="md" />
            <div>
              <h2
                id="auth-modal-title"
                className="text-xl font-bold tracking-tight text-zinc-950 dark:text-white"
              >
                {mode === 'signup' ? 'Personalize your workspace' : 'Sign in to workspace'}
              </h2>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                {mode === 'signup'
                  ? 'Save your daily listening goal and session progress locally in your browser.'
                  : 'Resume your local listening streak and typing metrics.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 p-1 rounded-xl bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200/70 dark:border-white/[0.06]">
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-all ${
                mode === 'signup'
                  ? 'bg-white dark:bg-surface-elevatedDark text-zinc-950 dark:text-white shadow-sm'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              Create Workspace
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError(null);
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-all ${
                mode === 'signin'
                  ? 'bg-white dark:bg-surface-elevatedDark text-zinc-950 dark:text-white shadow-sm'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              Sign In
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Display Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Chen"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-zinc-50 dark:bg-surface-dark border border-zinc-200 dark:border-white/[0.1] text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:border-brand-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-zinc-50 dark:bg-surface-dark border border-zinc-200 dark:border-white/[0.1] text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:border-brand-500 focus:outline-none"
              />
            </div>

            {mode === 'signup' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Daily Listening Target
                  </label>
                  <span className="text-xs font-mono font-semibold text-brand-600 dark:text-brand-400 tabular-nums">
                    {dailyGoalMinutes} min/day
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[10, 15, 25, 40].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setDailyGoalMinutes(mins)}
                      className={`py-2 rounded-lg text-xs font-mono font-medium border transition-colors ${
                        dailyGoalMinutes === mins
                          ? 'bg-brand-600 text-white border-brand-600'
                          : 'bg-zinc-50 dark:bg-white/[0.03] border-zinc-200 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-white/20'
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
            )}

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold transition-all shadow-sm flex items-center justify-center gap-2"
            >
              {mode === 'signup' ? 'Launch My Studio' : 'Continue to Studio'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="pt-3 border-t border-zinc-200/70 dark:border-white/[0.06] flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              Local-first storage
            </span>
            <span className="inline-flex items-center gap-1">
              <Headphones className="w-3.5 h-3.5" />
              No account required to practice
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

