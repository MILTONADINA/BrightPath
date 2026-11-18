import {
  decideReplayCapture,
  redactReplayFields,
  type ReplayContext,
  type ReplayPolicy,
  type ReplayVariant,
} from './session-replay.policy';

export interface ReplayEvent {
  readonly variant: ReplayVariant;
  readonly surface: string;
  readonly record: Readonly<Record<string, unknown>>;
}

/** Bounded so a misbehaving surface can never grow memory without limit. */
export const REPLAY_QUEUE_LIMIT = 100;

/**
 * Feature 42 FR-020: replay queue that obeys its own inventory.
 *
 * Every enqueue and every drain re-evaluates the CURRENT policy and context,
 * so a consent withdrawal, kill switch or provider outage known at drain time
 * sends nothing. `withdraw()` and `kill()` drop queued replay immediately;
 * other inventories (operational counters) are not affected by this queue.
 */
export class SessionReplayQueue {
  #events: ReplayEvent[] = [];

  constructor(
    private policy: ReplayPolicy,
    private context: ReplayContext,
  ) {}

  get size(): number {
    return this.#events.length;
  }

  enqueue(event: ReplayEvent): boolean {
    const record = redactReplayFields(this.policy, event.record);
    const decision = decideReplayCapture(
      this.policy,
      this.context,
      event.variant,
      event.surface,
      record,
    );
    if (!decision.capture || this.#events.length >= REPLAY_QUEUE_LIMIT)
      return false;
    this.#events.push({ ...event, record });
    return true;
  }

  withdraw(): void {
    this.context = { ...this.context, consent: 'WITHDRAWN' };
    this.#events = [];
  }

  kill(): void {
    this.policy = { ...this.policy, killSwitch: true };
    this.#events = [];
  }

  setProviderAvailable(available: boolean): void {
    this.context = { ...this.context, providerAvailable: available };
  }

  /** Returns only events still admissible now; the queue is emptied. */
  drain(): ReplayEvent[] {
    const pending = this.#events;
    this.#events = [];
    return pending.filter(
      (event) =>
        decideReplayCapture(
          this.policy,
          this.context,
          event.variant,
          event.surface,
          event.record,
        ).capture,
    );
  }
}
