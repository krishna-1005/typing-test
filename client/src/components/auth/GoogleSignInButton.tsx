import React from 'react';
import { Loader2 } from 'lucide-react';

export interface GoogleSignInButtonProps {
  onClick: () => void;
  isLoading?: boolean;
  disabled?: boolean;
  label?: string;
}

/**
 * Branded Google Sign-In trigger and hairline divider styled for VocaLearn Studio dark and light themes.
 */
export const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({
  onClick,
  isLoading = false,
  disabled = false,
  label = 'Continue with Google',
}) => {
  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || isLoading}
        aria-label={label}
        className="w-full h-11 px-4 rounded-xl border border-zinc-200/90 dark:border-white/[0.12] bg-white hover:bg-zinc-50 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] text-zinc-900 dark:text-white font-semibold text-sm flex items-center justify-center gap-3 transition-all shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {isLoading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin text-brand-500" />
            <span>Connecting with Google...</span>
          </>
        ) : (
          <>
            <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3.02c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.27v3.12A11.99 11.99 0 0 0 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.27A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.55.38-2.27V6.61H1.27A11.99 11.99 0 0 0 0 12c0 1.94.46 3.78 1.27 5.39l4.01-3.12z"
              />
              <path
                fill="#EA4335"
                d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.69 1.27 6.61l4.01 3.12C6.23 6.88 8.88 4.77 12 4.77z"
              />
            </svg>
            <span>{label}</span>
          </>
        )}
      </button>

      <div className="relative flex items-center" aria-hidden="true">
        <div className="flex-grow border-t border-zinc-200/80 dark:border-white/[0.08]" />
        <span className="shrink-0 mx-3 text-[11px] font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
          or continue with email
        </span>
        <div className="flex-grow border-t border-zinc-200/80 dark:border-white/[0.08]" />
      </div>
    </div>
  );
};

