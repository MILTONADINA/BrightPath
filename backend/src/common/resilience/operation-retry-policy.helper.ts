import {
  classifyRetry,
  type AttemptOutcome,
  type RetryDecision,
} from '../graph-security-operations-incidents-policy-helper';
import {
  OPERATION_RETRY_POLICY_CATALOGUE,
  type CataloguedOperationPolicy,
} from './operation-retry-policy.catalogue';

/**
 * Feature 81 FR-001: resolve catalogued retry policy and route every generic
 * retry decision through classifyRetry. Undeclared operations resolve to
 * null, which classifyRetry answers with UNDECLARED (no retry).
 */

const GLOBAL_PREFIX = /^\/api\/v\d+(?=\/)/;

export function resolveOperationRetryPolicy(
  operationId: string,
  catalogue: readonly CataloguedOperationPolicy[] = OPERATION_RETRY_POLICY_CATALOGUE,
): CataloguedOperationPolicy | null {
  return catalogue.find((entry) => entry.operationId === operationId) ?? null;
}

/** Map a retained request (method + stored path) to its catalogued operation. */
export function resolveOperationForRoute(
  method: string,
  path: string,
  catalogue: readonly CataloguedOperationPolicy[] = OPERATION_RETRY_POLICY_CATALOGUE,
): CataloguedOperationPolicy | null {
  const verb = method.toUpperCase();
  const bare = (path.split('?')[0] ?? '').replace(GLOBAL_PREFIX, '');
  return (
    catalogue.find((entry) =>
      entry.httpRoutes.some((r) => r.method === verb && r.path.test(bare)),
    ) ?? null
  );
}

/**
 * The one generic retry decision. No circuit breaker exists today (every
 * catalogued `circuit` is null), so callers pass `circuitOpen` only once an
 * operation declares a circuit and keeps its state.
 */
export function decideOperationRetry(
  operationId: string,
  attempt: number,
  lastOutcome: AttemptOutcome,
  circuitOpen = false,
  catalogue: readonly CataloguedOperationPolicy[] = OPERATION_RETRY_POLICY_CATALOGUE,
): RetryDecision {
  return classifyRetry({
    declaration: resolveOperationRetryPolicy(operationId, catalogue),
    attempt,
    lastOutcome,
    circuitOpen,
  });
}

/**
 * True when a mapped operation's effects stay inside BrightPath tables, so a
 * restore rewinds them and no provider reconciliation is needed. Unmapped or
 * external operations are NOT internal (deny-by-default).
 */
export function isInternalOnlyOperation(
  policy: CataloguedOperationPolicy | null,
): boolean {
  return (
    policy !== null &&
    (policy.effectClass === 'READ' ||
      policy.effectClass === 'IDEMPOTENT_INTERNAL')
  );
}
