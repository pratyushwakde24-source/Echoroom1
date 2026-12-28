export type RTCRole = 'speaker' | 'coach' | 'observer';

export interface RTCPeerEvent {
  uid: string;
  name?: string;
  role?: RTCRole;
}

export interface RTCVolumeLevel {
  uid: string;
  level: number; // 0..1
}

export interface RTCChannelMessage {
  id: string;
  senderId: string;
  text: string;
  type: 'chat' | 'nudge' | 'power_card' | 'coach' | 'system';
  payload?: Record<string, unknown>;
  ts: number;
}

export interface IRTCClient {
  readonly mode: 'SIM' | 'LIVE';
  join(channel: string, role: RTCRole): Promise<void>;
  leave(): Promise<void>;
  publishAudio(stream?: MediaStream | null): Promise<void>;
  onUserJoined(cb: (peer: RTCPeerEvent) => void): () => void;
  onUserLeft(cb: (peer: RTCPeerEvent) => void): () => void;
  onVolumeIndicator(cb: (levels: RTCVolumeLevel[]) => void): () => void;
  onMessage(cb: (msg: RTCChannelMessage) => void): () => void;
  sendMessage(msg: Omit<RTCChannelMessage, 'id' | 'ts'>): Promise<void>;
  getLatencyMs(): number;
  setActiveSpeaker(uid: string | null, energy?: number): void;
}
