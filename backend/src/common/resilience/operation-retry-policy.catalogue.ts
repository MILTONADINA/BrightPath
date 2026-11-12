import type { OperationRetryDeclaration } from '../graph-security-operations-incidents-policy-helper';

/**
 * Feature 81 FR-001 / US-81.1: the per-operation retry, timeout, circuit and
 * disable catalogue (BP-BLUEPRINT-0436-001, INV-CONC-014).
 *
 * Deny-by-default: an operation that is not listed here has NO declared
 * policy, so classifyRetry answers UNDECLARED and nothing retries it. A
 * declaration states the behaviour the code actually has; `timeoutMs: null`
 * and `circuit: null` declare that no BrightPath-side timeout or circuit
 * breaker exists, rather than inventing numbers nobody decided.
 *
 * `httpRoutes` lets the post-restore reconciliation map a retained
 * idempotency record (method + path without the global `/api/v1` prefix) to
 * its catalogued operation. A route that maps to nothing is treated as a
 * possibly-external effect and reconciled, never assumed internal.
 */
export interface CataloguedOperationPolicy extends OperationRetryDeclaration {
  /** Where the declared behaviour is implemented, for review. */
  basis: string;
  httpRoutes: readonly { method: string; path: RegExp }[];
}

export const OPERATION_RETRY_POLICY_CATALOGUE: readonly CataloguedOperationPolicy[] =
  [
    {
      // Transactional e-mail through the provider adapter. A send is an
      // external effect that may have completed when the answer is lost, so
      // it is NON_IDEMPOTENT_EXTERNAL: only a send that provably never left
      // BrightPath is retried, and a timeout becomes INDETERMINATE.
      operationId: 'communication.email.send',
      effectClass: 'NON_IDEMPOTENT_EXTERNAL',
      maxAttempts: 3,
      timeoutMs: null,
      circuit: null,
      disabled: false,
      basis: 'backend/src/communication/email/email-retry.util.ts',
      httpRoutes: [],
    },
    {
      // The tenant restore ceremony writes only BrightPath tables inside one
      // SERIALIZABLE transaction and is keyed by the IdempotencyInterceptor.
      // It is destructive, so a generic retry is never allowed (one attempt).
      operationId: 'backup.tenant.restore',
      effectClass: 'IDEMPOTENT_INTERNAL',
      maxAttempts: 1,
      timeoutMs: null,
      circuit: null,
      disabled: false,
      basis: 'backend/src/backup/backup-restore.service.ts',
      httpRoutes: [{ method: 'POST', path: /^\/backup\/restore\/?$/ }],
    },
  ];
