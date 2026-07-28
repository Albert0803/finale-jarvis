export interface AudioVisualizerProps {
  analyser: AnalyserNode | null;
  isActive: boolean;
}

export interface JarvisRingProps {
  rotation: number;
  size: number;
  dashed?: boolean;
  reverse?: boolean;
  speed?: number;
}

export type PanelSide = 'left' | 'right';

export type PanelContent = {
  title: string;
  // Text | Image URL | Map query | ISO date string for timer | empty
  type: 'text' | 'image' | 'map' | 'timer' | 'empty';
  content: string;
};

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'error';

/** A single line of live transcription (user speech or JARVIS reply). */
export interface TranscriptEntry {
  id: string;
  role: 'user' | 'jarvis';
  text: string;
  /** True while the segment is still streaming in. */
  partial: boolean;
  timestamp: number;
}

export interface SystemMetrics {
  uptimeLabel: string;
  latencyLabel: string;
  packets: number;
  micPercent: number;
}
