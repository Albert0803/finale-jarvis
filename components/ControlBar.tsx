import React from 'react';
import type { ConnectionStatus, SystemMetrics } from '../types';

interface ControlBarProps {
  status: ConnectionStatus;
  metrics: SystemMetrics;
  isMuted: boolean;
  volume: number;
  onToggleMute: () => void;
  onVolume: (v: number) => void;
  onDisconnect: () => void;
}

const StatusMetric: React.FC<{ label: string; value: string; danger?: boolean }> = ({ label, value, danger }) => (
  <div className="flex flex-col items-center min-w-[64px]">
    <span className="text-[9px] text-cyan-700 tracking-[0.2em] mb-1">{label}</span>
    <span
      className={`text-sm font-bold tracking-wider tabular-nums drop-shadow-[0_0_5px_rgba(0,240,255,0.4)] ${
        danger ? 'text-amber-400' : 'text-cyan-300'
      }`}
    >
      {value}
    </span>
  </div>
);

const Divider = () => <div className="w-px h-8 bg-cyan-800/50 mx-1" />;

/**
 * Bottom HUD strip: real system metrics + mute / volume / disconnect controls.
 */
const ControlBar: React.FC<ControlBarProps> = ({
  status,
  metrics,
  isMuted,
  volume,
  onToggleMute,
  onVolume,
  onDisconnect,
}) => {
  const connected = status === 'connected';
  const statusLabel =
    status === 'connected' ? 'EN LIGNE' : status === 'connecting' ? 'CONNEXION…' : status === 'error' ? 'ERREUR' : 'HORS LIGNE';

  return (
    <div className="mt-10 flex items-center gap-3 px-5 py-3 bg-black/40 backdrop-blur-md border border-cyan-700/40 rounded-xl">
      <StatusMetric label="STATUT" value={statusLabel} danger={status === 'error'} />
      <Divider />
      <StatusMetric label="UPTIME" value={connected ? metrics.uptimeLabel : '—'} />
      <StatusMetric label="LATENCE" value={connected ? metrics.latencyLabel : '—'} />
      <StatusMetric label="PAQUETS" value={connected ? String(metrics.packets) : '0'} />
      <Divider />

      {/* Mic level meter */}
      <div className="flex flex-col items-center min-w-[72px]">
        <span className="text-[9px] text-cyan-700 tracking-[0.2em] mb-1">NIVEAU MICRO</span>
        <div className="w-16 h-2 bg-cyan-900/40 rounded-full overflow-hidden border border-cyan-800/40">
          <div
            className="h-full bg-cyan-400 transition-[width] duration-100"
            style={{ width: `${connected ? metrics.micPercent : 0}%`, boxShadow: '0 0 8px #00f0ff' }}
          />
        </div>
      </div>

      <Divider />

      {/* Mute */}
      <button
        onClick={onToggleMute}
        disabled={!connected}
        title={isMuted ? 'Réactiver le micro' : 'Couper le micro'}
        className={`px-3 py-2 border rounded-lg text-xs tracking-widest transition-all disabled:opacity-30 ${
          isMuted
            ? 'border-amber-500 text-amber-400 bg-amber-500/10'
            : 'border-cyan-700 text-cyan-300 hover:bg-cyan-500/10'
        }`}
      >
        {isMuted ? '🔇 MUET' : '🎙 MIC'}
      </button>

      {/* Volume */}
      <div className="flex flex-col items-center">
        <span className="text-[9px] text-cyan-700 tracking-[0.2em] mb-1">VOLUME</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={(e) => onVolume(parseFloat(e.target.value))}
          className="w-24 accent-cyan-400"
          aria-label="Volume J.A.R.V.I.S."
        />
      </div>

      <Divider />

      {/* Disconnect / reconnect */}
      <button
        onClick={onDisconnect}
        disabled={!connected && status !== 'error'}
        className="px-3 py-2 border border-red-700/60 text-red-400 text-xs tracking-widest rounded-lg hover:bg-red-500/10 transition-all disabled:opacity-30"
      >
        {status === 'error' ? 'RÉESSAYER' : 'REDÉMARRER'}
      </button>
    </div>
  );
};

export default React.memo(ControlBar);
