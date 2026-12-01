import React, { useEffect, useRef, useState } from 'react';

interface AnimatedCounterProps {
  value: number;
  durationMs?: number;
  decimals?: number;
  suffix?: string;
  prefix?: string;
  className?: string;
  startFromZero?: boolean;
}

/**
 * Smoothly animates numeric values from the previous value to the target using requestAnimationFrame.
 * Immediately renders the target value under SSR and prefers-reduced-motion.
 */
export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  durationMs = 380,
  decimals = 0,
  suffix = '',
  prefix = '',
  className = '',
  startFromZero = true,
}) => {
  const [animatedValue, setAnimatedValue] = useState<number>(() =>
    startFromZero ? 0 : value
  );
  const previousValueRef = useRef<number>(startFromZero ? 0 : value);

  useEffect(() => {
    if (typeof window === 'undefined' || durationMs <= 0) {
      previousValueRef.current = value;
      return;
    }

    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      previousValueRef.current = value;
      return;
    }

    const fromValue = previousValueRef.current;
    if (fromValue === value) {
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = fromValue + (value - fromValue) * eased;
      previousValueRef.current = next;
      setAnimatedValue(next);

      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        previousValueRef.current = value;
        setAnimatedValue(value);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  const isReducedOrSsr =
    typeof window === 'undefined' ||
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const effectiveValue = isReducedOrSsr ? value : animatedValue;

  const formatted =
    decimals > 0
      ? effectiveValue.toFixed(decimals)
      : Math.round(effectiveValue).toLocaleString();

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};
