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
  calculateKeystrokeStats,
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

  // Handle character addition (never rejects characters due to mismatches or length)
  const handleKeyPress = useCallback(
    (char: string) => {
      // Resume or start timer
      if (sessionStatusRef.current === 'idle' || sessionStatusRef.current === 'completed') {
        if (startTimeRef.current === null) {
          startTimeRef.current = performance.now();
        }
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
      const newTyped = currentTyped + char;

      const prevStats = calculateKeystrokeStats(target, currentTyped, 0, 0);
      const nextStats = calculateKeystrokeStats(target, newTyped, 0, 0);
      const isMismatch = nextStats.unresolvedErrors > prevStats.unresolvedErrors;

      const newRawErrors = isMismatch ? rawErrorsRef.current + 1 : rawErrorsRef.current;
      const newKeystrokes = totalKeystrokesRef.current + 1;

      setRawErrors(newRawErrors);
      setTotalKeystrokes(newKeystrokes);
      setTyped(newTyped);

      // Fire optional callback once on completion without blocking subsequent typing/editing
      if (
        onSentenceComplete &&
        isSentenceCompleted(target, newTyped, modeRef.current) &&
        !completionHandledRef.current
      ) {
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

        onSentenceComplete(result);
      }
    },
    [getElapsedSeconds, onSentenceComplete]
  );

  // Handle backspace freely regardless of current accuracy or completion state
  const handleBackspace = useCallback(() => {
    const currentTyped = typedRef.current;
    if (currentTyped.length === 0) {
      return;
    }

    setTyped((prev) => prev.slice(0, -1));
  }, []);

  // Handle generic input change event (handles paste, typing, selection replace, mid-word edits, mobile IME)
  const handleInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const incoming = e.target.value;
      const current = typedRef.current;

      if (incoming === current) {
        return;
      }

      if (incoming.startsWith(current)) {
        // Pure append at end
        const addedChars = incoming.slice(current.length);
        for (const ch of addedChars) {
          handleKeyPress(ch);
        }
        return;
      }

      if (current.startsWith(incoming)) {
        // Pure backspace / deletion at end
        const deleteCount = current.length - incoming.length;
        for (let i = 0; i < deleteCount; i++) {
          handleBackspace();
        }
        return;
      }

      // Mid-string insertion, selection deletion, or paste replacement
      if (sessionStatusRef.current === 'idle' || sessionStatusRef.current === 'completed') {
        if (startTimeRef.current === null) {
          startTimeRef.current = performance.now();
        }
        setSessionStatus('active');
      } else if (sessionStatusRef.current === 'paused') {
        if (pauseStartTimeRef.current !== null) {
          totalPausedTimeRef.current += performance.now() - pauseStartTimeRef.current;
          pauseStartTimeRef.current = null;
        }
        setSessionStatus('active');
      }

      const target = targetRef.current;
      const prevStats = calculateKeystrokeStats(target, current, 0, 0);
      const nextStats = calculateKeystrokeStats(target, incoming, 0, 0);
      const addedDelta = Math.max(0, incoming.length - current.length);
      const addedErrors = Math.max(0, nextStats.unresolvedErrors - prevStats.unresolvedErrors);

      const newKeystrokes = totalKeystrokesRef.current + (addedDelta > 0 ? addedDelta : 0);
      const newRawErrors = rawErrorsRef.current + addedErrors;

      setTotalKeystrokes(newKeystrokes);
      setRawErrors(newRawErrors);
      setTyped(incoming);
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
