/**
 * BPB-API-REPLAY D2 - policy-input boundary (non-activating).
 *
 * Pure verdict functions for durable idempotency and operation-specific replay:
 * the declared idempotency record, the recovery state after a process kill, the
 * external-effect boundary, retention against a configured replay window, the
 * typed replay semantic and the per-operation client replay policy.
 *
 * Deliberately has NO I/O: no Prisma, no Nest, no clock (callers pass `now`).
 * It admits no route and grants no authority; the interceptor and services
 * gather facts from tenant- and school-scoped queries and ask for the verdict.
 * No duration is invented: the replay window is a named input and an absent
 * window refuses every retention decision (fail closed).
 *
 * Spec: features/feature-56-api-replay.md (FR-001..FR-011). Refusal codes are
 * WORKING LABELS in the DOMAIN.CATEGORY.SPECIFIC form.
 */

export const REPLAY_SEMANTICS = [
  'CREATE',
  'AGGREGATE_REPLACE',
  'APPEND',
  'STATE_TRANSITION',
  'FILE_TRANSFER',
  'PROVIDER_EFFECT',
] as const;
export type ReplaySemantic = (typeof REPLAY_SEMANTICS)[number];

export const CLIENT_REPLAY_POLICIES = [
  'NEVER',
  'AFTER_REFRESH',
  'AFTER_DELAY',
  'RECONCILE_BEFORE_RETRY',
] as const;
export type ClientReplayPolicy = (typeof CLIENT_REPLAY_POLICIES)[number];

export const REPLAY_REFUSAL_CODES = {
  undeclared: 'API.REPLAY.OPERATION_NOT_DECLARED',
  differentDigest: 'API.REPLAY.KEY_REUSED_WITH_DIFFERENT_REQUEST',
  windowNotConfigured: 'API.REPLAY.WINDOW_NOT_CONFIGURED',
  retentionTooShort: 'API.REPLAY.RETENTION_NOT_BEYOND_WINDOW',
  cleanupRefused: 'API.REPLAY.CLEANUP_REFUSED',
  indeterminate: 'API.REPLAY.OUTCOME_INDETERMINATE',
  effectDenied: 'API.REPLAY.EFFECT_DENIED_AT_BOUNDARY',
  reconcileNotAuthorized: 'API.REPLAY.RECONCILIATION_NOT_AUTHORIZED',
} as const;

// ------------------------------------------------------ FR-001 declaration

export interface ReplayOperationDeclaration {
  readonly catalogueOperationId?: string;
  readonly intentId?: string;
  readonly idempotencyKey?: string;
  readonly digestVersion?: number;
  readonly tenantId?: string;
  /** Required when the operation is school- or resource-scoped. */
  readonly schoolId?: string | null;
  readonly schoolScoped: boolean;
  readonly baseVersions?: Readonly<Record<string, string | number>>;
  readonly semantic?: ReplaySemantic;
  readonly clientPolicy?: ClientReplayPolicy;
  /** Server-issued; required for PROVIDER_EFFECT. */
  readonly effectId?: string;
}

export type ReplayAdmission =
  | { readonly admitted: true }
  | {
      readonly admitted: false;
      readonly code: string;
      readonly missing: string[];
    };

const blank = (v: string | undefined | null): boolean => !v || !v.trim();

/** FR-001: an operation that cannot declare the whole record is not admitted. */
export function admitReplayOperation(
  d: ReplayOperationDeclaration,
): ReplayAdmission {
  const missing: string[] = [];
  if (blank(d.catalogueOperationId)) missing.push('catalogue_operation_id');
  if (blank(d.intentId)) missing.push('intent_id');
  if (blank(d.idempotencyKey)) missing.push('idempotency_key');
  if (!d.digestVersion || d.digestVersion < 1) missing.push('digest_version');
  if (blank(d.tenantId)) missing.push('tenant_id');
  if (d.schoolScoped && blank(d.schoolId)) missing.push('school_id');
  if (!d.baseVersions) missing.push('base_versions');
  if (!d.semantic || !REPLAY_SEMANTICS.includes(d.semantic)) {
    missing.push('replay_semantic');
  }
  if (!d.clientPolicy || !CLIENT_REPLAY_POLICIES.includes(d.clientPolicy)) {
    missing.push('client_replay_policy');
  }
  if (d.semantic === 'PROVIDER_EFFECT' && blank(d.effectId)) {
    missing.push('effect_id');
  }
  return missing.length === 0
    ? { admitted: true }
    : { admitted: false, code: REPLAY_REFUSAL_CODES.undeclared, missing };
}

