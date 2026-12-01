import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useGuide } from '../../context/GuideContext';

export const ThemeToggle: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { isDark, toggleTheme } = useTheme();
  const { completeStep } = useGuide();

  const handleToggle = () => {
    toggleTheme();
    completeStep('toggle-theme');
  };

  return (
    <button
      onClick={handleToggle}
      type="button"
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`relative p-2 rounded-xl border transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
        isDark
          ? 'bg-white/[0.04] border-white/[0.09] text-zinc-300 hover:bg-white/[0.08] hover:text-white'
          : 'bg-white border-zinc-200/90 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 shadow-sm'
      } ${className}`}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  );
};
