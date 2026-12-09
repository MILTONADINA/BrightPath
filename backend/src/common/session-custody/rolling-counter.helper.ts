/**
 * INV-SEC-123 / INV-SEC-124: a rolling count over two aligned buckets, for
 * the counters that must not be evaded by straddling a fixed-window boundary
 * (the unfamiliar-address account ceiling, the enumeration signal).
 *
 * The counter store keeps aligned fixed windows. One window is charged by an
 * increment (never a block row: the limit passed is out of reach, the caller
 * decides) and the previous window is read without charging it. The row of a
 * window is kept for one more window, so the previous one is always readable.
 * Storages without `peek` (the in-process default) read the previous bucket
 * as empty, which is only ever LESS strict, so production must use the
 * Postgres storage; a storage that cannot count fails closed on its own 503.
 */
import type { ThrottlerStorage } from '@nestjs/throttler';
import { recordCharge, type BudgetRank } from './budget-ledger.helper';

/** The counter and marker verbs the Postgres storage adds to ThrottlerStorage. */
export type RollingStorage = ThrottlerStorage & {
  peek?: (
    key: string,
    ttlMs: number,
    throttlerName: string,
    offset?: number,
  ) => Promise<number>;
  setMarker?: (
    key: string,
    ttlMs: number,
    throttlerName: string,
  ) => Promise<void>;
  hasMarker?: (key: string, throttlerName: string) => Promise<boolean>;
  clearWindows?: (
    key: string,
    ttlMs: number,
    throttlerName: string,
  ) => Promise<void>;
  release?: (
    key: string,
    ttlMs: number,
    throttlerName: string,
    windowStart?: number,
  ) => Promise<void>;
};

/** A limit no counter reaches: charging never creates a block row. */
const UNREACHABLE_LIMIT = 1_000_000;

export interface RollingHit {
  /** Hits in the current bucket, including this one. */
  readonly current: number;
  /** Hits in the previous bucket (0 when the storage cannot read it). */
  readonly previous: number;
  /** Fraction of the current bucket already elapsed, 0..1. */
  readonly elapsed: number;
  /** Seconds until the current bucket ends (the earliest the sum can fall). */
  readonly secondsToRoll: number;
  readonly windowStart: number | undefined;
}

export async function rollingHit(
  storage: RollingStorage,
  key: string,
  bucketMs: number,
  throttlerName: string,
): Promise<RollingHit> {
  const record = await storage.increment(
    key,
    bucketMs,
    UNREACHABLE_LIMIT,
    bucketMs,
    throttlerName,
  );
  const previous = storage.peek
    ? await storage.peek(key, bucketMs, throttlerName, -1)
    : 0;
  const secondsToRoll = Math.max(1, record.timeToExpire);
  return {
    current: record.totalHits,
    previous,
    elapsed: Math.min(1, Math.max(0, 1 - (secondsToRoll * 1000) / bucketMs)),
    secondsToRoll,
    windowStart: (record as { windowStart?: number }).windowStart,
  };
}

/** Puts the give-back of one rolling hit on the request ledger. */
export function recordRollingRelease(
  req: object,
  storage: RollingStorage,
  rank: BudgetRank,
  key: string,
  bucketMs: number,
  throttlerName: string,
  windowStart: number | undefined,
): void {
  const release = storage.release;
  if (!release) return;
  recordCharge(req, {
    rank,
    release: () =>
      release.call(storage, key, bucketMs, throttlerName, windowStart),
  });
}
