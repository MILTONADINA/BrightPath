/**
 * BPA-TYPED-OFFLINE D2 - policy-input and target-contract boundary
 * (non-activating) for offline envelopes, typed operation records and the
 * legacy generic table-sync routes (FR-001, FR-002, FR-003, FR-010; US-39.1).
 *
 * Pure verdict functions: no Prisma, no Nest, no clock (callers pass `now`).
 * FIRST_SCHOOL_PORTAL_V1 is online-only (LB-18): it declares NO offline
 * envelope, so every offline journey and every generic-sync route is denied
 * there. Envelope values (limits, purge vs export) for later native profiles
 * stay OPEN (spec open question 3) and are supplied by the profile, never
 * defaulted here.
 */

// ------------------------------------------------------------ envelope (FR-001)

/** Every part an offline envelope MUST declare; missing any one rejects it. */
export const OFFLINE_ENVELOPE_PARTS = [
  'preload_authority',
  'partition',
  'versions',
  'limits',
  'stale_state',
  'custody',
  'logout_recovery',
] as const;
export type OfflineEnvelopePart = (typeof OFFLINE_ENVELOPE_PARTS)[number];

export interface OfflineEnvelope {
  journey_id: string;
  preload_authority?: { catalogue_operation_id: string };
  partition?: {
    principal_id: string;
    tenant_id: string;
    school_id: string;
    schema_profile_version: string;
  };
  versions?: { dataset_version: string; operation_versions: readonly string[] };
  limits?: { max_items: number; max_bytes: number };
  stale_state?: {
    max_age_seconds: number;
    on_stale: 'LOCK' | 'READ_ONLY_LABELLED';
  };
  custody?: { storage: 'ENCRYPTED_DRIFT'; key_custody: string };
  logout_recovery?: {
    on_logout: 'PURGE' | 'EXPORT_THEN_PURGE';
    on_revocation: 'PURGE' | 'LOCK';
  };
  /** Device-loss before sync is an explicit RPO limitation (FR-002). */
  device_loss_rpo_statement?: string;
  /** The exact named offline portion; nothing outside it is promised. */
  offline_operations?: readonly string[];
}

export type EnvelopeVerdict =
  | { admitted: true }
  | { admitted: false; missing: OfflineEnvelopePart[]; invalid: string[] };

function positiveInt(n: unknown): boolean {
  return typeof n === 'number' && Number.isInteger(n) && n > 0;
}

function nonBlank(s: unknown): boolean {
  return typeof s === 'string' && s.trim().length > 0;
}

/**
 * FR-001 / BP-BLUEPRINT-0017-AC-001: an envelope missing any part is rejected
 * at admission with the missing part named.
 */
export function validateOfflineEnvelope(env: OfflineEnvelope): EnvelopeVerdict {
  const missing = OFFLINE_ENVELOPE_PARTS.filter(
    (p) => env[p] === undefined || env[p] === null,
  );
  const invalid: string[] = [];
  if (
    env.preload_authority &&
    !nonBlank(env.preload_authority.catalogue_operation_id)
  )
    invalid.push('preload_authority.catalogue_operation_id');
  if (env.partition) {
    for (const k of [
      'principal_id',
      'tenant_id',
      'school_id',
      'schema_profile_version',
    ] as const) {
      if (!nonBlank(env.partition[k])) invalid.push(`partition.${k}`);
    }
  }
  if (
    env.versions &&
    (!nonBlank(env.versions.dataset_version) ||
      env.versions.operation_versions.length === 0)
  )
    invalid.push('versions');
  if (
    env.limits &&
    (!positiveInt(env.limits.max_items) || !positiveInt(env.limits.max_bytes))
  )
    invalid.push('limits');
  if (env.stale_state && !positiveInt(env.stale_state.max_age_seconds))
    invalid.push('stale_state.max_age_seconds');
  if (env.custody && !nonBlank(env.custody.key_custody))
    invalid.push('custody.key_custody');
  if (!nonBlank(env.device_loss_rpo_statement))
    invalid.push('device_loss_rpo_statement');
  if (!env.offline_operations || env.offline_operations.length === 0)
    invalid.push('offline_operations');
  if (missing.length === 0 && invalid.length === 0) return { admitted: true };
  return { admitted: false, missing, invalid };
}

// ------------------------------------------------- offline portion (FR-002)

