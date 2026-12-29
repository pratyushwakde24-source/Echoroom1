import type {
  IRTCClient,
  RTCChannelMessage,
  RTCPeerEvent,
  RTCRole,
  RTCVolumeLevel,
} from './IRTCClient.ts';
import { SimRTCClient } from './sim-engine.ts';

export type AgoraConnectionState = 'disconnected' | 'connecting' | 'live' | 'sim';

interface AgoraTokenResponse {
  mode: 'LIVE' | 'SIM';
  channel: string;
  role: string;
  uid?: number;
  appId?: string;
  expiresAt?: number;
  token: string | null;
  placeholder?: boolean;
  message?: string;
}

/**
 * Real Agora RTC Client built on `agora-rtc-sdk-ng` behind the IRTCClient interface.
 *
 * Honesty contract:
 * - Starts with `mode = 'SIM'` and `connectionState = 'disconnected'`.
 * - Switches to `mode = 'LIVE'` ONLY after fetching a real server-signed token
 *   (not placeholder) AND successfully joining the Agora channel.
 * - Falls back cleanly to `SimRTCClient` on missing credentials, network errors,
 *   or SDK init failure — never crashes or falsely displays LIVE.
 */
export class AgoraRTCClient implements IRTCClient {
  private _mode: 'SIM' | 'LIVE' = 'SIM';
  private _state: AgoraConnectionState = 'disconnected';
  private fallback: SimRTCClient;
  private agoraClient: any = null;
  private localAudioTrack: any = null;
  private channel: string | null = null;
  private appId: string;
  private modeListeners = new Set<(mode: 'SIM' | 'LIVE', state: AgoraConnectionState) => void>();
  private joinListeners = new Set<(peer: RTCPeerEvent) => void>();
  private leaveListeners = new Set<(peer: RTCPeerEvent) => void>();
  private volumeListeners = new Set<(levels: RTCVolumeLevel[]) => void>();
  private messageListeners = new Set<(msg: RTCChannelMessage) => void>();
  private remoteUids = new Set<string>();
  private usingFallback = false;

  constructor(appId: string, simulatedPeers: RTCPeerEvent[] = []) {
    this.appId = appId;
    this.fallback = new SimRTCClient(simulatedPeers);
  }

  get mode(): 'SIM' | 'LIVE' {
    return this._mode;
  }

  get connectionState(): AgoraConnectionState {
    return this._state;
  }

  get realRemoteCount(): number {
    return this.remoteUids.size;
  }

  onModeChange(cb: (mode: 'SIM' | 'LIVE', state: AgoraConnectionState) => void): () => void {
    this.modeListeners.add(cb);
    return () => this.modeListeners.delete(cb);
  }

  private setModeState(mode: 'SIM' | 'LIVE', state: AgoraConnectionState): void {
    if (this._mode === mode && this._state === state) return;
    this._mode = mode;
    this._state = state;
    this.modeListeners.forEach((cb) => cb(mode, state));
  }

  private async activateFallback(channel: string, role: RTCRole): Promise<void> {
    this.usingFallback = true;
    this.setModeState('SIM', 'sim');
    await this.fallback.join(channel, role);
  }

  async join(channel: string, role: RTCRole): Promise<void> {
    if (this.agoraClient) {
      await this.cleanupAgoraClient();
    }
    this.channel = channel;
    this.setModeState('SIM', 'connecting');

    // Only attempt real WebRTC in browser environments
    if (typeof window === 'undefined' || !this.appId) {
      await this.activateFallback(channel, role);
      return;
    }

    try {
      const uid = Math.floor(100_000 + Math.random() * 899_999);
      const res = await fetch(
        `/api/agora/token?channel=${encodeURIComponent(channel)}&role=${encodeURIComponent(role)}&uid=${uid}`,
      );
      if (!res.ok) {
        await this.activateFallback(channel, role);
        return;
      }

      const data = (await res.json()) as AgoraTokenResponse;
      if (!data.token || data.placeholder || data.mode !== 'LIVE' || !data.appId) {
        await this.activateFallback(channel, role);
        return;
      }

      const AgoraRTCModule = await import('agora-rtc-sdk-ng');
      const AgoraRTC = AgoraRTCModule.default ?? AgoraRTCModule;
      AgoraRTC.setLogLevel?.(3); // warning/error only — never print tokens

      const client = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' });
      this.agoraClient = client;

      client.on('user-joined', (user: any) => {
        const peerUid = String(user.uid);
        this.remoteUids.add(peerUid);
        this.joinListeners.forEach((cb) => cb({ uid: peerUid, name: `Participant ${peerUid.slice(-4)}`, role: 'speaker' }));
      });

      client.on('user-left', (user: any) => {
        const peerUid = String(user.uid);
        this.remoteUids.delete(peerUid);
        this.leaveListeners.forEach((cb) => cb({ uid: peerUid }));
      });

      client.on('user-published', async (user: any, mediaType: string) => {
        if (mediaType === 'audio') {
          try {
            await client.subscribe(user, mediaType);
            user.audioTrack?.play();
          } catch {
            // ignore autoplay/subscribe failures gracefully
          }
        }
      });

      client.on('volume-indicator', (volumes: Array<{ uid: number | string; level: number }>) => {
        const normalized: RTCVolumeLevel[] = volumes.map((v) => ({
          uid: String(v.uid),
          level: Math.min(1, Math.max(0, v.level / 100)),
        }));
        if (normalized.length > 0) {
          this.volumeListeners.forEach((cb) => cb(normalized));
        }
      });

      client.on('connection-state-change', (curState: string) => {
        if (curState === 'CONNECTED') {
          this.setModeState('LIVE', 'live');
        } else if (curState === 'RECONNECTING' || curState === 'CONNECTING') {
          this.setModeState(this._mode, 'connecting');
        } else if (curState === 'DISCONNECTED') {
          this.setModeState('SIM', 'disconnected');
        }
      });

      await client.join(data.appId, channel, data.token, data.uid ?? uid);
      client.enableAudioVolumeIndicator?.();
      this.usingFallback = false;
      this.setModeState('LIVE', 'live');
    } catch (err) {
      console.warn(
        '[rtc] Agora LIVE join failed, falling back to SIM:',
        err instanceof Error ? err.message.slice(0, 120) : 'unknown error',
      );
      await this.cleanupAgoraClient();
      await this.activateFallback(channel, role);
    }
  }

