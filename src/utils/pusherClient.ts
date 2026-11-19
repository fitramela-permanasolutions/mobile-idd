/**
 * Lightweight native WebSocket client implementing Pusher Channels Protocol v7.
 * Shares the exact same Pusher credentials (`pusher_key` & `pusher_cluster`)
 * as the `paas` web portal for 100% synchronized real-time notifications,
 * project chat, project comments, and task discussions without Node polyfills.
 */

type EventCallback = (data: any) => void;

class PusherRealtimeClient {
  private ws: WebSocket | null = null;
  private key = '';
  private cluster = 'ap1';
  private isConnected = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private shouldReconnect = false;
  private listeners = new Map<string, Map<string, Set<EventCallback>>>();

  connect(key: string, cluster: string): void {
    const cleanKey = (key || '').trim();
    const cleanCluster = (cluster || 'ap1').trim();
    if (!cleanKey) return;

    if (this.ws && this.key === cleanKey && this.cluster === cleanCluster && this.shouldReconnect) {
      return;
    }

    this.disconnect();
    this.key = cleanKey;
    this.cluster = cleanCluster;
    this.shouldReconnect = true;
    this.openSocket();
  }

  private openSocket(): void {
    if (!this.shouldReconnect || !this.key) return;
    const url = `wss://ws-${this.cluster}.pusher.com/app/${this.key}?protocol=7&client=js&version=8.4.0&flash=false`;

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        if (this.pingTimer) clearInterval(this.pingTimer);
        this.pingTimer = setInterval(() => {
          if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ event: 'pusher:ping', data: {} }));
          }
        }, 25000);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data || '{}'));
          const eventName: string = msg.event || '';
          const channel: string = msg.channel || '';

          if (eventName === 'pusher:connection_established') {
            this.isConnected = true;
            // Resubscribe all registered channels
            this.listeners.forEach((_, ch) => {
              this.sendSubscribe(ch);
            });
            return;
          }

          if (eventName === 'pusher:ping') {
            ws.send(JSON.stringify({ event: 'pusher:pong', data: {} }));
            return;
          }

          if (channel && eventName && this.listeners.has(channel)) {
            const eventMap = this.listeners.get(channel)!;
            const cbs = eventMap.get(eventName);
            if (cbs && cbs.size > 0) {
              let parsedData = msg.data;
              if (typeof parsedData === 'string') {
                try {
                  parsedData = JSON.parse(parsedData);
                } catch {
                  // keep string
                }
              }
              cbs.forEach((cb) => {
                try {
                  cb(parsedData);
                } catch {
                  // isolate listener errors
                }
              });
            }
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        // handled by onclose reconnect
      };

      ws.onclose = () => {
        this.isConnected = false;
        if (this.pingTimer) {
          clearInterval(this.pingTimer);
          this.pingTimer = null;
        }
        if (this.shouldReconnect) {
          if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
          this.reconnectTimer = setTimeout(() => this.openSocket(), 4000);
        }
      };
    } catch {
      if (this.shouldReconnect) {
        this.reconnectTimer = setTimeout(() => this.openSocket(), 5000);
      }
    }
  }

  private sendSubscribe(channel: string): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.isConnected) {
      this.ws.send(
        JSON.stringify({
          event: 'pusher:subscribe',
          data: { channel },
        })
      );
    }
  }

  private sendUnsubscribe(channel: string): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.isConnected) {
      this.ws.send(
        JSON.stringify({
          event: 'pusher:unsubscribe',
          data: { channel },
        })
      );
    }
  }

  subscribe(channel: string, eventName: string, callback: EventCallback): () => void {
    const isNewChannel = !this.listeners.has(channel);
    if (isNewChannel) {
      this.listeners.set(channel, new Map());
    }
    const eventMap = this.listeners.get(channel)!;
    if (!eventMap.has(eventName)) {
      eventMap.set(eventName, new Set());
    }
    eventMap.get(eventName)!.add(callback);

    if (isNewChannel) {
      this.sendSubscribe(channel);
    }

    return () => {
      const eMap = this.listeners.get(channel);
      if (!eMap) return;
      const set = eMap.get(eventName);
      if (set) {
        set.delete(callback);
        if (set.size === 0) eMap.delete(eventName);
      }
      if (eMap.size === 0) {
        this.listeners.delete(channel);
        this.sendUnsubscribe(channel);
      }
    };
  }

  disconnect(): void {
    this.shouldReconnect = false;
    this.isConnected = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }
}

export const pusherClient = new PusherRealtimeClient();
