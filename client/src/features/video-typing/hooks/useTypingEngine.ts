/**
 * VocaLearn — Module 1: useTypingEngine Hook
 * Deterministic, decoupled state machine for sentence typing practice.
 */

import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import type {
  PracticeMode,
  EvaluatedCharacter,
  TypingMetrics,
  SentenceSessionResult,
} from '../types';
import {
  evaluateCharacters,
  computeTypingMetrics,
  isSentenceCompleted,
} from '../utils/typingMetrics';

export type SessionStatus = 'idle' | 'active' | 'paused' | 'completed';

export interface TypingEngineOptions {
  targetSentence: string;
  mode: PracticeMode;
  onSentenceComplete?: (result: SentenceSessionResult) => void;
}

export interface TypingEngineReturn {
  typed: string;
  evaluatedChars: EvaluatedCharacter[];
  metrics: TypingMetrics;
  sessionStatus: SessionStatus;
  handleKeyPress: (char: string) => void;
  handleBackspace: () => void;
  handleInput: (e: React.ChangeEvent<HTMLInputElement>) => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
}

export function useTypingEngine({
  targetSentence,
  mode = 'strict',
  onSentenceComplete,
}: TypingEngineOptions): TypingEngineReturn {
  const [typed, setTyped] = useState<string>('');
  const [rawErrors, setRawErrors] = useState<number>(0);
  const [totalKeystrokes, setTotalKeystrokes] = useState<number>(0);
  const [sessionStatus, setSessionStatus] = useState<SessionStatus>('idle');
  const [ticker, setTicker] = useState<number>(0);

  // Timing references for monotonic tracking
  const startTimeRef = useRef<number | null>(null);
  const pauseStartTimeRef = useRef<number | null>(null);
  const totalPausedTimeRef = useRef<number>(0);
  const completionHandledRef = useRef<boolean>(false);

  // Synchronous refs for handlers to access fresh state
  const typedRef = useRef<string>(typed);
  typedRef.current = typed;

  const rawErrorsRef = useRef<number>(rawErrors);
  rawErrorsRef.current = rawErrors;

  const totalKeystrokesRef = useRef<number>(totalKeystrokes);
  totalKeystrokesRef.current = totalKeystrokes;

  const sessionStatusRef = useRef<SessionStatus>(sessionStatus);
  sessionStatusRef.current = sessionStatus;

  const modeRef = useRef<PracticeMode>(mode);
  modeRef.current = mode;

  const targetRef = useRef<string>(targetSentence);
  targetRef.current = targetSentence;

  // Reset engine
  const reset = useCallback(() => {
    setTyped('');
    setRawErrors(0);
    setTotalKeystrokes(0);
    setSessionStatus('idle');
    setTicker(0);
    startTimeRef.current = null;
    pauseStartTimeRef.current = null;
    totalPausedTimeRef.current = 0;
    completionHandledRef.current = false;
  }, []);

  // Reset when targetSentence changes
  useEffect(() => {
    reset();
  }, [targetSentence, reset]);

  // Compute elapsed seconds
  const getElapsedSeconds = useCallback((): number => {
    if (startTimeRef.current === null) {
      return 0;
    }
    const currentOrFrozen =
      sessionStatusRef.current === 'paused' && pauseStartTimeRef.current !== null
        ? pauseStartTimeRef.current
        : performance.now();

    const elapsedMs = currentOrFrozen - startTimeRef.current - totalPausedTimeRef.current;
    return Math.max(0, elapsedMs / 1000);
  }, []);

  // Timer interval to keep metrics updated while active
  useEffect(() => {
    if (sessionStatus !== 'active') return;

    const interval = setInterval(() => {
      setTicker((prev) => prev + 1);
    }, 200);

    return () => clearInterval(interval);
  }, [sessionStatus]);

  // Handle character addition
  const handleKeyPress = useCallback(
    (char: string) => {
      if (sessionStatusRef.current === 'completed' || completionHandledRef.current) {
        return;
      }

      // Resume or start timer
      if (sessionStatusRef.current === 'idle') {
        startTimeRef.current = performance.now();
        setSessionStatus('active');
      } else if (sessionStatusRef.current === 'paused') {
        if (pauseStartTimeRef.current !== null) {
          totalPausedTimeRef.current += performance.now() - pauseStartTimeRef.current;
          pauseStartTimeRef.current = null;
        }
        setSessionStatus('active');
      }

      const currentTyped = typedRef.current;
      const target = targetRef.current;
      const nextIndex = currentTyped.length;

      // Don't accept input beyond target length in strict mode
      if (modeRef.current === 'strict' && nextIndex >= target.length) {
        return;
      }

      const expectedChar = target[nextIndex];
      const isMismatch = expectedChar === undefined || char !== expectedChar;

      const newRawErrors = isMismatch ? rawErrorsRef.current + 1 : rawErrorsRef.current;
      const newKeystrokes = totalKeystrokesRef.current + 1;
      const newTyped = currentTyped + char;

      setRawErrors(newRawErrors);
      setTotalKeystrokes(newKeystrokes);
      setTyped(newTyped);

      // Check completion
      if (isSentenceCompleted(target, newTyped, modeRef.current) && !completionHandledRef.current) {
        completionHandledRef.current = true;
        setSessionStatus('completed');

        const elapsed = getElapsedSeconds();
        const finalMetrics = computeTypingMetrics({
          target,
          typed: newTyped,
          elapsedSeconds: elapsed,
          rawErrors: newRawErrors,
          totalKeystrokes: newKeystrokes,
          mode: modeRef.current,
        });

        const result: SentenceSessionResult = {
          segmentId: 'current',
          sentenceIndex: 0,
          targetText: target,
          typedText: newTyped,
          metrics: finalMetrics,
          replayCount: 0,
        };

        onSentenceComplete?.(result);
      }
    },
    [getElapsedSeconds, onSentenceComplete]
  );

  // Handle backspace
  const handleBackspace = useCallback(() => {
    if (sessionStatusRef.current === 'completed' || completionHandledRef.current) {
      return;
    }

    const currentTyped = typedRef.current;
    if (currentTyped.length === 0) {
      return;
    }

    setTyped((prev) => prev.slice(0, -1));
  }, []);

  // Handle generic input change event (handles paste, typing, mobile IME)
  const handleInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const incoming = e.target.value;
      const current = typedRef.current;

      if (incoming.length > current.length) {
        // Appending characters
        const addedChars = incoming.slice(current.length);
        for (const ch of addedChars) {
          handleKeyPress(ch);
        }
      } else if (incoming.length < current.length) {
        // Deleting characters
        const deleteCount = current.length - incoming.length;
        for (let i = 0; i < deleteCount; i++) {
          handleBackspace();
        }
      }
    },
    [handleKeyPress, handleBackspace]
  );

  const pause = useCallback(() => {
    if (sessionStatusRef.current === 'active') {
      pauseStartTimeRef.current = performance.now();
      setSessionStatus('paused');
    }
  }, []);

  const resume = useCallback(() => {
    if (sessionStatusRef.current === 'paused') {
      if (pauseStartTimeRef.current !== null) {
        totalPausedTimeRef.current += performance.now() - pauseStartTimeRef.current;
        pauseStartTimeRef.current = null;
      }
      setSessionStatus('active');
    }
  }, []);

  // Computed state
  const evaluatedChars = useMemo(() => {
    return evaluateCharacters(targetSentence, typed);
  }, [targetSentence, typed]);

  const metrics = useMemo(() => {
    // Reference ticker to recompute while timer runs
    void ticker;
    const elapsed = getElapsedSeconds();
    return computeTypingMetrics({
      target: targetSentence,
      typed,
      elapsedSeconds: elapsed,
      rawErrors,
      totalKeystrokes,
      mode,
    });
  }, [targetSentence, typed, rawErrors, totalKeystrokes, mode, getElapsedSeconds, ticker]);

  return {
    typed,
    evaluatedChars,
    metrics,
    sessionStatus,
    handleKeyPress,
    handleBackspace,
    handleInput,
    pause,
    resume,
    reset,
  };
}
