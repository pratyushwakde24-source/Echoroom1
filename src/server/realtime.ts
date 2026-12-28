import type { Response } from 'express';

type ChannelKey = string;

interface SSEClient {
  id: string;
  res: Response;
}

class RealtimeHub {
  private channels = new Map<ChannelKey, Set<SSEClient>>();

  subscribe(channelKey: ChannelKey, res: Response): () => void {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const client: SSEClient = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      res,
    };

    if (!this.channels.has(channelKey)) {
      this.channels.set(channelKey, new Set());
    }
    this.channels.get(channelKey)!.add(client);

    // Send connected heartbeat
    res.write(`event: connected\ndata: ${JSON.stringify({ channel: channelKey, ts: Date.now() })}\n\n`);

    const keepAlive = setInterval(() => {
      try {
        res.write(`: ping ${Date.now()}\n\n`);
      } catch {
        clearInterval(keepAlive);
      }
    }, 20_000);

    return () => {
      clearInterval(keepAlive);
      this.channels.get(channelKey)?.delete(client);
      if (this.channels.get(channelKey)?.size === 0) {
        this.channels.delete(channelKey);
      }
    };
  }

  broadcast(channelKey: ChannelKey, event: string, payload: unknown): void {
    const clients = this.channels.get(channelKey);
    if (!clients || clients.size === 0) return;
    const serialized = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of clients) {
      try {
        client.res.write(serialized);
      } catch {
        clients.delete(client);
      }
    }
  }
}

export const realtimeHub = new RealtimeHub();