/** The stored key is namespaced by tenant; it is never a global identity. */
export function namespacedReplayKey(tenantId: string, key: string): string {
  return `${tenantId}:${key}`;
}

// ----------------------------------------------- FR-003 / FR-004 recovery

export type ReplayRecoveryState =
  'NO_STATE' | 'PENDING' | 'COMPLETED' | 'INDETERMINATE';

export interface ReplayProgress {
  readonly reserved: boolean;
  readonly businessCommitted: boolean;
  readonly completionPersisted: boolean;
}

export interface ReplayRecoveryVerdict {
  readonly state: ReplayRecoveryState;
  /** What a retry of the same intent, key and digest must do. */
  readonly retry: 'EXECUTE' | 'RETURN_STORED' | 'RECONCILE';
}

/**
 * FR-004: reservation and business effect share one transaction, so a kill
 * before commit leaves NO state; a kill after commit leaves the persisted
 * completion, which a retry on another instance returns. A reservation without
 * a committed effect that outlives its holder is never proof of no effect
 * (FR-005): it is INDETERMINATE and the retry reconciles.
 */
export function recoveryVerdict(p: ReplayProgress): ReplayRecoveryVerdict {
  if (!p.reserved && !p.businessCommitted) {
    return { state: 'NO_STATE', retry: 'EXECUTE' };
  }
  if (p.businessCommitted && p.completionPersisted) {
    return { state: 'COMPLETED', retry: 'RETURN_STORED' };
  }
  if (p.businessCommitted && !p.completionPersisted) {
    return { state: 'INDETERMINATE', retry: 'RECONCILE' };
  }
  return { state: 'PENDING', retry: 'RECONCILE' };
}

/** Response may only be released once the completion record is durable. */
export function mayReleaseResponse(p: ReplayProgress): boolean {
  return p.businessCommitted && p.completionPersisted;
}

// -------------------------------------------------- FR-008 retention window

export interface ReplayWindowConfig {
  /** Named configuration value; undefined means not admitted. */
  readonly maxReplayWindowMs?: number;
}

export type RetentionVerdict =
  | { readonly ok: true; readonly retainUntil: Date }
  | { readonly ok: false; readonly code: string };

/**
 * FR-008: retention must be strictly longer than the configured window. With no
 * configured window nothing is decided, so no duration is ever invented.
 */
export function retentionVerdict(
  cfg: ReplayWindowConfig,
  retentionMs: number,
  createdAt: Date,
): RetentionVerdict {
  const w = cfg.maxReplayWindowMs;
  if (w === undefined || !Number.isFinite(w) || w <= 0) {
    return { ok: false, code: REPLAY_REFUSAL_CODES.windowNotConfigured };
  }
  if (!(retentionMs > w)) {
    return { ok: false, code: REPLAY_REFUSAL_CODES.retentionTooShort };
  }
  return { ok: true, retainUntil: new Date(createdAt.getTime() + retentionMs) };
}

export type CleanupVerdict =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly code: string };

/**
 * Cleanup is refused at or before retain_until, for any row not terminal, and
 * whenever the window is not configured.
 */
export function cleanupVerdict(
  cfg: ReplayWindowConfig,
  row: { retainUntil?: Date | null; state: ReplayRecoveryState },
  now: Date,
): CleanupVerdict {
  const w = cfg.maxReplayWindowMs;
  if (w === undefined || !(w > 0)) {
    return { allowed: false, code: REPLAY_REFUSAL_CODES.windowNotConfigured };
  }
  if (row.state !== 'COMPLETED' || !row.retainUntil) {
    return { allowed: false, code: REPLAY_REFUSAL_CODES.cleanupRefused };
  }
  return now.getTime() > row.retainUntil.getTime()
    ? { allowed: true }
    : { allowed: false, code: REPLAY_REFUSAL_CODES.cleanupRefused };
}

/** After permitted cleanup an old request must not silently create an effect. */
export function oldRequestAfterCleanup(
  requestAgeMs: number,
  cfg: ReplayWindowConfig,
): 'EXECUTE' | 'REFUSE_STALE' {
  const w = cfg.maxReplayWindowMs;
  return w !== undefined && requestAgeMs <= w ? 'EXECUTE' : 'REFUSE_STALE';
}

