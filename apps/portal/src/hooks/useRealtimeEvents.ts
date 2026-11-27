import { useEffect, useRef, useState } from 'react';
import {
  subscribeToEventFeed,
  type EventFeedEvent,
  type EventFeedType,
} from '@/lib/api/realtime';

export type SseEventType = EventFeedType;

/** Compatibility name retained for existing toast consumers. */
export interface SsePayload {
  type: SseEventType;
  payload?: Record<string, unknown>;
  timestamp: string;
  entityType: string;
  entityId: string;
}

export type SseEventHandler = (event: SsePayload) => void;

interface UseRealtimeEventsOptions {
  handlers?: Partial<Record<SseEventType, SseEventHandler>>;
  enabled?: boolean;
}

function compatibilityPayload(event: EventFeedEvent): SsePayload {
  return {
    type: event.type,
    payload: event.payload,
    timestamp: event.occurred_at,
    entityType: event.entity_type,
    entityId: event.entity_id,
  };
}

/** Shared durable cursor feed; no query-string token or long-lived socket. */
export function useRealtimeEvents(options: UseRealtimeEventsOptions = {}) {
  const { handlers = {}, enabled = true } = options;
  const [connected, setConnected] = useState(false);
  const [degraded, setDegraded] = useState(false);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!enabled) {
      setConnected(false);
      setDegraded(false);
      return;
    }
    const subscription = subscribeToEventFeed({
      onEvent: (event) => {
        handlersRef.current[event.type]?.(compatibilityPayload(event));
      },
      onState: (state) => {
        setConnected(state.connected);
        setDegraded(state.degraded);
      },
    });
    return subscription.unsubscribe;
  }, [enabled]);

  return { connected, degraded };
}
