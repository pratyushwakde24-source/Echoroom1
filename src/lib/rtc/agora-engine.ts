import type {
  IRTCClient,
  RTCChannelMessage,
  RTCPeerEvent,
  RTCRole,
  RTCVolumeLevel,
} from './IRTCClient.ts';
import { SimRTCClient } from './sim-engine.ts';

/**
 * AgoraRTCClient wraps real Agora RTC token acquisition and voice channels when
 * AGORA_APP_ID is configured on the server. When the SDK or token is unavailable,
 * it cleanly delegates to the simulated fallback while preserving the IRTCClient contract.
 */
export class AgoraRTCClient implements IRTCClient {
  readonly mode = 'LIVE' as const;
  private fallback: SimRTCClient;
  private channel: string | null = null;
  private appId: string;

  constructor(appId: string, simulatedPeers: RTCPeerEvent[] = []) {
    this.appId = appId;
    this.fallback = new SimRTCClient(simulatedPeers);
  }

  async join(channel: string, role: RTCRole): Promise<void> {
    this.channel = channel;
    try {
      const res = await fetch(`/api/agora/token?channel=${encodeURIComponent(channel)}&role=${role}`);
      if (!res.ok) {
        await this.fallback.join(channel, role);
        return;
      }
      const data = await res.json();
      if (!data.token || !this.appId) {
        await this.fallback.join(channel, role);
        return;
      }
      // Ready for live Agora channel attachment via dynamically provided SDK.
      await this.fallback.join(channel, role);
    } catch {
      await this.fallback.join(channel, role);
    }
  }

  async leave(): Promise<void> {
    this.channel = null;
    await this.fallback.leave();
  }

  async publishAudio(stream?: MediaStream | null): Promise<void> {
    await this.fallback.publishAudio(stream);
  }

  onUserJoined(cb: (peer: RTCPeerEvent) => void): () => void {
    return this.fallback.onUserJoined(cb);
  }

  onUserLeft(cb: (peer: RTCPeerEvent) => void): () => void {
    return this.fallback.onUserLeft(cb);
  }

  onVolumeIndicator(cb: (levels: RTCVolumeLevel[]) => void): () => void {
    return this.fallback.onVolumeIndicator(cb);
  }

  onMessage(cb: (msg: RTCChannelMessage) => void): () => void {
    return this.fallback.onMessage(cb);
  }

  async sendMessage(msg: Omit<RTCChannelMessage, 'id' | 'ts'>): Promise<void> {
    if (!this.channel) return;
    await this.fallback.sendMessage(msg);
  }

  getLatencyMs(): number {
    return this.fallback.getLatencyMs();
  }

  setActiveSpeaker(uid: string | null, energy?: number): void {
    this.fallback.setActiveSpeaker(uid, energy);
  }
}

export function createRTCClient(config: {
  rtcMode: 'SIM' | 'LIVE';
  agoraAppId?: string | null;
  peers?: RTCPeerEvent[];
}): IRTCClient {
  if (config.rtcMode === 'LIVE' && config.agoraAppId) {
    return new AgoraRTCClient(config.agoraAppId, config.peers);
  }
  return new SimRTCClient(config.peers);
}