// ----------------------------------- FR-006 / FR-007 external-effect boundary

export interface ExternalEffectFacts {
  readonly mode: 'INITIATE' | 'RECONCILE';
  readonly headroomReserved: boolean;
  readonly auditFactDurable: boolean;
  readonly actorActive: boolean;
  readonly profileEnabled: boolean;
  /** Narrow, authenticated reconciliation capability of the caller. */
  readonly reconcileAuthorized: boolean;
  /** Intent already reserved for this effect. */
  readonly intentReserved: boolean;
}

export type ExternalEffectVerdict =
  | { readonly allow: true; readonly action: 'INITIATE' | 'RECONCILE' }
  | { readonly allow: false; readonly code: string };

/**
 * Authority is rechecked at the boundary, not only at request time. After
 * revocation or profile disablement a new effect is denied but a narrowly
 * authorized reconciliation of the already-reserved intent stays possible and
 * never starts a replacement initiation.
 */
export function externalEffectBoundary(
  f: ExternalEffectFacts,
): ExternalEffectVerdict {
  if (f.mode === 'RECONCILE') {
    return f.intentReserved && f.reconcileAuthorized
      ? { allow: true, action: 'RECONCILE' }
      : { allow: false, code: REPLAY_REFUSAL_CODES.reconcileNotAuthorized };
  }
  if (!f.actorActive || !f.profileEnabled) {
    return { allow: false, code: REPLAY_REFUSAL_CODES.effectDenied };
  }
  if (!f.headroomReserved || !f.auditFactDurable) {
    return { allow: false, code: REPLAY_REFUSAL_CODES.effectDenied };
  }
  return { allow: true, action: 'INITIATE' };
}

// ------------------------------------- FR-009 / FR-010 / FR-011 client replay

/**
 * Fail-closed default client policy per semantic. The transport method never
 * selects behaviour. STAND-IN until the operation catalogue (ADR-007) declares
 * each operation's policy explicitly.
 */
export function defaultClientPolicy(s: ReplaySemantic): ClientReplayPolicy {
  switch (s) {
    case 'CREATE':
    case 'AGGREGATE_REPLACE':
      return 'AFTER_REFRESH';
    case 'FILE_TRANSFER':
      return 'AFTER_DELAY';
    case 'APPEND':
    case 'STATE_TRANSITION':
    case 'PROVIDER_EFFECT':
      return 'RECONCILE_BEFORE_RETRY';
  }
}

export interface ClientReplayBinding {
  readonly principal: string;
  readonly scope: string;
  readonly bodyDigest: string;
  readonly operation: string;
  readonly intentId: string;
  readonly idempotencyKey: string;
  readonly sessionGeneration: number;
}

export type ClientRetryTrigger = 'HTTP_401' | 'TIMEOUT';
export type ClientRetryVerdict =
  { readonly action: 'REPLAY' } | { readonly action: 'QUERY_ORIGINAL_INTENT' };

/**
 * FR-011: replay only when the policy allows it for the trigger and every
 * binding field is unchanged; otherwise query the original intent.
 */
export function clientRetryVerdict(
  policy: ClientReplayPolicy,
  trigger: ClientRetryTrigger,
  original: ClientReplayBinding,
  current: ClientReplayBinding,
): ClientRetryVerdict {
  const unchanged = (
    Object.keys(original) as (keyof ClientReplayBinding)[]
  ).every((k) => original[k] === current[k]);
  const allowed =
    (trigger === 'HTTP_401' && policy === 'AFTER_REFRESH') ||
    (trigger === 'TIMEOUT' && policy === 'AFTER_DELAY');
  return allowed && unchanged
    ? { action: 'REPLAY' }
    : { action: 'QUERY_ORIGINAL_INTENT' };
}

export interface TimeoutAnswer {
  readonly status: 409;
  readonly code: string;
  readonly reconciliationIdentity: { intentId: string; operation: string };
}

/** FR-010: a timeout after a possible effect is indeterminate, never a 502. */
export function timeoutAfterPossibleEffect(
  intentId: string,
  operation: string,
): TimeoutAnswer {
  return {
    status: 409,
    code: REPLAY_REFUSAL_CODES.indeterminate,
    reconciliationIdentity: { intentId, operation },
  };
}
