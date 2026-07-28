import { useCallback, useEffect, useMemo, useState } from 'react';

export interface TimerState {
  label: string;
  targetMs: number;
  remainingMs: number;
  isExpired: boolean;
  isDismissed: boolean;
}

const EMPTY: TimerState = {
  label: '',
  targetMs: 0,
  remainingMs: 0,
  isExpired: false,
  isDismissed: false,
};

/**
 * Drives a single active timer/alarm.
 *
 * It only manages state; the actual alarm *sound* is produced by the audio
 * engine. Callers can poll `state.isExpired && !state.isDismissed` to know when
 * the alarm should be sounding, and call `dismiss()` to silence it.
 */
export function useJarvisTimer() {
  const [state, setState] = useState<TimerState>(EMPTY);

  const start = useCallback((seconds: number, label: string) => {
    const targetMs = Date.now() + Math.max(0, seconds) * 1000;
    setState({ label, targetMs, remainingMs: targetMs - Date.now(), isExpired: false, isDismissed: false });
  }, []);

  const dismiss = useCallback(() => {
    setState((s) => ({ ...s, isDismissed: true }));
  }, []);

  const clear = useCallback(() => setState(EMPTY), []);

  // Countdown ticker
  useEffect(() => {
    if (!state.targetMs) return;
    const tick = () => {
      const now = Date.now();
      const remaining = state.targetMs - now;
      setState((s) =>
        s.targetMs
          ? { ...s, remainingMs: Math.max(0, remaining), isExpired: remaining <= 0 }
          : s,
      );
    };
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [state.targetMs]);

  return useMemo(
    () => ({ state, start, dismiss, clear, isArmed: Boolean(state.targetMs) }),
    [state, start, dismiss, clear],
  );
}

export type JarvisTimer = ReturnType<typeof useJarvisTimer>;
