import React from 'react';

interface VocaLearnLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  className?: string;
}

export const VocaLearnLogo: React.FC<VocaLearnLogoProps> = ({
  size = 'md',
  showTagline = false,
  className = '',
}) => {
  const iconBox =
    size === 'sm' ? 'w-8 h-8 rounded-lg' : size === 'lg' ? 'w-11 h-11 rounded-2xl' : 'w-9 h-9 rounded-xl';
  const titleSize =
    size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl' : 'text-[17px]';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span
        className={`${iconBox} relative flex items-center justify-center bg-zinc-950 dark:bg-white/[0.06] border border-zinc-800 dark:border-white/[0.12] text-white shadow-sm overflow-hidden`}
      >
        <span className="absolute inset-0 bg-gradient-to-br from-brand-500/30 via-transparent to-transparent" />
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="w-[56%] h-[56%] relative z-10"
          aria-hidden="true"
        >
          <path
            d="M4.5 14.5V9.5M8.5 17V7M12.5 19V5M16.5 15.5V8.5M20.5 13V11"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className="text-brand-400"
          />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className={`${titleSize} font-bold tracking-tight text-zinc-950 dark:text-white`}>
          Voca<span className="text-brand-600 dark:text-brand-400">Learn</span>
        </span>
        {showTagline && (
          <span className="text-[10px] font-medium tracking-wider uppercase text-zinc-500 dark:text-zinc-400 mt-1">
            Studio
          </span>
        )}
      </span>
    </span>
  );
};

