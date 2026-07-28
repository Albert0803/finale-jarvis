import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  JARVIS_MODEL,
  SYSTEM_INSTRUCTION,
  manageTimerFunction,
  updateScreenFunction,
} from '../config';
import type { VoiceId } from '../config';
import type {
  ConnectionStatus,
  PanelContent,
  PanelSide,
  TranscriptEntry,
} from '../types';
import { useAudioEngine } from './useAudioEngine';
import { useJarvisTimer } from './useJarvisTimer';
import { useSystemMetrics } from './useSystemMetrics';

const EMPTY_PANEL: PanelContent = { title: '', type: 'empty', content: '' };
const MIC_LISTEN_THRESHOLD = 0.012;

export interface UseJarvisOptions {
  voice: VoiceId;
  /** BCP-47 language hint for transcription; empty string = auto-detect. */
  transcriptionLanguage: string;
}

export function useJarvis({ voice, transcriptionLanguage }: UseJarvisOptions) {
  const [status, setStatus] = useState<ConnectionStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  const [leftPanel, setLeftPanel] = useState<PanelContent>(EMPTY_PANEL);
  const [rightPanel, setRightPanel] = useState<PanelContent>(EMPTY_PANEL);

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [micLevel, setMicLevel] = useState(0);

  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);

  const sessionRef = useRef<Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null>(null);
  const statusRef = useRef<ConnectionStatus>('idle');
  statusRef.current = status;

  const timer = useJarvisTimer();

  // Captured audio frames -> Gemini; mic level -> meters/listening indicator.
  const audio = useAudioEngine(
    (blob) => sessionRef.current?.sendRealtimeInput({ media: blob }),
    (level) => setMicLevel(level),
  );

  const metrics = useSystemMetrics(status === 'connected', micLevel);

  const isListening = micLevel > MIC_LISTEN_THRESHOLD && !audio.isMuted;

  // --- Transcript streaming -------------------------------------------------
  const appendTranscript = useCallback(
    (role: 'user' | 'jarvis', delta: string, finished: boolean) => {
      if (!delta) return;
      setTranscript((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.role === role && last.partial) {
          const updated: TranscriptEntry = {
            ...last,
            text: last.text + delta,
            partial: !finished,
          };
          return [...prev.slice(0, -1), updated];
        }
        const entry: TranscriptEntry = {
          id: `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          role,
          text: delta,
          partial: !finished,
          timestamp: Date.now(),
        };
        return [...prev, entry].slice(-60);
      });
    },
    [],
  );

  // --- Tool call handling ---------------------------------------------------
  const handleToolCall = useCallback(
    (message: LiveServerMessage) => {
      const calls = message.toolCall?.functionCalls ?? [];
      const responses = calls.map((fc) => {
        if (fc.name === 'update_screen') {
          const args = fc.args as {
            panel: PanelSide;
            type: PanelContent['type'];
            title?: string;
            content?: string;
          };
          const content: PanelContent = {
            title: args.title ?? '',
            type: args.type,
            content: args.content ?? '',
          };
          if (args.panel === 'left') setLeftPanel(content);
          else setRightPanel(content);
          return { id: fc.id, name: fc.name, response: { result: 'Screen updated' } };
        }
        if (fc.name === 'manage_timer') {
          const args = fc.args as { seconds: number; label: string };
          const seconds = Math.max(0, args.seconds);
          timer.start(seconds, args.label);
          const target = new Date(Date.now() + seconds * 1000).toISOString();
          setLeftPanel({
            type: 'timer',
            title: (args.label || 'MINUTEUR').toUpperCase(),
            content: target,
          });
          return { id: fc.id, name: fc.name, response: { result: 'Timer set' } };
        }
        return { id: fc.id, name: fc.name, response: { result: 'Unknown tool' } };
      });
      sessionRef.current?.sendToolResponse({ functionResponses: responses });
    },
    [timer],
  );

  // --- Connection lifecycle -------------------------------------------------
  const connect = useCallback(async () => {
    if (statusRef.current === 'connecting' || statusRef.current === 'connected') return;
    setStatus('connecting');
    setError(null);

    try {
      const apiKey = process.env.API_KEY ?? process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("Clé API Gemini manquante (GEMINI_API_KEY).");
      }

      await audio.ensure();
      audio.resume(); // contexts were created inside a user gesture (button click)

      const ai = new GoogleGenAI({ apiKey });
      const session = await ai.live.connect({
        model: JARVIS_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } },
          },
          inputAudioTranscription: transcriptionLanguage
            ? { languageCodes: [transcriptionLanguage] }
            : {},
          outputAudioTranscription: transcriptionLanguage
            ? { languageCodes: [transcriptionLanguage] }
            : {},
          tools: [
            { googleSearch: {} },
            { functionDeclarations: [updateScreenFunction, manageTimerFunction] },
          ],
          systemInstruction: SYSTEM_INSTRUCTION,
        },
        callbacks: {
          onopen: () => {
            // Audio capture is already running; nothing else to bootstrap.
          },
          onmessage: (message: LiveServerMessage) => {
            metrics.notePacket();

            if (message.toolCall) {
              handleToolCall(message);
              return;
            }

            const sc = message.serverContent;
            if (!sc) return;

            if (sc.inputTranscription?.text) {
              appendTranscript('user', sc.inputTranscription.text, Boolean(sc.inputTranscription.finished));
            }
            if (sc.outputTranscription?.text) {
              appendTranscript('jarvis', sc.outputTranscription.text, Boolean(sc.outputTranscription.finished));
            }

            const base64 = sc.modelTurn?.parts?.[0]?.inlineData?.data;
            if (base64) {
              setIsSpeaking(true);
              metrics.noteOutput();
              void audio.enqueuePcm(base64);
            }

            if (sc.interrupted) {
              audio.stopPlayback();
              setIsSpeaking(false);
            }
            if (sc.turnComplete) {
              setIsSpeaking(false);
            }
          },
          onclose: () => {
            statusRef.current = 'idle';
            setStatus('idle');
            setIsSpeaking(false);
            sessionRef.current = null;
          },
          onerror: (err) => {
            console.error('J.A.R.V.I.S. session error', err);
            setError('Erreur de protocole de connexion.');
            setStatus('error');
            sessionRef.current = null;
          },
        },
      });

      sessionRef.current = session;
      setStatus('connected');
    } catch (e) {
      console.error('J.A.R.V.I.S. initialization failed', e);
      const msg = e instanceof Error ? e.message : String(e);
      const friendly =
        /permission|not-allowed|allowed/i.test(msg)
          ? 'Accès au microphone refusé. Autorise le micro dans le navigateur.'
          : /api key|manquante/i.test(msg)
            ? 'Clé API Gemini manquante ou invalide.'
            : "Échec de l'initialisation. Réessaie.";
      setError(friendly);
      setStatus('error');
      audio.teardown();
    }
  }, [audio, voice, transcriptionLanguage, metrics, handleToolCall, appendTranscript]);

  const disconnect = useCallback(() => {
    try {
      sessionRef.current?.close();
    } catch {
      /* noop */
    }
    sessionRef.current = null;
    audio.teardown();
    timer.clear();
    setStatus('idle');
    setIsSpeaking(false);
    setLeftPanel(EMPTY_PANEL);
    setRightPanel(EMPTY_PANEL);
  }, [audio, timer]);

  // Sound the alarm beep while the timer is expired and not yet dismissed.
  useEffect(() => {
    if (timer.state.isExpired && !timer.state.isDismissed) {
      audio.playAlarm();
      const id = setInterval(() => audio.playAlarm(), 1500);
      return () => clearInterval(id);
    }
    return undefined;
    // Depend on the stable alarm method + the boolean expiry flags so the
    // interval is not torn down/recreated on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timer.state.isExpired, timer.state.isDismissed, audio.playAlarm]);

  // Cleanup on unmount.
  useEffect(() => {
    const teardown = audio.teardown;
    return () => {
      try {
        sessionRef.current?.close();
      } catch {
        /* noop */
      }
      teardown();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audio.teardown]);

  return {
    status,
    error,
    audio,
    leftPanel,
    rightPanel,
    transcript,
    isSpeaking,
    isListening,
    micLevel,
    timer,
    metrics: metrics.metrics,
    connect,
    disconnect,
  };
}

export type Jarvis = ReturnType<typeof useJarvis>;
