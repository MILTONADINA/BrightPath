import {
  recordRollingRelease,
  rollingHit,
  RollingStorage,
} from './rolling-counter.helper';
import { isFamiliarAddress } from './login-familiar-address.helper';
import { unfamiliarBudgetKey, BudgetCeilings } from './login-budget.helper';
import type { BudgetRequest } from './login-budget-guard.helper';

/** INV-SEC-252: one stranger cannot fill the account's distributed budget. */
const SOURCE_BUCKET_LIMIT = 5;

/**
 * A refused hit is returned before computing the opening. If the current
 * bucket is already full, one roll merely makes it the full previous bucket;
 * only the following roll opens a slot. Concurrent new failures may close it
 * again, but a refused retry cannot extend either lock.
 */
async function chargeRolling(
  store: RollingStorage,
  req: object,
  key: string,
  bucketMs: number,
  name: string,
  limit: number,
  rank: 'pair' | 'ceiling',
) {
  const h = await rollingHit(store, key, bucketMs, name);
  const total = h.current + h.previous;
  const refused = total > limit;
  if (refused) {
    await store.release?.(key, bucketMs, name, h.windowStart);
  } else {
    recordRollingRelease(req, store, rank, key, bucketMs, name, h.windowStart);
  }
  return {
    total,
    retryAfterSeconds:
      h.secondsToRoll +
      (h.current - (refused ? 1 : 0) >= limit ? bucketMs / 1000 : 0),
  };
}

export async function chargeUnfamiliarCeilings(
  store: RollingStorage,
  req: BudgetRequest,
  identifier: string,
  pairKey: string,
  ceilings: BudgetCeilings,
  name: string,
) {
  if (await isFamiliarAddress(store, identifier, req)) return null;
  const bucketMs = ceilings.identifierCeilingWindowSeconds * 1000;
  const sourceLimit = Math.min(SOURCE_BUCKET_LIMIT, ceilings.identifierLimit);
  // Ledger rank is ceiling, not pair: an account or downstream pair refusal
  // must return this admitted-only source hit as well as the account hit.
  const source = await chargeRolling(
    store,
    req,
    `${pairKey}:unfamiliar`,
    bucketMs,
    name,
    sourceLimit,
    'ceiling',
  );
  if (source.total > sourceLimit) {
    return {
      counts: { identifier: ceilings.identifierLimit + 1 },
      retryAfterSeconds: source.retryAfterSeconds,
    };
  }
  const account = await chargeRolling(
    store,
    req,
    unfamiliarBudgetKey(identifier),
    bucketMs,
    name,
    ceilings.identifierCeilingLimit,
    'ceiling',
  );
  return {
    counts: { identifierCeiling: account.total },
    retryAfterSeconds: account.retryAfterSeconds,
  };
}

/**
 * A narrow refusal must not advertise a short retry while a longer rolling
 * budget is already full. Read only: never spend a wider counter on refusal.
 */
export async function unfamiliarRetryAfter(
  store: RollingStorage,
  req: BudgetRequest,
  identifier: string,
  pairKey: string,
  ceilings: BudgetCeilings,
  name: string,
): Promise<number> {
  const peek = store.peek;
  if (!peek || (await isFamiliarAddress(store, identifier, req))) return 0;
  const bucketMs = ceilings.identifierCeilingWindowSeconds * 1000;
  const secondsToRoll = Math.ceil((bucketMs - (Date.now() % bucketMs)) / 1000);
  const opening = async (key: string, limit: number): Promise<number> => {
    const [current, previous] = await Promise.all([
      peek.call(store, key, bucketMs, name, 0),
      peek.call(store, key, bucketMs, name, -1),
    ]);
    return current + previous >= limit
      ? secondsToRoll + (current >= limit ? bucketMs / 1000 : 0)
      : 0;
  };
  return Math.max(
    await opening(
      `${pairKey}:unfamiliar`,
      Math.min(SOURCE_BUCKET_LIMIT, ceilings.identifierLimit),
    ),
    await opening(
      unfamiliarBudgetKey(identifier),
      ceilings.identifierCeilingLimit,
    ),
  );
}
