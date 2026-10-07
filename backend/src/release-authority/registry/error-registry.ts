/**
 * INV-CONTRACT-029 — the typed error registry (BP-ERROR-CONTRACT-001,
 * SECURITY_SPEC §4). Each code binds its HTTP status, outcome class, retry
 * policy, reconciliation requirement, disclosure policy and allowlisted safe
 * details. Clients switch on these semantics, never on prose messages.
 *
 * This is a skeleton: it registers the release refusal and the idempotency
 * outcomes the backend already emits, so per-operation declarations can be
 * keyed by the catalogue. The global exception filter does not emit the full
 * SECURITY_SPEC envelope yet; publishing that envelope in OpenAPI before any
 * route returns it would advertise a contract nobody serves.
 */
export const RETRY_POLICIES = [
  'NEVER',
  'AFTER_REFRESH',
  'AFTER_DELAY',
  'RECONCILE_BEFORE_RETRY',
] as const;
export type RetryPolicy = (typeof RETRY_POLICIES)[number];

export const ERROR_OUTCOMES = [
  'REFUSED',
  'UNAVAILABLE',
  'INDETERMINATE',
  'CONFLICT',
  'INVALID',
] as const;
export type ErrorOutcome = (typeof ERROR_OUTCOMES)[number];

export interface ErrorCodeDefinition {
  readonly status: number;
  readonly outcome: ErrorOutcome;
  readonly retry: RetryPolicy;
  readonly reconciliation: 'NONE' | 'REQUIRED';
  readonly disclosure: 'NON_ENUMERATING' | 'SAFE_DETAILS';
  readonly safeDetails: readonly string[];
  /** Repository path that emits the code today, or `RESERVED`. */
  readonly emittedBy: string;
}

const RELEASE_GUARD = 'backend/src/common/guards/release-admission.guard.ts';
const IDEMPOTENCY =
  'backend/src/common/interceptors/idempotency.interceptor.ts';

export const ERROR_REGISTRY = {
  RELEASE_AUTHORITY_UNAVAILABLE: {
    status: 503,
    outcome: 'UNAVAILABLE',
    retry: 'AFTER_DELAY',
    reconciliation: 'NONE',
    disclosure: 'NON_ENUMERATING',
    safeDetails: [],
    emittedBy: RELEASE_GUARD,
  },
  IDEMPOTENCY_OUTCOME_INDETERMINATE: {
    status: 409,
    outcome: 'INDETERMINATE',
    retry: 'RECONCILE_BEFORE_RETRY',
    reconciliation: 'REQUIRED',
    disclosure: 'NON_ENUMERATING',
    safeDetails: [],
    emittedBy: IDEMPOTENCY,
  },
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST: {
    status: 409,
    outcome: 'CONFLICT',
    retry: 'NEVER',
    reconciliation: 'NONE',
    disclosure: 'NON_ENUMERATING',
    safeDetails: [],
    emittedBy: IDEMPOTENCY,
  },
} as const satisfies Record<string, ErrorCodeDefinition>;

export type RegisteredErrorCode = keyof typeof ERROR_REGISTRY;

export function isRegisteredErrorCode(
  code: string,
): code is RegisteredErrorCode {
  return Object.hasOwn(ERROR_REGISTRY, code);
}

const CODE = /^[A-Z][A-Z0-9_.]*$/;
const DETAIL_KEY = /^[a-z][a-z0-9_]*$/;

export function errorRegistryProblems(
  registry: Readonly<Record<string, ErrorCodeDefinition>>,
): string[] {
  const problems: string[] = [];
  for (const [code, definition] of Object.entries(registry)) {
    const where = `error code ${code}`;
    if (!CODE.test(code)) problems.push(`${where} is malformed`);
    if (
      !Number.isInteger(definition.status) ||
      definition.status < 400 ||
      definition.status > 599
    ) {
      problems.push(`${where} needs an integer 4xx/5xx status`);
    }
    if (!ERROR_OUTCOMES.includes(definition.outcome)) {
      problems.push(`${where} has an unknown outcome`);
    }
    if (!RETRY_POLICIES.includes(definition.retry)) {
      problems.push(`${where} has an unknown retry policy`);
    }
    if (!['NON_ENUMERATING', 'SAFE_DETAILS'].includes(definition.disclosure)) {
      problems.push(`${where} has an unknown disclosure policy`);
    }
    const reconciles = definition.retry === 'RECONCILE_BEFORE_RETRY';
    if (reconciles !== (definition.reconciliation === 'REQUIRED')) {
      problems.push(
        `${where} must pair required reconciliation with RECONCILE_BEFORE_RETRY`,
      );
    }
    if (definition.outcome === 'INDETERMINATE' && !reconciles) {
      problems.push(`${where} is indeterminate but permits plain retry`);
    }
    if (definition.outcome === 'UNAVAILABLE' && definition.status !== 503) {
      problems.push(`${where} is unavailable but not 503`);
    }
    const details = definition.safeDetails;
    if (
      new Set(details).size !== details.length ||
      details.some((key) => !DETAIL_KEY.test(key))
    ) {
      problems.push(`${where} has duplicate or malformed safe-detail keys`);
    }
    if (definition.emittedBy.length === 0) {
      problems.push(`${where} must name its emitter or RESERVED`);
    }
  }
  return problems;
}
