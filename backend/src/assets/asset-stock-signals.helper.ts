import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';

const logger = new Logger('AssetStockSignals');

/** Owner and runbook named by the feature 59 Observability section. */
export const STOCK_SIGNAL_OWNER = 'assets-stores';
export const STOCK_PROJECTION_RUNBOOK = 'Stock projection mismatch';
/** Page on any mismatch: the projection must equal the ledger sum exactly. */
export const STOCK_EQUATION_MISMATCH_THRESHOLD = 0;
/** Alert when refusals exceed 10 per item per day (process or fraud signal). */
export const STOCK_NEGATIVE_ATTEMPT_DAILY_THRESHOLD = 10;

/**
 * One-way, non-reversible label for an item id so a log line can be grouped by
 * item without carrying the protected identifier (CLAUDE.md rule 8).
 */
export function hashStockItemId(itemId: string): string {
  return createHash('sha256')
    .update(`stock-item:${itemId}`)
    .digest('hex')
    .slice(0, 16);
}

function emit(line: Record<string, unknown>): void {
  logger.log(JSON.stringify({ message: 'ASSET_STOCK_SIGNAL', ...line }));
}

/**
 * Counts one `stock_negative_attempt_total`: a movement or hold refused with
 * STOCK.BALANCE.NEGATIVE. Carries only the operation and a hashed item id; no
 * tenant, school, actor, quantity or payload.
 */
export function recordStockNegativeAttempt(
  operation: string,
  itemId: string,
): void {
  emit({
    metric: 'stock_negative_attempt_total',
    increment: 1,
    operation,
    item: hashStockItemId(itemId),
    owner: STOCK_SIGNAL_OWNER,
    threshold: `${STOCK_NEGATIVE_ATTEMPT_DAILY_THRESHOLD}/item/day`,
  });
}

/** True when the error is the typed STOCK.BALANCE.NEGATIVE refusal. */
export function isNegativeStockRefusal(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const getResponse = (err as { getResponse?: () => unknown }).getResponse;
  if (typeof getResponse !== 'function') return false;
  const body = getResponse.call(err);
  return (
    !!body &&
    typeof body === 'object' &&
    (body as { code?: unknown }).code === 'STOCK.BALANCE.NEGATIVE'
  );
}

/**
 * Runs `work`; when it is refused with STOCK.BALANCE.NEGATIVE the refusal is
 * counted and rethrown unchanged, so the caller receives the same answer.
 */
export async function withNegativeAttemptSignal<T>(
  operation: string,
  itemId: string,
  work: () => Promise<T>,
): Promise<T> {
  try {
    return await work();
  } catch (err) {
    if (isNegativeStockRefusal(err)) {
      recordStockNegativeAttempt(operation, itemId);
    }
    throw err;
  }
}

/**
 * The `stock_equation_mismatch` signal (page on any): the stored projection
 * differs from the ledger sum. Quantities are not logged; the difference sign
 * is, so the runbook knows which side drifted.
 */
export function recordStockEquationMismatch(
  operationId: string,
  itemId: string,
  direction: 'projection_above_ledger' | 'projection_below_ledger',
): void {
  emit({
    metric: 'stock_equation_mismatch_total',
    signal: 'stock_equation_mismatch',
    increment: 1,
    operation_id: operationId,
    item: hashStockItemId(itemId),
    direction,
    owner: STOCK_SIGNAL_OWNER,
    threshold: STOCK_EQUATION_MISMATCH_THRESHOLD,
    runbook: STOCK_PROJECTION_RUNBOOK,
  });
}

/** `projection_rebuild_seconds` for one reconciliation run. */
export function recordProjectionRebuildSeconds(
  operationId: string,
  seconds: number,
  itemsChecked: number,
  mismatches: number,
): void {
  emit({
    metric: 'projection_rebuild_seconds',
    value: seconds,
    operation_id: operationId,
    items_checked: itemsChecked,
    mismatches,
    owner: STOCK_SIGNAL_OWNER,
    runbook: STOCK_PROJECTION_RUNBOOK,
  });
}
