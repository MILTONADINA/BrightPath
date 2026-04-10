import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn() },
}));

import { WebSocketClient } from '@/lib/websocket';

const OPEN = 1;
const CLOSED = 3;

// We need a regular function (not arrow) so `new MockWsClass()` works correctly.
// State is shared via a mutable container.
const state: {
  ws: {
    readyState: number;
    onopen: (() => void) | null;
    onmessage: ((e: { data: string }) => void) | null;
    onerror: ((e: Event) => void) | null;
    onclose: (() => void) | null;
    send: ReturnType<typeof vi.fn>;
    close: ReturnType<typeof vi.fn>;
  } | null;
} = { ws: null };

function simulateOpen() { state.ws?.onopen?.(); }
function simulateMessage(data: unknown) { state.ws?.onmessage?.({ data: JSON.stringify(data) }); }
function simulateInvalidMessage() { state.ws?.onmessage?.({ data: '{bad json' }); }
function simulateError() { state.ws?.onerror?.(new Event('error')); }
function simulateClose() {
  if (state.ws) { state.ws.readyState = CLOSED; state.ws.onclose?.(); }
}

// MockWebSocket as a proper constructor function (not arrow)
function MockWebSocket(this: typeof state.ws & Record<string, unknown>, _url: string) {
  state.ws = {
    readyState: OPEN,
    onopen: null,
    onmessage: null,
    onerror: null,
    onclose: null,
    send: vi.fn(),
    close: vi.fn(),
  };
  // Copy all state.ws properties onto `this` so the source can set this.ws.onopen etc.
  Object.assign(this, state.ws);
  // Proxy property sets back to state.ws
  return state.ws;
}
MockWebSocket.OPEN = OPEN;
MockWebSocket.CLOSED = CLOSED;

let wsMockCallCount: number;

