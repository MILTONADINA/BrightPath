/**
 * WebSocket client for real-time communication
 */
export class WebSocketClient {
  private ws: WebSocket | null = null;
  private url: string;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private listeners: Set<(data: unknown) => void> = new Set();
  private reconnectTimeoutId: ReturnType<typeof setTimeout> | null = null;

  constructor(url: string) {
    this.url = url;
  }

  async connect() {
    if (this.ws?.readyState === WebSocket.OPEN) return;

    try {
      this.ws = new WebSocket(this.url);

      this.ws.onopen = () => {
        this.reconnectAttempts = 0;
        this.listeners.forEach((callback) => callback({ type: "connected" }));
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.listeners.forEach((callback) => callback(data));
        } catch {
          // Invalid message format
        }
      };

      this.ws.onerror = (event) => {
        import('./production-logger').then(({ prodConsole }) => {
          prodConsole.error('WebSocket error:', event);
        }).catch(() => {
          // Logger failed to load; nothing further to report
        });
        this.listeners.forEach((callback) =>
          callback({ type: "error", message: "WebSocket connection error" })
        );
      };

      this.ws.onclose = () => {
        this.listeners.forEach((callback) => callback({ type: "disconnected" }));
        this.attemptReconnect();
      };
    } catch (error) {
      const { prodConsole } = await import('./production-logger');
      prodConsole.error('WebSocket connection failed:', error);
      this.attemptReconnect();
    }
  }

  private attemptReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.listeners.forEach((callback) =>
        callback({ type: "max_reconnects_reached" })
      );
      return;
    }

    this.reconnectAttempts++;
    const delay = Math.min(1000 * 2 ** this.reconnectAttempts, 30000);

    this.reconnectTimeoutId = setTimeout(() => {
      this.reconnectTimeoutId = null;
      void this.connect(); // connect catches its own errors, so it cannot reject unhandled
    }, delay);
  }

  disconnect() {
    if (this.reconnectTimeoutId) {
      clearTimeout(this.reconnectTimeoutId);
      this.reconnectTimeoutId = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.reconnectAttempts = 0;
  }

  send(data: unknown) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }

  onMessage(callback: (data: unknown) => void) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }
}
