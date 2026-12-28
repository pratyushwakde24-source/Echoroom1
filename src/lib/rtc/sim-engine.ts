import type {
  IRTCClient,
  RTCChannelMessage,
  RTCPeerEvent,
  RTCRole,
  RTCVolumeLevel,
} from './IRTCClient.ts';

/**
 * Simulated Real-Time Communication Engine.
 * Runs deterministically with zero API keys: emits join/leave events,
 * volume indicators synced to whoever is speaking, 40-120ms latency jitter,
 * and reliable in-channel message routing.
 */
export class SimRTCClient implements IRTCClient {
  readonly mode = 'SIM' as const;

  private channel: string | null = null;
  private joined = false;
  private activeSpeakerUid: string | null = null;
  private activeEnergy = 0.72;
  private latencyMs = 64;
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private tickCount = 0;

  private joinListeners = new Set<(peer: RTCPeerEvent) => void>();
  private leaveListeners = new Set<(peer: RTCPeerEvent) => void>();
  private volumeListeners = new Set<(levels: RTCVolumeLevel[]) => void>();
  private messageListeners = new Set<(msg: RTCChannelMessage) => void>();
  private simulatedPeers: RTCPeerEvent[] = [];

  constructor(simulatedPeers: RTCPeerEvent[] = []) {
    this.simulatedPeers = simulatedPeers;
  }

  async join(channel: string, _role: RTCRole): Promise<void> {
    this.channel = channel;
    this.joined = true;
    this.tickCount = 0;

    // Emit initial join events on a crisp schedule
    for (const peer of this.simulatedPeers) {
      this.joinListeners.forEach((cb) => cb(peer));
    }

    if (this.tickTimer) clearInterval(this.tickTimer);
    this.tickTimer = setInterval(() => {
      this.emitTick();
    }, 240);
  }

  async leave(): Promise<void> {
    this.joined = false;
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    for (const peer of this.simulatedPeers) {
      this.leaveListeners.forEach((cb) => cb(peer));
    }
    this.channel = null;
  }

  async publishAudio(_stream?: MediaStream | null): Promise<void> {
    // In SIM mode, local audio energy is driven by microphone analyser or tap-to-speak
    return;
  }

  onUserJoined(cb: (peer: RTCPeerEvent) => void): () => void {
    this.joinListeners.add(cb);
    return () => this.joinListeners.delete(cb);
  }

  onUserLeft(cb: (peer: RTCPeerEvent) => void): () => void {
    this.leaveListeners.add(cb);
    return () => this.leaveListeners.delete(cb);
  }

  onVolumeIndicator(cb: (levels: RTCVolumeLevel[]) => void): () => void {
    this.volumeListeners.add(cb);
    return () => this.volumeListeners.delete(cb);
  }

  onMessage(cb: (msg: RTCChannelMessage) => void): () => void {
    this.messageListeners.add(cb);
    return () => this.messageListeners.delete(cb);
  }

  async sendMessage(msg: Omit<RTCChannelMessage, 'id' | 'ts'>): Promise<void> {
    if (!this.joined && !this.channel) {
      return;
    }
    const fullMsg: RTCChannelMessage = {
      ...msg,
      id: `sim-msg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      ts: Date.now(),
    };
    this.messageListeners.forEach((cb) => cb(fullMsg));
  }

  getLatencyMs(): number {
    return this.latencyMs;
  }

  setActiveSpeaker(uid: string | null, energy = 0.78): void {
    this.activeSpeakerUid = uid;
    this.activeEnergy = Math.min(1, Math.max(0.05, energy));
  }

  /**
   * Exposed for deterministic testing and immediate UI pulses.
   */
  emitTick(): void {
    this.tickCount += 1;
    // Keep simulated latency smoothly inside 40-120ms
    const wave = Math.sin(this.tickCount * 0.7) * 28;
    const micro = ((this.tickCount * 17) % 19) - 9;
    this.latencyMs = Math.min(120, Math.max(40, Math.round(72 + wave + micro)));

    const levels: RTCVolumeLevel[] = [];
    if (this.activeSpeakerUid) {
      const pulse = 0.55 + 0.45 * Math.abs(Math.sin(this.tickCount * 1.4));
      levels.push({
        uid: this.activeSpeakerUid,
        level: Number(Math.min(1, this.activeEnergy * pulse).toFixed(2)),
      });
    }
    for (const peer of this.simulatedPeers) {
      if (peer.uid !== this.activeSpeakerUid) {
        levels.push({ uid: peer.uid, level: 0.02 });
      }
    }
    this.volumeListeners.forEach((cb) => cb(levels));
  }
}
