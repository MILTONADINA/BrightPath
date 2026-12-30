/**
 * BPB-API-REPLAY FR-011 / US-56.5 — client replay decision for the shared
 * portal transport.
 *
 * The generic "replay any request after a 401 refresh" and "resend any request
 * after a timeout" behaviour is NONCONFORMING (feature 56 FR-011). Until the
 * full client transport replacement lands (feature 56 Out of Scope), this
 * guard fails closed:
 *  - GET, HEAD and OPTIONS may be resent (no effect);
 *  - any other method is resent only when the request carries an explicit
 *    generated replay policy that allows the trigger (AFTER_REFRESH for a 401,
 *    AFTER_DELAY for a timeout) AND its binding (principal, tenant/school
 *    scope, body digest, operation, intent, Idempotency-Key and session
 *    generation) recorded before send is unchanged after the refresh/delay;
 *  - otherwise the caller receives ReplayReconcileRequiredError and must query
 *    the original intent (RECONCILE_BEFORE_RETRY).
 * No effectful call carries a generated policy today, so every one fails closed.
 */

export const CLIENT_REPLAY_POLICIES = [
  'NEVER',
  'AFTER_REFRESH',
  'AFTER_DELAY',
  'RECONCILE_BEFORE_RETRY',
] as const;
export type ClientReplayPolicy = (typeof CLIENT_REPLAY_POLICIES)[number];

/**
 * HTTP_401: resend after a session refresh. TIMEOUT: resend after a delay.
 * CSRF_REFRESH: resend after a generic 403 on a cookie request whose CSRF
 * proof, re-derived from the session status, differs from the one sent (the
 * handle was rotated by another tab); a session-proof refresh, so it is
 * allowed only by AFTER_REFRESH, exactly like HTTP_401.
 */
export type ClientReplayTrigger = 'HTTP_401' | 'TIMEOUT' | 'CSRF_REFRESH';

/** The generated per-operation policy a request declares (x-brightpath-replay). */
export interface GeneratedReplayPolicy {
  readonly policy: ClientReplayPolicy;
  readonly catalogueOperationId: string;
  readonly intentId: string;
}

/** Session facts the host supplies; null when unknown (fails closed). */
export interface ReplaySessionContext {
  readonly principalId: string;
  /** Tenant and school scope, e.g. `${tenantId}/${schoolId}`. */
  readonly scope: string;
  readonly sessionGeneration: number | string;
}

export interface ReplayBinding {
  readonly principal: string;
  readonly scope: string;
  readonly bodyDigest: string;
  readonly operation: string;
  readonly intentId: string;
  readonly idempotencyKey: string;
  readonly sessionGeneration: string;
}

export const SAFE_REPLAY_METHODS = ['GET', 'HEAD', 'OPTIONS'] as const;

export const RECONCILE_BEFORE_RETRY = 'RECONCILE_BEFORE_RETRY' as const;

/** Typed refusal: the caller must query the original intent, not resend. */
export class ReplayReconcileRequiredError extends Error {
  readonly code = RECONCILE_BEFORE_RETRY;
  constructor(
    readonly trigger: ClientReplayTrigger,
    readonly reason:
      | 'NO_GENERATED_POLICY'
      | 'POLICY_FORBIDS_TRIGGER'
      | 'BINDING_UNAVAILABLE'
      | 'BINDING_CHANGED',
    readonly catalogueOperationId: string | undefined,
    readonly intentId: string | undefined,
    readonly originalError: unknown,
  ) {
    super(
      'The outcome of this request is unconfirmed. Check its status before retrying.',
    );
    this.name = 'ReplayReconcileRequiredError';
  }
}

export function isSafeReplayMethod(method: string | undefined): boolean {
  const m = (method ?? 'GET').toUpperCase();
  return (SAFE_REPLAY_METHODS as readonly string[]).includes(m);
}

function canonical(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value) ?? 'undefined';
  }
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  const entries = Object.keys(value as Record<string, unknown>)
    .sort()
    .map(
      (k) =>
        `${JSON.stringify(k)}:${canonical((value as Record<string, unknown>)[k])}`,
    );
  return `{${entries.join(',')}}`;
}

/**
 * Digest of the request body. Axios serializes `data` to a JSON string after
 * the request interceptors run, so a JSON string is parsed back first: the
 * object before send and the string seen at replay give the same digest.
 */
export function replayBodyDigest(data: unknown): string {
  let value = data;
  if (typeof data === 'string') {
    try {
      value = JSON.parse(data) as unknown;
    } catch {
      value = data;
    }
  }
  const text = canonical(value);
  // FNV-1a 32-bit over the canonical text, twice with different seeds.
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ text.length;
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x01000193 ^ 0x5bd1e995) >>> 0;
  }
  return `${a.toString(16).padStart(8, '0')}${b.toString(16).padStart(8, '0')}:${text.length}`;
}

/** Builds the binding, or null when any field is unknown (fails closed). */
export function captureReplayBinding(
  policy: GeneratedReplayPolicy | undefined,
  session: ReplaySessionContext | null | undefined,
  idempotencyKey: string | undefined,
  data: unknown,
): ReplayBinding | null {
  if (!policy || !session || !idempotencyKey) return null;
  if (!session.principalId || !session.scope) return null;
  if (!policy.catalogueOperationId || !policy.intentId) return null;
  return {
    principal: session.principalId,
    scope: session.scope,
    bodyDigest: replayBodyDigest(data),
    operation: policy.catalogueOperationId,
    intentId: policy.intentId,
    idempotencyKey,
    sessionGeneration: String(session.sessionGeneration),
  };
}

export type ReplayDecision =
  | { readonly action: 'REPLAY' }
  | { readonly action: 'RECONCILE'; readonly error: ReplayReconcileRequiredError };

export interface ReplayDecisionInput {
  readonly trigger: ClientReplayTrigger;
  readonly method: string | undefined;
  readonly policy: GeneratedReplayPolicy | undefined;
  readonly original: ReplayBinding | null | undefined;
  readonly current: ReplayBinding | null | undefined;
  readonly cause: unknown;
}

const BINDING_FIELDS: readonly (keyof ReplayBinding)[] = [
  'principal',
  'scope',
  'bodyDigest',
  'operation',
  'intentId',
  'idempotencyKey',
  'sessionGeneration',
];

/** FR-011 decision for a resend after a 401 refresh or a timeout. */
export function decideClientReplay(input: ReplayDecisionInput): ReplayDecision {
  if (isSafeReplayMethod(input.method)) return { action: 'REPLAY' };
  const { policy, original, current, trigger } = input;
  const refuse = (
    reason: ReplayReconcileRequiredError['reason'],
  ): ReplayDecision => ({
    action: 'RECONCILE',
    error: new ReplayReconcileRequiredError(
      trigger,
      reason,
      policy?.catalogueOperationId,
      policy?.intentId,
      input.cause,
    ),
  });
  if (!policy || !CLIENT_REPLAY_POLICIES.includes(policy.policy)) {
    return refuse('NO_GENERATED_POLICY');
  }
  const allowed =
    ((trigger === 'HTTP_401' || trigger === 'CSRF_REFRESH') &&
      policy.policy === 'AFTER_REFRESH') ||
    (trigger === 'TIMEOUT' && policy.policy === 'AFTER_DELAY');
  if (!allowed) return refuse('POLICY_FORBIDS_TRIGGER');
  if (!original || !current) return refuse('BINDING_UNAVAILABLE');
  const unchanged = BINDING_FIELDS.every((k) => original[k] === current[k]);
  return unchanged ? { action: 'REPLAY' } : refuse('BINDING_CHANGED');
}
