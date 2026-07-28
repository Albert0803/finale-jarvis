import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SystemMetrics } from '../types';

const SPEECH_THRESHOLD = 0.015; // RMS above which we consider the user is talking
const SMOOTHING = 0.8; // low-pass factor for the displayed mic level

/**
 * Turns real signals (connection time, mic level, round-trip gap, message
 * count) into the HUD status readouts, replacing the previous hardcoded
 * "42TB / OPTIMAL / 12ms" values.
 *
 * `latency` is a real proxy: time between the rising edge of user speech and
 * the next chunk of model audio. `packets` is the live count of server messages.
 */
export function useSystemMetrics(connected: boolean, micLevel: number) {
  const connectAtRef = useRef<number>(0);
  const packetsRef = useRef(0);
  const latencyRef = useRef(0);
  const smoothedMicRef = useRef(0);
  const micPercentRef = useRef(0);
  const lastSpeechAtRef = useRef<number>(0);
  const prevLevelRef = useRef(0);

  const [metrics, setMetrics] = useState<SystemMetrics>({
    uptimeLabel: '00:00',
    latencyLabel: '—',
    packets: 0,
    micPercent: 0,
  });

  // Track (rising edge of) speech to measure end-to-end latency.
  useEffect(() => {
    if (!connected) return;
    if (micLevel > SPEECH_THRESHOLD && prevLevelRef.current <= SPEECH_THRESHOLD) {
      lastSpeechAtRef.current = performance.now();
    }
    prevLevelRef.current = micLevel;

    // Smooth the mic level for a steadier bar.
    smoothedMicRef.current = smoothedMicRef.current * SMOOTHING + micLevel * (1 - SMOOTHING);
    micPercentRef.current = Math.min(100, Math.round(smoothedMicRef.current * 600));
  }, [connected, micLevel]);

  const noteOutput = useCallback(() => {
    if (lastSpeechAtRef.current) {
      const delta = performance.now() - lastSpeechAtRef.current;
      // Ignore obvious outliers (e.g. first packet of a session).
      if (delta > 80 && delta < 6000) {
        latencyRef.current = latencyRef.current
          ? latencyRef.current * 0.7 + delta * 0.3
          : delta;
      }
      lastSpeechAtRef.current = 0;
    }
  }, []);

  const notePacket = useCallback(() => {
    packetsRef.current += 1;
  }, []);

  // Publish a throttled snapshot so we don't re-render on every audio frame.
  useEffect(() => {
    if (!connected) {
      connectAtRef.current = 0;
      setMetrics({ uptimeLabel: '00:00', latencyLabel: '—', packets: 0, micPercent: 0 });
      return;
    }
    connectAtRef.current = connectAtRef.current || Date.now();

    const fmtTime = (ms: number) => {
      const total = Math.floor(ms / 1000);
      const m = Math.floor(total / 60);
      const s = total % 60;
      return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    const id = setInterval(() => {
      setMetrics({
        uptimeLabel: fmtTime(Date.now() - connectAtRef.current),
        latencyLabel: latencyRef.current ? `${Math.round(latencyRef.current)}ms` : '—',
        packets: packetsRef.current,
        micPercent: micPercentRef.current,
      });
    }, 500);
    return () => clearInterval(id);
  }, [connected]);

  return useMemo(
    () => ({ metrics, noteOutput, notePacket }),
    [metrics, noteOutput, notePacket],
  );
}

export type SystemMetricsHook = ReturnType<typeof useSystemMetrics>;