export type ConnectivityHint = 'INTERFACE_UP' | 'INTERFACE_DOWN';

export interface ReachabilityProbe {
  /** Result of a bounded, authenticated request; null when none was made. */
  authenticated_status: number | null;
  elapsed_ms: number;
  timeout_ms: number;
}

/**
 * FR-002: interface connectivity is only a hint; reachability is proved by a
 * bounded authenticated request that answered 2xx within its timeout.
 */
export function isReachable(
  _hint: ConnectivityHint,
  probe: ReachabilityProbe,
): boolean {
  if (probe.authenticated_status === null) return false;
  if (!(probe.timeout_ms > 0) || probe.elapsed_ms > probe.timeout_ms)
    return false;
  return probe.authenticated_status >= 200 && probe.authenticated_status < 300;
}

export type OfflineAvailability =
  | { available: true; label: 'LOCAL_PENDING' }
  | { available: false; state: 'EXPLICIT_OFFLINE' | 'LOCKED' };

/**
 * FR-002: after disconnect only the envelope's named operations work, and
 * their result is labelled local/pending, never server-committed.
 */
export function offlineAvailability(
  env: OfflineEnvelope | null,
  catalogueOperationId: string,
  facts: { now: Date; preloaded_at: Date; revoked: boolean },
): OfflineAvailability {
  if (!env || validateOfflineEnvelope(env).admitted !== true)
    return { available: false, state: 'EXPLICIT_OFFLINE' };
  if (facts.revoked) return { available: false, state: 'LOCKED' };
  const ageSeconds =
    (facts.now.getTime() - facts.preloaded_at.getTime()) / 1000;
  if (
    env.stale_state &&
    ageSeconds > env.stale_state.max_age_seconds &&
    env.stale_state.on_stale === 'LOCK'
  ) {
    return { available: false, state: 'LOCKED' };
  }
  if (!env.offline_operations?.includes(catalogueOperationId))
    return { available: false, state: 'EXPLICIT_OFFLINE' };
  return { available: true, label: 'LOCAL_PENDING' };
}

// -------------------------------------------- typed operation record (FR-003)

export const TYPED_OPERATION_STATES = [
  'pending',
  'sending',
  'conflict',
  'indeterminate',
  'done',
  'locked',
] as const;
export type TypedOperationState = (typeof TYPED_OPERATION_STATES)[number];

export interface TypedOperationRecord {
  intent_id: string;
  catalogue_operation_id: string;
  idempotency_key: string;
  authored_version: string;
  base_version: string | null;
  dependency_versions: Readonly<Record<string, string>>;
  payload: Readonly<Record<string, unknown>>;
  state: TypedOperationState;
  recovery: 'RETRY_SAME_INTENT' | 'RECONCILE' | 'EXPORT_OR_PURGE';
}

export interface TypedOperationAllow {
  catalogue_operation_id: string;
  /** Minimum validated payload: exactly these keys, nothing more. */
  payload_keys: readonly string[];
}

export type TypedRecordRefusal =
  | 'GENERIC_TABLE_PAYLOAD'
  | 'NOT_ALLOWLISTED'
  | 'MISSING_INTENT_ID'
  | 'IDEMPOTENCY_NOT_BOUND'
  | 'MISSING_VERSION'
  | 'PAYLOAD_NOT_MINIMAL'
  | 'CREDENTIAL_IN_PAYLOAD'
  | 'UNKNOWN_STATE';

const GENERIC_MARKERS = [
  'table',
  'tableName',
  'entityId',
  'method',
  'url',
  'path',
  'headers',
];
const CREDENTIAL_MARKERS =
  /(token|password|secret|authorization|cookie|api[_-]?key)/i;
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** The idempotency key is bound to the operation and the intent. */
export function boundIdempotencyKey(
  catalogueOperationId: string,
  intentId: string,
): string {
  return `${catalogueOperationId}:${intentId}`;
}

/**
 * FR-003: only generated allowlisted typed records are accepted; generic
 * table names, arbitrary payloads and arbitrary HTTP replays are refused.
 */
