import { Prisma } from '@prisma/client';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';

/**
 * SCALE-5 (INV-SCALE-004): load shedding on database pool saturation.
 *
 * Measured 2026-11-18 against a local Postgres 16 through @prisma/adapter-pg:
 * when every pooled connection is busy, the query (and `$transaction`) rejects
 * with pg-pool's plain `Error('timeout exceeded when trying to connect')`,
 * not a Prisma error. Prisma's own pool answers P2024 for the same condition.
 * Either way the failing statement never reached the database.
 *
 * Outcome:
 * - no effect can have committed (a safe method, or the failure happened
 *   before the handler ran — guards only read) → 503 SERVICE.OVERLOADED with
 *   Retry-After;
 * - an unsafe method whose handler had started (an earlier write in the same
 *   request may have committed) → IDEMPOTENCY.EFFECT.INDETERMINATE, with no
 *   Retry-After, so the client reconciles instead of resending.
 */

const PG_POOL_ACQUIRE_TIMEOUT = 'timeout exceeded when trying to connect';
const PRISMA_POOL_TIMEOUT = 'P2024';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const HANDLER_STARTED = new WeakSet<object>();

/** Called once the guard chain passed and the handler is about to run. */
export function markHandlerStarted(request: object): void {
  HANDLER_STARTED.add(request);
}

export function isPoolSaturation(error: unknown): boolean {
  for (let e: unknown = error, depth = 0; e && depth < 3; depth += 1) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === PRISMA_POOL_TIMEOUT
    )
      return true;
    if (e instanceof Error && e.message === PG_POOL_ACQUIRE_TIMEOUT)
      return true;
    e = (e as { cause?: unknown }).cause;
  }
  return false;
}

export type PoolSaturationOutcome = 'shed' | 'indeterminate';

export function poolSaturationOutcome(
  error: unknown,
  request: { method?: string } & object,
): PoolSaturationOutcome | null {
  if (!isPoolSaturation(error)) return null;
  const safe = SAFE_METHODS.has((request.method ?? '').toUpperCase());
  return safe || !HANDLER_STARTED.has(request) ? 'shed' : 'indeterminate';
}

/** The exception the filter renders instead of a generic 500. */
export function poolSaturationException(
  outcome: PoolSaturationOutcome,
): DomainException {
  return outcome === 'shed'
    ? new DomainException(
        ErrorCode.SERVICE_OVERLOADED,
        'The service is busy. Please retry shortly.',
      )
    : new DomainException(
        ErrorCode.IDEMPOTENCY_EFFECT_INDETERMINATE,
        'The outcome of this request is not known. Check its result before trying again.',
      );
}
