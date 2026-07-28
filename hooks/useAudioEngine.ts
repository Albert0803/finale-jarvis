import { useCallback, useMemo, useRef, useState } from 'react';
import {
  base64ToArrayBuffer,
  createBlob,
  decodeAudioData,
} from '../utils/audioUtils';

type ChunkHandler = (blob: ReturnType<typeof createBlob>) => void;
type LevelHandler = (level: number) => void;

/**
 * Owns every Web Audio primitive J.A.R.V.I.S. needs:
 *  - the 16 kHz input context (microphone capture -> PCM chunks)
 *  - the 24 kHz output context (model audio playback -> analyser -> speakers)
 *  - mute & volume controls
 *  - scheduled, gapless playback of model audio + the alarm beep
 *
 * The hook stays agnostic of Gemini: it just calls `onChunk` for each captured
 * audio frame and exposes `enqueuePcm` so the caller can feed model audio in.
 */
export function useAudioEngine(onChunk: ChunkHandler, onLevel: LevelHandler) {
  const onChunkRef = useRef(onChunk);
  const onLevelRef = useRef(onLevel);
  onChunkRef.current = onChunk;
  onLevelRef.current = onLevel;

  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const outputGainRef = useRef<GainNode | null>(null);

  const micStreamRef = useRef<MediaStream | null>(null);
  const micSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);

  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);

  const isMutedRef = useRef(false);

  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [isMuted, setIsMutedState] = useState(false);
  const [volume, setVolumeState] = useState(1);

  const ensure = useCallback(async () => {
    if (inputCtxRef.current && outputCtxRef.current) return;

    const Ctor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

    const inputCtx = new Ctor({ sampleRate: 16000 });
    const outputCtx = new Ctor({ sampleRate: 24000 });
    inputCtxRef.current = inputCtx;
    outputCtxRef.current = outputCtx;

    // Output graph: source -> gain -> analyser -> speakers
    const analyserNode = outputCtx.createAnalyser();
    analyserNode.fftSize = 256;
    analyserRef.current = analyserNode;

    const outputGain = outputCtx.createGain();
    outputGain.gain.value = volume;
    outputGain.connect(analyserNode);
    analyserNode.connect(outputCtx.destination);
    outputGainRef.current = outputGain;
    setAnalyser(analyserNode);

    // Microphone capture
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    micStreamRef.current = stream;

    const source = inputCtx.createMediaStreamSource(stream);
    // ScriptProcessor is deprecated but is the most portable option across the
    // CDN/importmap runtime this app is deployed to (AudioWorklet needs a
    // separate bundleable worklet file).
    const processor = inputCtx.createScriptProcessor(4096, 1, 1);
    processor.onaudioprocess = (e: AudioProcessingEvent) => {
      const input = e.inputBuffer.getChannelData(0);

      // RMS level for the meters / "listening" indicator
      let sum = 0;
      for (let i = 0; i < input.length; i++) sum += input[i] * input[i];
      const rms = Math.sqrt(sum / input.length);
      onLevelRef.current(rms);

      if (!isMutedRef.current) {
        onChunkRef.current(createBlob(input));
      }
    };
    source.connect(processor);
    processor.connect(inputCtx.destination);
    micSourceRef.current = source;
    processorRef.current = processor;
  }, [volume]);

  /** Decode a base64 PCM chunk and schedule it for gapless playback. */
  const enqueuePcm = useCallback(async (base64: string) => {
    const ctx = outputCtxRef.current;
    const gain = outputGainRef.current;
    if (!ctx || !gain) return;

    const audioBuffer = await decodeAudioData(
      new Uint8Array(base64ToArrayBuffer(base64)),
      ctx,
    );

    const src = ctx.createBufferSource();
    src.buffer = audioBuffer;
    src.connect(gain);

    const startAt = Math.max(nextStartTimeRef.current, ctx.currentTime);
    src.start(startAt);
    nextStartTimeRef.current = startAt + audioBuffer.duration;

    sourcesRef.current.add(src);
    src.onended = () => sourcesRef.current.delete(src);
  }, []);

  /** Stop all in-flight playback (e.g. on user interruption). */
  const stopPlayback = useCallback(() => {
    sourcesRef.current.forEach((s) => {
      try {
        s.stop();
      } catch {
        /* already stopped */
      }
    });
    sourcesRef.current.clear();
    nextStartTimeRef.current = 0;
  }, []);

  /** Two-tone alarm beep used when a timer expires. */
  const playAlarm = useCallback(() => {
    const ctx = outputCtxRef.current;
    const gain = outputGainRef.current;
    if (!ctx || !gain) return;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(440, ctx.currentTime + 0.12);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.24);

    env.gain.setValueAtTime(0.12, ctx.currentTime);
    env.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);

    osc.connect(env);
    env.connect(gain);
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
  }, []);

  const setMuted = useCallback((muted: boolean) => {
    isMutedRef.current = muted;
    setIsMutedState(muted);
    // Also physically disable the mic track so the "listening" indicator
    // reflects reality and the OS shows the mic as off.
    micStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !muted;
    });
  }, []);

  const toggleMuted = useCallback(() => setMuted(!isMutedRef.current), [setMuted]);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    setVolumeState(clamped);
    if (outputGainRef.current) outputGainRef.current.gain.value = clamped;
  }, []);

  const resume = useCallback(() => {
    void inputCtxRef.current?.resume();
    void outputCtxRef.current?.resume();
  }, []);

  const teardown = useCallback(() => {
    try {
      processorRef.current?.disconnect();
      micSourceRef.current?.disconnect();
    } catch {
      /* noop */
    }
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
    micSourceRef.current = null;
    processorRef.current = null;

    sourcesRef.current.forEach((s) => {
      try {
        s.stop();
      } catch {
        /* noop */
      }
    });
    sourcesRef.current.clear();

    void inputCtxRef.current?.close();
    void outputCtxRef.current?.close();
    inputCtxRef.current = null;
    outputCtxRef.current = null;
    analyserRef.current = null;
    outputGainRef.current = null;
    setAnalyser(null);
  }, []);

  return useMemo(
    () => ({
      analyser,
      isMuted,
      volume,
      ensure,
      enqueuePcm,
      stopPlayback,
      playAlarm,
      setMuted,
      toggleMuted,
      setVolume,
      resume,
      teardown,
    }),
    [
      analyser,
      isMuted,
      volume,
      ensure,
      enqueuePcm,
      stopPlayback,
      playAlarm,
      setMuted,
      toggleMuted,
      setVolume,
      resume,
      teardown,
    ],
  );
}

export type AudioEngine = ReturnType<typeof useAudioEngine>;