export function validateTypedOperationRecord(
  record: TypedOperationRecord,
  allowlist: ReadonlyMap<string, TypedOperationAllow>,
): TypedRecordRefusal[] {
  const out: TypedRecordRefusal[] = [];
  const raw = record as unknown as Record<string, unknown>;
  if (
    GENERIC_MARKERS.some((k) => k in raw) ||
    GENERIC_MARKERS.some((k) => k in (record.payload ?? {}))
  ) {
    out.push('GENERIC_TABLE_PAYLOAD');
  }
  const allow = allowlist.get(record.catalogue_operation_id);
  if (!allow) out.push('NOT_ALLOWLISTED');
  if (!nonBlank(record.intent_id) || !UUID.test(record.intent_id))
    out.push('MISSING_INTENT_ID');
  if (
    record.idempotency_key !==
    boundIdempotencyKey(record.catalogue_operation_id, record.intent_id)
  ) {
    out.push('IDEMPOTENCY_NOT_BOUND');
  }
  if (
    !nonBlank(record.authored_version) ||
    record.base_version === undefined ||
    !record.dependency_versions
  ) {
    out.push('MISSING_VERSION');
  }
  const keys = Object.keys(record.payload ?? {});
  if (
    allow &&
    (keys.length !== allow.payload_keys.length ||
      keys.some((k) => !allow.payload_keys.includes(k)))
  ) {
    out.push('PAYLOAD_NOT_MINIMAL');
  }
  if (keys.some((k) => CREDENTIAL_MARKERS.test(k)))
    out.push('CREDENTIAL_IN_PAYLOAD');
  if (!TYPED_OPERATION_STATES.includes(record.state)) out.push('UNKNOWN_STATE');
  return out;
}

/** Same intent_id with different effect-defining content is a conflict. */
export function replayOutcome(
  stored: { request_digest: string } | null,
  incomingDigest: string,
): 'FIRST' | 'REPLAY_RECORDED_OUTCOME' | 'CONFLICT' {
  if (!stored) return 'FIRST';
  return stored.request_digest === incomingDigest
    ? 'REPLAY_RECORDED_OUTCOME'
    : 'CONFLICT';
}

// ---------------------------------------------- legacy generic sync (FR-010)

/** Exact legacy handler identities (class + method), never a prefix. */
export const LEGACY_GENERIC_SYNC_HANDLERS: Readonly<
  Record<string, readonly string[]>
> = {
  SyncController: ['refuseTableEnvelope'],
  SyncRecordController: [
    'syncRecordCreate',
    'syncRecordUpdate',
    'syncRecordDelete',
  ],
  SyncOfflineController: ['getOfflinePack'],
};

export const LEGACY_GENERIC_SYNC_OPERATION_IDS: Readonly<
  Record<string, string>
> = {
  'SyncController.refuseTableEnvelope': 'legacy.sync.table_push',
  'SyncRecordController.syncRecordCreate': 'legacy.sync.record_create',
  'SyncRecordController.syncRecordUpdate': 'legacy.sync.record_update',
  'SyncRecordController.syncRecordDelete': 'legacy.sync.record_delete',
  'SyncOfflineController.getOfflinePack': 'legacy.sync.offline_pack',
};

/**
 * Reconciliation reads that stay usable under an emergency disable or a TCB
 * fault (spec API table: GET /sync/conflicts/:table/:id; FR-013).
 */
export const RECONCILIATION_HANDLERS: Readonly<
  Record<string, readonly string[]>
> = {
  SyncConflictReadController: ['read'],
};

export function isReconciliationHandler(
  controller: string,
  handler: string,
): boolean {
  return RECONCILIATION_HANDLERS[controller]?.includes(handler) === true;
}

export function legacyGenericSyncOperationId(
  controller: string,
  handler: string,
): string | null {
  return LEGACY_GENERIC_SYNC_HANDLERS[controller]?.includes(handler)
    ? (LEGACY_GENERIC_SYNC_OPERATION_IDS[`${controller}.${handler}`] ?? null)
    : null;
}

/**
 * FR-010: a legacy generic route is denied unless the active profile
 * explicitly enables its legacy operation id (no profile enables them today;
 * FIRST_SCHOOL_PORTAL_V1 never does).
 */
export function legacyGenericSyncVerdict(
  operationId: string | null,
  profileEnabled: ReadonlySet<string>,
): 'NOT_LEGACY' | 'ALLOW_COMPAT' | 'DENY' {
  if (operationId === null) return 'NOT_LEGACY';
  return profileEnabled.has(operationId) ? 'ALLOW_COMPAT' : 'DENY';
}
