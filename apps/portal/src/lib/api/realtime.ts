import { backendApi } from './backendApi';
import { prodConsole } from '@/lib/production-logger';
import {
  parseEventFeedPage,
  type EventFeedEvent,
} from './event-feed-contract';
export type { EventFeedEvent, EventFeedType } from './event-feed-contract';

export interface EventFeedState {
  connected: boolean;
  degraded: boolean;
}

export interface EventFeedListener {
  onEvent: (event: EventFeedEvent) => void;
  onResync?: () => void;
  onState?: (state: EventFeedState) => void;
}

export interface EventFeedSubscription {
  unsubscribe: () => void;
  refresh: () => void;
}

const MIN_POLL_MS = 1_000;
const MAX_POLL_MS = 30_000;

type EventFeedRequest = (
  cursor: string | undefined,
  signal: AbortSignal,
) => Promise<unknown>;

const defaultRequest: EventFeedRequest = async (cursor, signal) => {
  const response = await backendApi.get<unknown>('/events', {
    params: { ...(cursor ? { after: cursor } : {}), limit: 25 },
    signal,
  });
  return response.data;
};

export class EventFeedMultiplexer {
  private readonly listeners = new Set<EventFeedListener>();
  private cursor: string | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private request: AbortController | undefined;
  private failures = 0;
  private generation = 0;

  constructor(private readonly requestPage: EventFeedRequest = defaultRequest) {}

  private readonly wake = () => {
    if (this.canPoll()) this.refresh();
  };

  subscribe(listener: EventFeedListener): EventFeedSubscription {
    this.listeners.add(listener);
    this.call(listener.onState, { connected: false, degraded: false });
    if (this.listeners.size === 1) this.start();
    return {
      unsubscribe: () => this.remove(listener),
      refresh: () => this.refresh(),
    };
  }

  private start() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.wake);
      window.addEventListener('focus', this.wake);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.wake);
    }
    this.refresh();
  }

  private remove(listener: EventFeedListener) {
    this.listeners.delete(listener);
    if (this.listeners.size) return;
    this.stop();
  }

  private stop() {
    this.generation += 1;
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    this.request?.abort();
    this.request = undefined;
    this.cursor = undefined;
    this.failures = 0;
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.wake);
      window.removeEventListener('focus', this.wake);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.wake);
    }
  }

  private canPoll() {
    const online = typeof navigator === 'undefined' || navigator.onLine !== false;
    const visible =
      typeof document === 'undefined' || document.visibilityState !== 'hidden';
    return online && visible;
  }

  private notifyState(state: EventFeedState) {
    for (const listener of this.listeners) this.call(listener.onState, state);
  }

  private call<T>(callback: ((value: T) => void) | undefined, value: T) {
    try {
      callback?.(value);
    } catch (error) {
      prodConsole.warn('[EventFeed] Listener failed', error);
    }
  }

  refresh() {
    if (!this.listeners.size || this.request) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    if (!this.canPoll()) {
      this.notifyState({ connected: false, degraded: false });
      return;
    }
    void this.poll();
  }

  private schedule(delay: number) {
    if (!this.listeners.size) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.refresh(), delay);
  }

  private async poll() {
    const generation = this.generation;
    const initial = this.cursor === undefined;
    const controller = new AbortController();
    this.request = controller;
    try {
      const page = parseEventFeedPage(
        await this.requestPage(this.cursor, controller.signal),
      );
      if (
        controller.signal.aborted ||
        generation !== this.generation ||
        !this.listeners.size
      ) {
        return;
      }
      this.cursor = page.next_cursor;
      this.failures = 0;
      this.notifyState({ connected: true, degraded: false });
      if (initial || page.resync_required) {
        for (const listener of this.listeners) {
          this.call(listener.onResync, undefined);
        }
      }
      for (const event of page.events) {
        for (const listener of this.listeners) this.call(listener.onEvent, event);
      }
      const serverDelay = Math.min(
        MAX_POLL_MS,
        Math.max(MIN_POLL_MS, page.retry_after_ms),
      );
      this.schedule(page.has_more ? MIN_POLL_MS : serverDelay);
    } catch (error) {
      if (!controller.signal.aborted) {
        this.failures += 1;
        this.notifyState({ connected: false, degraded: true });
        prodConsole.warn(
          '[EventFeed] Poll failed; REST data remains authoritative',
          error,
        );
        const base = Math.min(MIN_POLL_MS * 2 ** (this.failures - 1), MAX_POLL_MS);
        const jitter = Math.floor(Math.random() * Math.min(1_000, base * 0.2));
        this.schedule(base + jitter);
      }
    } finally {
      if (this.request === controller) this.request = undefined;
    }
  }
}

const feed = new EventFeedMultiplexer();

export function subscribeToEventFeed(listener: EventFeedListener) {
  return feed.subscribe(listener);
}

const entityForTable = (table: string) =>
  ({
    notifications: 'notification',
    messages: 'message',
    conversation_messages: 'conversation_message',
    attendance: 'attendance_record',
    attendance_records: 'attendance_record',
    grades: 'grade',
    conversations: 'conversation',
  })[table] ?? table.replace(/s$/, '');

export function subscribeToTableChanges(
  table: string,
  _filter: Record<string, unknown> | undefined,
  callback: (event: EventFeedEvent) => void,
  onResync?: () => void,
) {
  const entity = entityForTable(table);
  return subscribeToEventFeed({
    onEvent: (event) => {
      if (event.entity_type === entity) callback(event);
    },
    onResync,
  });
}

export function subscribeToNotifications(
  _userId: string,
  callback: (event: EventFeedEvent) => void,
  onResync?: () => void,
) {
  return subscribeToEventFeed({
    onEvent: (event) => {
      if (event.type === 'new_notification') callback(event);
    },
    onResync,
  });
}

export function unsubscribe(subscription: EventFeedSubscription) {
  subscription.unsubscribe();
}
