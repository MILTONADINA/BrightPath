import { useEffect, useRef, useCallback, useState } from 'react';
import { supabase } from '@/lib/auth/supabase-client';
import { prodConsole } from '@/lib/production-logger';

/**
 * SSE event types emitted by the backend EventsGateway.
 */
export type SseEventType =
  | 'new_notification'
  | 'new_message'
  | 'attendance_update'
  | 'grade_posted'
  | 'heartbeat';

export interface SsePayload {
  type: SseEventType;
  payload?: Record<string, unknown>;
  timestamp: string;
}

export type SseEventHandler = (event: SsePayload) => void;

interface UseRealtimeEventsOptions {
  /** Map of event type to handler function */
  handlers?: Partial<Record<SseEventType, SseEventHandler>>;
  /** Whether the hook should connect (default: true) */
  enabled?: boolean;
}

/**
 * React hook that connects to the backend SSE endpoint for real-time events.
 *
 * Uses the browser EventSource API. Automatically:
 * - Obtains the JWT from Supabase session
 * - Reconnects with exponential backoff on disconnect
 * - Dispatches events to registered handlers
 * - Cleans up on unmount
 *
 * @example
 * ```tsx
 * useRealtimeEvents({
 *   handlers: {
 *     new_notification: (e) => console.log('Notification:', e.payload),
 *     new_message: (e) => toast('New message received'),
 *   },
 * });
 * ```
 */
export function useRealtimeEvents(options: UseRealtimeEventsOptions = {}) {
  const { handlers = {}, enabled = true } = options;

  const [connected, setConnected] = useState(false);
  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptRef = useRef(0);
  const handlersRef = useRef(handlers);

  // Keep handlers ref current without triggering reconnects
  handlersRef.current = handlers;

  const getBaseUrl = useCallback((): string => {
    // In production, use configured API URL; in dev, use Vite proxy origin
    const apiUrl =
      import.meta.env.VITE_API_URL ||
      import.meta.env.VITE_API_BASE_URL ||
      '';
    // If apiUrl is absolute, use it; otherwise build from current origin
    if (apiUrl.startsWith('http')) {
      return apiUrl;
    }
    return `${window.location.origin}${apiUrl || '/api/v1'}`;
  }, []);

  const connect = useCallback(async () => {
    // Close any existing connection
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }

    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (!session?.access_token) {
        prodConsole.warn('[SSE] No session token available, skipping SSE connect');
        return;
      }

      const baseUrl = getBaseUrl();
      const url = `${baseUrl}/events/stream?token=${encodeURIComponent(session.access_token)}`;

      const es = new EventSource(url);
      eventSourceRef.current = es;

      es.onopen = () => {
        prodConsole.log('[SSE] Connected');
        setConnected(true);
        reconnectAttemptRef.current = 0; // Reset backoff on successful connect
      };

      es.onmessage = (event: globalThis.MessageEvent) => {
        try {
          const parsed: SsePayload = JSON.parse(event.data);

          // Skip heartbeats from handler dispatch (they're just keep-alive)
          if (parsed.type === 'heartbeat') {
            return;
          }

          const handler = handlersRef.current[parsed.type];
          if (handler) {
            handler(parsed);
          }
        } catch (err) {
          prodConsole.warn('[SSE] Failed to parse event:', err);
        }
      };

      es.onerror = () => {
        prodConsole.warn('[SSE] Connection error, will reconnect');
        setConnected(false);
        es.close();
        eventSourceRef.current = null;
        scheduleReconnect();
      };
    } catch (err) {
      prodConsole.warn('[SSE] Failed to establish connection:', err);
      scheduleReconnect();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getBaseUrl]);

  const scheduleReconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }

    // Exponential backoff: 1s, 2s, 4s, 8s, 16s, max 30s
    const attempt = reconnectAttemptRef.current;
    const delay = Math.min(1000 * Math.pow(2, attempt), 30_000);
    reconnectAttemptRef.current = attempt + 1;

    prodConsole.log(`[SSE] Reconnecting in ${delay}ms (attempt ${attempt + 1})`);

    reconnectTimeoutRef.current = setTimeout(() => {
      connect();
    }, delay);
  }, [connect]);

  useEffect(() => {
    if (!enabled) {
      // Disconnect if disabled
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
        setConnected(false);
      }
      return;
    }

    connect();

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      setConnected(false);
    };
  }, [enabled, connect]);

  return { connected };
}