beforeEach(() => {
  state.ws = null;
  wsMockCallCount = 0;
  vi.useFakeTimers();

  // Wrap MockWebSocket to track call count
  const TrackedMock = vi.fn(function(this: unknown, url: string) {
    wsMockCallCount++;
    return MockWebSocket.call(this, url);
  });
  TrackedMock.OPEN = OPEN;
  TrackedMock.CLOSED = CLOSED;

  vi.stubGlobal('WebSocket', TrackedMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.clearAllMocks();
});

// Helper to get the tracked mock
function getWsMock() {
  return (globalThis as { WebSocket: ReturnType<typeof vi.fn> }).WebSocket;
}

describe('WebSocketClient', () => {
  describe('constructor', () => {
    it('does not connect immediately on construction', () => {
      new WebSocketClient('ws://localhost:3000');
      expect(wsMockCallCount).toBe(0);
    });
  });

  describe('connect()', () => {
    it('creates a WebSocket connection to the given URL', async () => {
      const client = new WebSocketClient('ws://localhost:3000');
      await client.connect();
      expect(wsMockCallCount).toBe(1);
    });

    it('notifies listeners with {type: "connected"} on open', async () => {
      const client = new WebSocketClient('ws://localhost:3000');
      const messages: unknown[] = [];
      client.onMessage((d) => messages.push(d));
      await client.connect();
      simulateOpen();
      expect(messages).toContainEqual({ type: 'connected' });
    });

    it('notifies listeners with parsed JSON on message', async () => {
      const client = new WebSocketClient('ws://localhost:3000');
      const messages: unknown[] = [];
      client.onMessage((d) => messages.push(d));
      await client.connect();
      simulateMessage({ event: 'grade_update', id: '123' });
      expect(messages).toContainEqual({ event: 'grade_update', id: '123' });
    });

    it('silently drops invalid JSON messages without throwing', async () => {
      const client = new WebSocketClient('ws://localhost:3000');
      await client.connect();
      expect(() => simulateInvalidMessage()).not.toThrow();
    });

    it('notifies listeners with error type on WebSocket error', async () => {
      const client = new WebSocketClient('ws://localhost:3000');
      const messages: unknown[] = [];
      client.onMessage((d) => messages.push(d));
      await client.connect();
      simulateError();
      expect(messages).toContainEqual(expect.objectContaining({ type: 'error' }));
    });

    it('notifies listeners with disconnected on close', async () => {
      const client = new WebSocketClient('ws://localhost:3000');
      const messages: unknown[] = [];
      client.onMessage((d) => messages.push(d));
      await client.connect();
      simulateClose();
      expect(messages).toContainEqual({ type: 'disconnected' });
    });

    it('does not create a new connection when already OPEN', async () => {
      const client = new WebSocketClient('ws://localhost:3000');
      await client.connect();
      if (state.ws) state.ws.readyState = OPEN;
      await client.connect();
      expect(wsMockCallCount).toBe(1);
    });
  });

  describe('disconnect()', () => {
    it('closes the WebSocket connection', async () => {
      const client = new WebSocketClient('ws://localhost:3000');
      await client.connect();
      const sendFn = state.ws?.close;
      client.disconnect();
      expect(sendFn).toHaveBeenCalled();
    });

    it('cancels pending reconnect timer', async () => {
      const client = new WebSocketClient('ws://localhost:3000');
      await client.connect();
      simulateOpen();
      simulateClose(); // triggers reconnect timer
      client.disconnect();
      vi.advanceTimersByTime(10000);
      expect(wsMockCallCount).toBe(1); // no reconnect fired
    });

    it('is safe to call before connecting', () => {
      const client = new WebSocketClient('ws://localhost:3000');
      expect(() => client.disconnect()).not.toThrow();
    });

    it('is safe to call twice', async () => {
      const client = new WebSocketClient('ws://localhost:3000');
      await client.connect();
      client.disconnect();
      expect(() => client.disconnect()).not.toThrow();
    });
  });

  describe('send()', () => {
    it('sends serialized JSON when connection is OPEN', async () => {
      const client = new WebSocketClient('ws://localhost:3000');
      await client.connect();
      const sendFn = state.ws?.send;
      if (state.ws) state.ws.readyState = OPEN;
      client.send({ type: 'ping' });
      expect(sendFn).toHaveBeenCalledWith(JSON.stringify({ type: 'ping' }));
    });

    it('does not send when connection readyState is CLOSED', async () => {
      const client = new WebSocketClient('ws://localhost:3000');
      await client.connect();
      const sendFn = state.ws?.send;
      if (state.ws) state.ws.readyState = CLOSED;
      client.send({ type: 'ping' });
      expect(sendFn).not.toHaveBeenCalled();
    });

    it('does not throw when called before connect', () => {
      const client = new WebSocketClient('ws://localhost:3000');
      expect(() => client.send({ type: 'test' })).not.toThrow();
    });
  });

  describe('onMessage()', () => {
    it('returns an unsubscribe function', () => {
      const client = new WebSocketClient('ws://localhost:3000');
      const unsub = client.onMessage(() => {});
      expect(typeof unsub).toBe('function');
    });

    it('calling unsubscribe removes the listener', async () => {
      const client = new WebSocketClient('ws://localhost:3000');
      const messages: unknown[] = [];
      const unsub = client.onMessage((d) => messages.push(d));
      await client.connect();
      unsub();
      simulateMessage({ test: true });
      expect(messages).toHaveLength(0);
    });

    it('supports multiple simultaneous listeners', async () => {
      const client = new WebSocketClient('ws://localhost:3000');
      const a: unknown[] = [];
      const b: unknown[] = [];
      client.onMessage((d) => a.push(d));
      client.onMessage((d) => b.push(d));
      await client.connect();
      simulateOpen();
      expect(a).toContainEqual({ type: 'connected' });
      expect(b).toContainEqual({ type: 'connected' });
    });
  });

  describe('reconnect logic', () => {
    it('triggers a reconnect attempt after close', async () => {
      const client = new WebSocketClient('ws://localhost:3000');
      await client.connect();
      simulateOpen();
      simulateClose();
      // First reconnect: 2^1 * 1000 = 2000ms
      vi.advanceTimersByTime(2001);
      expect(wsMockCallCount).toBe(2);
    });

    it('emits max_reconnects_reached after exceeding 5 attempts', async () => {
      const client = new WebSocketClient('ws://localhost:3000');
      const messages: unknown[] = [];
      client.onMessage((d) => messages.push(d));
      await client.connect();
      simulateOpen();

      // Simulate 5 close events with enough time to fire all reconnect timers.
      // After attempt 5, the 6th call hits maxReconnectAttempts (5) and emits the message.
      for (let attempt = 1; attempt <= 6; attempt++) {
        // Close triggers attemptReconnect; if attempts < 5, schedules timer; at 5, emits message
        simulateClose();
        // Advance past the max delay (30s) to fire any pending timer
        vi.advanceTimersByTime(35000);
      }

      expect(
        messages.some((m) => (m as { type: string }).type === 'max_reconnects_reached')
      ).toBe(true);
    });
  });
});
