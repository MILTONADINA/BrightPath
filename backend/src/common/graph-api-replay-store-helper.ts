/**
 * BPB-API-REPLAY reference model of the atomic reservation (non-activating).
 *
 * Models the PostgreSQL `INSERT ... ON CONFLICT DO NOTHING` reservation the
 * interceptor relies on: one row per (tenant, key), first writer wins, the
 * stored digest decides same-request versus conflict, and the business effect
 * and completion record commit together (FR-002, FR-003, FR-004). Used by the
 * D5 acceptance spec to prove the invariants against a deterministic model;
 * it is not a runtime store and performs no I/O.
 */
import {
  namespacedReplayKey,
  REPLAY_REFUSAL_CODES,
} from './graph-api-replay-policy-helper';

export interface ReplayRow {
  digest: string;
  state: 'PENDING' | 'COMPLETED' | 'INDETERMINATE';
  response?: string;
  effects: number;
}

export type ReplayOutcome =
  | { kind: 'EXECUTED'; response: string }
  | { kind: 'REPLAYED'; response: string }
  | { kind: 'CONFLICT'; code: string }
  | { kind: 'RECONCILE'; code: string };

export class ReplayStoreModel {
  readonly rows = new Map<string, ReplayRow>();
  effects = 0;
  auditFacts = 0;

  /** Atomic reserve + effect + completion in one step; `killBeforeCommit` rolls back. */
  run(
    tenantId: string,
    key: string,
    digest: string,
    opts: { killBeforeCommit?: boolean; killAfterCommit?: boolean } = {},
  ): ReplayOutcome {
    const id = namespacedReplayKey(tenantId, key);
    const row = this.rows.get(id);
    if (row) {
      if (row.digest !== digest) {
        return { kind: 'CONFLICT', code: REPLAY_REFUSAL_CODES.differentDigest };
      }
      if (row.state === 'COMPLETED' && row.response !== undefined) {
        return { kind: 'REPLAYED', response: row.response };
      }
      return { kind: 'RECONCILE', code: REPLAY_REFUSAL_CODES.indeterminate };
    }
    if (opts.killBeforeCommit) {
      return { kind: 'RECONCILE', code: REPLAY_REFUSAL_CODES.indeterminate };
    }
    this.effects += 1;
    this.auditFacts += 1;
    const response = `ok:${digest}`;
    this.rows.set(id, { digest, state: 'COMPLETED', response, effects: 1 });
    return opts.killAfterCommit
      ? { kind: 'RECONCILE', code: REPLAY_REFUSAL_CODES.indeterminate }
      : { kind: 'EXECUTED', response };
  }
}
