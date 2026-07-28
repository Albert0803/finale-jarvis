import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { TranscriptEntry } from '../types';

interface TranscriptPanelProps {
  transcript: TranscriptEntry[];
  isSpeaking: boolean;
  visible: boolean;
}

/**
 * Live captions + scrollable conversation log.
 * Shows the active partial segment as a big caption and keeps a collapsible
 * history of finalized turns.
 */
const TranscriptPanel: React.FC<TranscriptPanelProps> = ({ transcript, isSpeaking, visible }) => {
  const [expanded, setExpanded] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);

  const lastUser = useMemo(() => {
    for (let i = transcript.length - 1; i >= 0; i--) {
      if (transcript[i].role === 'user') return transcript[i];
    }
    return null;
  }, [transcript]);

  const lastJarvis = useMemo(() => {
    for (let i = transcript.length - 1; i >= 0; i--) {
      if (transcript[i].role === 'jarvis') return transcript[i];
    }
    return null;
  }, [transcript]);

  // Auto-scroll the expanded log to the bottom.
  useEffect(() => {
    if (expanded && logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [transcript, expanded]);

  if (!visible) return null;

  return (
    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-40 w-[min(720px,92vw)] flex flex-col items-center gap-2">
      {/* Live caption */}
      <div className="w-full bg-black/50 backdrop-blur-md border border-cyan-500/30 rounded-lg px-5 py-3 shadow-[0_0_30px_rgba(0,240,255,0.08)]">
        {(isSpeaking ? lastJarvis : lastUser) ? (
          <div className="min-h-[1.6em]">
            <span className={`text-[10px] tracking-[0.3em] mr-2 align-middle ${isSpeaking ? 'text-cyan-300' : 'text-cyan-600'}`}>
              {isSpeaking ? 'J.A.R.V.I.S.' : 'VOUS'}
            </span>
            <span className="text-cyan-100 text-lg font-mono tracking-wide align-middle">
              {(isSpeaking ? lastJarvis : lastUser)?.text}
              <Caret active={isSpeaking || Boolean(lastUser?.partial)} />
            </span>
          </div>
        ) : (
          <div className="text-cyan-700 text-sm font-mono tracking-widest text-center">
            PARLEZ — J'ÉCOUTE
          </div>
        )}
      </div>

      {/* Log toggle */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="text-[10px] tracking-[0.3em] text-cyan-500 hover:text-cyan-300 border border-cyan-800/60 px-3 py-1 rounded bg-black/40"
      >
        {expanded ? '▲ MASQUER LE JOURNAL' : '▼ JOURNAL DE CONVERSATION'}
      </button>

      {expanded && (
        <div
          ref={logRef}
          className="w-full max-h-40 overflow-y-auto bg-black/60 backdrop-blur-md border border-cyan-500/20 rounded-lg p-3 font-mono text-sm space-y-1.5 scroll-thin"
        >
          {transcript.length === 0 && (
            <p className="text-cyan-700 text-center">Aucun échange pour le moment.</p>
          )}
          {transcript.map((e) => (
            <div key={e.id} className={`flex gap-2 ${e.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <span className={`text-[9px] tracking-widest mt-1 shrink-0 ${e.role === 'user' ? 'text-cyan-600' : 'text-cyan-300'}`}>
                {e.role === 'user' ? 'VOUS' : 'JARVIS'}
              </span>
              <span className={e.role === 'user' ? 'text-cyan-200' : 'text-cyan-100'}>
                {e.text}
                {e.partial && <Caret active />}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const Caret: React.FC<{ active: boolean }> = ({ active }) =>
  active ? <span className="inline-block w-2 h-4 ml-1 bg-cyan-400 animate-pulse align-middle" /> : null;

export default React.memo(TranscriptPanel);
