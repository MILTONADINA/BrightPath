import type { PurgeReason } from './local-private-state';
/** Serialize private-data cleanup before a new session can be accepted. */
export class SessionPurge {
  #pending: Promise<unknown> = Promise.resolve();
  constructor(private readonly purge: (reason: PurgeReason, owner: string | null) => Promise<unknown>) {}
  wait(): Promise<unknown> { return this.#pending; }
  run(reason: PurgeReason, owner: string | null): Promise<unknown> {
    this.#pending = this.#pending.catch(() => undefined).then(() => this.purge(reason, owner));
    return this.#pending;
  }
}
