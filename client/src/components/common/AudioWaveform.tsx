import React from 'react';

interface AudioWaveformProps {
  active?: boolean;
  bars?: number;
  organic?: boolean;
  centered?: boolean;
  className?: string;
  barClassName?: string;
}

const DEFAULT_HEIGHTS = [38, 72, 54, 92, 64, 84, 42, 76, 58, 96, 48, 70, 62, 86, 44, 68];
const ORGANIC_SYMMETRIC_HEIGHTS = [
  28, 42, 62, 48, 78, 94, 68, 100, 82, 100, 68, 94, 78, 48, 62, 42, 28,
];
const ORGANIC_CLASSES = ['vl-wave-organic-a', 'vl-wave-organic-b', 'vl-wave-organic-c'];

/**
 * Restrained acoustic soundwave indicator synchronized cleanly with playback state.
 * Supports smooth centered organic motion for silence-listening indicators.
 */
export const AudioWaveform: React.FC<AudioWaveformProps> = ({
  active = false,
  bars = 16,
  organic = false,
  centered = false,
  className = 'h-6',
  barClassName = '',
}) => {
  const heights = organic ? ORGANIC_SYMMETRIC_HEIGHTS : DEFAULT_HEIGHTS;

  return (
    <div
      className={`inline-flex ${
        centered ? 'items-center' : 'items-end'
      } gap-[3px] ${className}`}
      aria-hidden="true"
    >
      {Array.from({ length: bars }).map((_, idx) => {
        const baseHeight = heights[idx % heights.length];
        const delayMs = organic ? (idx % 7) * 95 : (idx % 6) * 110;
        const activeAnimClass = organic
          ? ORGANIC_CLASSES[idx % ORGANIC_CLASSES.length]
          : 'vl-wave-bar-active';

        return (
          <span
            key={idx}
            style={{
              height: `${baseHeight}%`,
              animationDelay: active ? `${delayMs}ms` : undefined,
            }}
            className={`w-[2.5px] rounded-full ${
              centered ? 'vl-wave-bar-centered' : 'vl-wave-bar'
            } ${
              active
                ? `${activeAnimClass} bg-brand-500/85 dark:bg-brand-400/90`
                : 'bg-zinc-300 dark:bg-white/20 scale-y-[0.3]'
            } ${barClassName}`}
          />
        );
      })}
    </div>
  );
};
