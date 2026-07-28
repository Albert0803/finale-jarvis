import React, { useState } from 'react';
import HexagonBackground from './components/HexagonBackground';
import ArcReactor from './components/ArcReactor';
import JarvisVisualizer from './components/JarvisVisualizer';
import Clock from './components/Clock';
import HudPanel from './components/HudPanel';
import TranscriptPanel from './components/TranscriptPanel';
import ControlBar from './components/ControlBar';
import { useJarvis } from './hooks/useJarvis';
import { DEFAULT_VOICE, VOICE_OPTIONS } from './config';
import type { VoiceId } from './config';

const LANGUAGES = [
  { id: '', label: 'Auto' },
  { id: 'fr-FR', label: 'Français' },
  { id: 'en-US', label: 'English' },
];

const App: React.FC = () => {
  const [voice, setVoice] = useState<VoiceId>(DEFAULT_VOICE);
  const [transcriptionLanguage, setTranscriptionLanguage] = useState('');

  const jarvis = useJarvis({ voice, transcriptionLanguage });
  const { status, error, audio } = jarvis;
  const connected = status === 'connected';
  const showOverlay = status !== 'connected';

  return (
    <div className="relative w-screen h-screen bg-black overflow-hidden flex items-center justify-center">
      <HexagonBackground />
      <Clock />

      {/* HUD Panels */}
      {connected && (
        <HudPanel
          side="left"
          data={jarvis.leftPanel}
          isExpired={jarvis.leftPanel.type === 'timer' ? jarvis.timer.state.isExpired : undefined}
          onDismiss={jarvis.leftPanel.type === 'timer' ? jarvis.timer.dismiss : undefined}
        />
      )}
      {connected && <HudPanel side="right" data={jarvis.rightPanel} />}

      {/* Decorative Corners */}
      <div className="absolute top-10 left-10 w-32 h-32 border-l-2 border-t-2 border-cyan-500 rounded-tl-3xl opacity-60 pointer-events-none" />
      <div className="absolute top-10 right-10 w-32 h-32 border-r-2 border-t-2 border-cyan-500 rounded-tr-3xl opacity-60 pointer-events-none" />
      <div className="absolute bottom-10 left-10 w-32 h-32 border-l-2 border-b-2 border-cyan-500 rounded-bl-3xl opacity-60 pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-32 h-32 border-r-2 border-b-2 border-cyan-500 rounded-br-3xl opacity-60 pointer-events-none" />

      <div className="relative z-10 flex flex-col items-center">
        {/* Main Interface */}
        <div className="relative scale-[0.55] sm:scale-75 md:scale-90 lg:scale-100 origin-center">
          <ArcReactor
            isListening={jarvis.isListening}
            isSpeaking={jarvis.isSpeaking}
            status={status}
          />
          <JarvisVisualizer analyser={audio.analyser} isActive={connected} />
        </div>

        {/* Controls + metrics */}
        <ControlBar
          status={status}
          metrics={jarvis.metrics}
          isMuted={audio.isMuted}
          volume={audio.volume}
          onToggleMute={audio.toggleMuted}
          onVolume={audio.setVolume}
          onDisconnect={status === 'error' ? jarvis.connect : jarvis.disconnect}
        />
      </div>

      {/* Live captions + log */}
      <TranscriptPanel
        transcript={jarvis.transcript}
        isSpeaking={jarvis.isSpeaking}
        visible={connected}
      />

      {/* Start / error / connecting overlay */}
      {showOverlay && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-50 backdrop-blur-sm">
          <div className="text-center max-w-md px-6">
            <h2 className="text-2xl font-black tracking-[0.3em] text-cyan-400 drop-shadow-[0_0_10px_rgba(0,240,255,0.8)] mb-2">
              J.A.R.V.I.S.
            </h2>
            <p className="text-cyan-600 text-xs tracking-[0.3em] mb-8">
              JUST A RATHER VERY INTELLIGENT SYSTEM
            </p>

            {status === 'connecting' ? (
              <div className="flex flex-col items-center gap-4">
                <div className="w-10 h-10 border-2 border-cyan-700 border-t-cyan-300 rounded-full animate-spin" />
                <p className="text-cyan-400 tracking-[0.3em] text-sm animate-pulse">CONNEXION EN COURS…</p>
              </div>
            ) : (
              <>
                {/* Voice selection */}
                <div className="mb-5 text-left">
                  <label className="block text-[10px] text-cyan-700 tracking-[0.3em] mb-2">VOIX DE J.A.R.V.I.S.</label>
                  <select
                    value={voice}
                    onChange={(e) => setVoice(e.target.value as VoiceId)}
                    className="w-full bg-black/60 border border-cyan-700/60 text-cyan-200 text-sm px-3 py-2 rounded tracking-wider focus:outline-none focus:border-cyan-400"
                  >
                    {VOICE_OPTIONS.map((v) => (
                      <option key={v.id} value={v.id} className="bg-black">
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Language selection */}
                <div className="mb-8 text-left">
                  <label className="block text-[10px] text-cyan-700 tracking-[0.3em] mb-2">LANGUE DES SOUS-TITRES</label>
                  <select
                    value={transcriptionLanguage}
                    onChange={(e) => setTranscriptionLanguage(e.target.value)}
                    className="w-full bg-black/60 border border-cyan-700/60 text-cyan-200 text-sm px-3 py-2 rounded tracking-wider focus:outline-none focus:border-cyan-400"
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l.id} value={l.id} className="bg-black">
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  onClick={jarvis.connect}
                  className="group relative px-8 py-4 bg-transparent border-2 border-cyan-500 text-cyan-500 font-bold tracking-[0.2em] uppercase transition-all hover:bg-cyan-500/10 hover:shadow-[0_0_20px_#00f0ff]"
                >
                  <span className="absolute inset-0 w-full h-full border-t border-b border-cyan-300 scale-x-0 group-hover:scale-x-100 transition-transform duration-300" />
                  {status === 'error' ? 'Réessayer' : 'Initialisation du système'}
                </button>

                <p className="mt-6 text-[10px] text-cyan-700 tracking-[0.2em]">
                  AUTORISE LE MICRO, PARLE ENSUITE NATURELLEMENT
                </p>
              </>
            )}

            {error && (
              <p className="mt-4 text-red-400 tracking-[0.2em] text-xs bg-red-900/20 p-3 border border-red-500/50 rounded">
                {error}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