  private async cleanupAgoraClient(): Promise<void> {
    if (this.localAudioTrack) {
      try {
        this.localAudioTrack.stop();
        this.localAudioTrack.close();
      } catch {
        // ignore
      }
      this.localAudioTrack = null;
    }
    if (this.agoraClient) {
      try {
        this.agoraClient.removeAllListeners?.();
        await this.agoraClient.leave();
      } catch {
        // ignore
      }
      this.agoraClient = null;
    }
    this.remoteUids.clear();
  }

  async leave(): Promise<void> {
    this.channel = null;
    await this.cleanupAgoraClient();
    await this.fallback.leave();
    this.setModeState('SIM', 'disconnected');
  }

  async publishAudio(_stream?: MediaStream | null): Promise<void> {
    if (this.usingFallback || !this.agoraClient || typeof window === 'undefined') {
      await this.fallback.publishAudio(_stream);
      return;
    }
    try {
      if (!this.localAudioTrack) {
        const AgoraRTCModule = await import('agora-rtc-sdk-ng');
        const AgoraRTC = AgoraRTCModule.default ?? AgoraRTCModule;
        this.localAudioTrack = await AgoraRTC.createMicrophoneAudioTrack();
      }
      await this.agoraClient.publish([this.localAudioTrack]);
    } catch (err) {
      // Permission denied or no mic hardware — keep room alive cleanly
      console.warn(
        '[rtc] Mic publish skipped (permission denied or unavailable):',
        err instanceof Error ? err.message.slice(0, 120) : 'unknown',
      );
      throw err;
    }
  }

  async unpublishAudio(): Promise<void> {
    if (this.agoraClient && this.localAudioTrack) {
      try {
        await this.agoraClient.unpublish([this.localAudioTrack]);
        this.localAudioTrack.stop();
        this.localAudioTrack.close();
      } catch {
        // ignore
      }
      this.localAudioTrack = null;
    }
  }

  onUserJoined(cb: (peer: RTCPeerEvent) => void): () => void {
    this.joinListeners.add(cb);
    const unsubFb = this.fallback.onUserJoined(cb);
    return () => {
      this.joinListeners.delete(cb);
      unsubFb();
    };
  }

  onUserLeft(cb: (peer: RTCPeerEvent) => void): () => void {
    this.leaveListeners.add(cb);
    const unsubFb = this.fallback.onUserLeft(cb);
    return () => {
      this.leaveListeners.delete(cb);
      unsubFb();
    };
  }

  onVolumeIndicator(cb: (levels: RTCVolumeLevel[]) => void): () => void {
    this.volumeListeners.add(cb);
    const unsubFb = this.fallback.onVolumeIndicator(cb);
    return () => {
      this.volumeListeners.delete(cb);
      unsubFb();
    };
  }

  onMessage(cb: (msg: RTCChannelMessage) => void): () => void {
    this.messageListeners.add(cb);
    const unsubFb = this.fallback.onMessage(cb);
    return () => {
      this.messageListeners.delete(cb);
      unsubFb();
    };
  }

  async sendMessage(msg: Omit<RTCChannelMessage, 'id' | 'ts'>): Promise<void> {
    if (!this.channel) return;
    await this.fallback.sendMessage(msg);
  }

  getLatencyMs(): number {
    if (this._mode === 'LIVE' && this.agoraClient) {
      try {
        const stats = this.agoraClient.getRTCStats?.();
        if (stats?.RTT && Number.isFinite(stats.RTT)) {
          return Math.max(10, Math.round(stats.RTT));
        }
      } catch {
        // fallback below
      }
    }
    return this.fallback.getLatencyMs();
  }

  setActiveSpeaker(uid: string | null, energy?: number): void {
    this.fallback.setActiveSpeaker(uid, energy);
  }
}

export function createRTCClient(config: {
  rtcMode?: 'SIM' | 'LIVE';
  agoraAppId?: string | null;
  agoraConfigured?: boolean;
  peers?: RTCPeerEvent[];
}): IRTCClient {
  if ((config.agoraConfigured || config.rtcMode === 'LIVE') && config.agoraAppId) {
    return new AgoraRTCClient(config.agoraAppId, config.peers);
  }
  return new SimRTCClient(config.peers);
}
