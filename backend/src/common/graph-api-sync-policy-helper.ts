/**
 * Feature 57 (API sync) D2 - policy-input and target-contract boundary
 * (non-activating).
 *
 * Pure verdict functions for offline preload, intent retention, send, pull,
 * conflict and repair. They DELEGATE to the real feature-57 vocabulary rather
 * than copying it: the closed operation catalogue (sync-operation-catalogue),
 * the offline release profile (sync-offline-profile), the per-operation
 * journey descriptors (sync-operation-journey + offline-journey-descriptor),
 * the typed batch outcome enum and its classifier
 * (sync-operation-batch.classify), the signed pull-cursor binding and its
 * retention bound (sync-pull-cursor.service), the authorization-lease rules
 * (sync-authorization-lease.policy), the per-operation conflict contracts
 * (sync-operation-conflict-contract) and the FR-013 changed-authority status.
 *
 * Deliberately has NO I/O: no Prisma client, no Nest provider, no clock
 * (callers pass every instant), no network. It enables no route, navigation
 * item, SDK operation or job and grants no authority: every verdict can only
 * refuse, lock, retain or label. Role labels never create authority here.
 *
 * Spec: features/feature-57-api-sync.md (FR-001..FR-029); FR-027 evidence
 * matrix and required mutants are modelled at the end of this file.
 */
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import {
  OfflineJourneyDescriptor,
  admitOfflineJourney,
} from '../offline/offline-journey-descriptor';
import {
  PRELOAD_STALE_REASONS,
  type PreloadDatasetDescriptor,
  type PreloadDatasetReason,
} from '../offline/offline-preload.types';
import {
  SYNC_OPERATION_CATALOGUE,
  SYNC_OPERATION_IDS,
  type SyncOperationDescriptor,
  type SyncOperationId,
} from '../sync/sync-operation-catalogue';
import {
  SYNC_OFFLINE_RELEASE_PROFILE,
  type SyncOfflineProfile,
  isOperationListed,
} from '../sync/sync-offline-profile';
import { SYNC_OPERATION_JOURNEYS } from '../sync/sync-operation-journey';
import {
  SYNC_BATCH_ITEM_STATUSES,
  type SyncBatchItemOutcome,
  type SyncBatchItemStatus,
  classifySyncBatchError,
} from '../sync/sync-operation-batch.classify';
import {
  type SyncOperationConflictContract,
  conflictContractFor,
} from '../sync/sync-operation-conflict-contract';
import {
  SYNC_PULL_CURSOR_MAX_AGE_MS,
  type SyncPullBinding,
} from '../sync/sync-pull-cursor.service';
import {
  type SyncLeasePartition,
  type SyncLeaseRow,
  leasePartitionKey,
  leaseState,
} from '../sync/sync-authorization-lease.policy';
import { semanticDigest } from '../sync/sync-operation-digest.helper';
import type { ChangedAuthorityReason } from '../sync/sync-operation-authority.helper';

// ------------------------------------------------------------------ helpers

type Journeys = Partial<Record<SyncOperationId, OfflineJourneyDescriptor>>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** True only for an id of the closed catalogue (never a widened string). */
export function isCatalogueOperation(id: unknown): id is SyncOperationId {
  return (
    typeof id === 'string' &&
    (SYNC_OPERATION_IDS as readonly string[]).includes(id)
  );
}

/** The typed status the REAL batch classifier gives one domain refusal. */
export function statusForCode(code: ErrorCode): SyncBatchItemStatus {
  return classifySyncBatchError(new DomainException(code, 'policy verdict'))
    .status;
}

// ---------------------------------------------------- surfaces and journeys

export type OfflineSurface = 'native' | 'pwa' | 'portal';

/**
 * Surfaces on which an offline queue may exist. FR-029 / LB-18: the portal is
 * online-only in FIRST_SCHOOL_PORTAL_V1 and the release profile is
 * 'native-offline-operations', so only the native app is admitted. A PWA MAY
 * stay unsupported for a native-only operation (FR-006).
 */
export const OFFLINE_ADMITTED_SURFACES: readonly OfflineSurface[] = ['native'];

export type JourneyRefusal =
  | 'NOT_IN_CATALOGUE'
  | 'NOT_LISTED'
  | 'DESCRIPTOR_MISSING'
  | 'DESCRIPTOR_INCOMPLETE'
  | 'SURFACE_NOT_ADMITTED';

export type JourneyAdmissionVerdict =
  | {
      admitted: true;
      operationId: SyncOperationId;
      descriptor: OfflineJourneyDescriptor;
      operation: SyncOperationDescriptor;
    }
  | { admitted: false; reason: JourneyRefusal; missing: string[] };

export interface AdmissionOptions {
  profile?: SyncOfflineProfile;
  journeys?: Journeys;
}

/**
 * FR-006 / FR-029: an operation is admitted offline only when it is in the
 * closed catalogue, listed by the release profile, carries a complete journey
 * descriptor and runs on an admitted surface. Anything else queues nothing.
 */
export function admitOfflineOperation(
  operationId: string,
  surface: OfflineSurface,
  options: AdmissionOptions = {},
): JourneyAdmissionVerdict {
  const profile = options.profile ?? SYNC_OFFLINE_RELEASE_PROFILE;
  const journeys = options.journeys ?? SYNC_OPERATION_JOURNEYS;
  if (!OFFLINE_ADMITTED_SURFACES.includes(surface)) {
    return { admitted: false, reason: 'SURFACE_NOT_ADMITTED', missing: [] };
  }
  if (!isCatalogueOperation(operationId)) {
    return { admitted: false, reason: 'NOT_IN_CATALOGUE', missing: [] };
  }
  if (!isOperationListed(profile, operationId)) {
    return { admitted: false, reason: 'NOT_LISTED', missing: [] };
  }
  const descriptor = journeys[operationId];
  if (!descriptor) {
    return {
      admitted: false,
      reason: 'DESCRIPTOR_MISSING',
      missing: [
        'schema_version',
        'queue_bound',
        'revocation_policy',
        'reset_behaviour',
      ],
    };
  }
  const admission = admitOfflineJourney(descriptor);
  if (!admission.admitted) {
    return {
      admitted: false,
      reason: 'DESCRIPTOR_INCOMPLETE',
      missing: [...admission.missing],
    };
  }
  return {
    admitted: true,
    operationId,
    descriptor,
    operation: SYNC_OPERATION_CATALOGUE[operationId],
  };
}

// ----------------------------------------------- descriptors and preloads

/**
 * Declared device-loss boundary (FR-014, FR-024). The measured RPO figure is
 * an undecided profile value: it stays null and is never invented. What IS
 * declared is the basis: everything not yet acknowledged COMMITTED by an
 * authenticated status read is lost with the device or its key.
 */
export const API_SYNC_DEVICE_LOSS_RPO = {
  basis: 'UNSYNCED_SINCE_LAST_AUTHENTICATED_COMMIT',
  measuredSeconds: null,
  recoversLostBytes: false,
} as const;

export type DescriptorActivationVerdict =
  | { activated: false; missing: string[] }
  | {
      activated: true;
      freshness: {
        observedAt: Date;
        expiresAt: Date | null;
        status: PreloadDatasetDescriptor['status'];
      } | null;
      deviceLossBoundary: typeof API_SYNC_DEVICE_LOSS_RPO;
    };

/**
 * FR-002: preload or queue activation needs a complete descriptor; a complete
 * descriptor displays its freshness (from the server preload descriptor) and
 * its device-loss boundary.
 */
export function evaluateDescriptorActivation(
  descriptor: OfflineJourneyDescriptor | null | undefined,
  preload: PreloadDatasetDescriptor | null = null,
): DescriptorActivationVerdict {
  if (!descriptor) {
    return {
      activated: false,
      missing: [
        'schema_version',
        'queue_bound',
        'revocation_policy',
        'reset_behaviour',
      ],
    };
  }
  const admission = admitOfflineJourney(descriptor);
  if (!admission.admitted) {
    return { activated: false, missing: [...admission.missing] };
  }
  return {
    activated: true,
    freshness: preload
      ? {
          observedAt: preload.observed_at,
          expiresAt: preload.expires_at,
          status: preload.status,
        }
      : null,
    deviceLossBoundary: API_SYNC_DEVICE_LOSS_RPO,
  };
}

export interface DatasetLabel {
  label: 'UNAVAILABLE' | 'STALE' | 'CURRENT';
  complete: boolean;
  reasons: PreloadDatasetReason[];
}

/**
 * FR-001: a dataset is CURRENT and complete only when the server descriptor
 * is AVAILABLE, COMPLETE and names no reason; a stale reason (revocation,
 * narrowing, cursor gap, lease end) is STALE; anything else UNAVAILABLE.
 */
export function labelPreloadDataset(
  descriptor: PreloadDatasetDescriptor | null,
): DatasetLabel {
  // First-run offline: no server descriptor was ever observed.
  if (!descriptor)
    return { label: 'UNAVAILABLE', complete: false, reasons: [] };
  const reasons = [...descriptor.reasons];
  const stale = reasons.some((r) =>
    (PRELOAD_STALE_REASONS as readonly string[]).includes(r),
  );
  if (stale) return { label: 'STALE', complete: false, reasons };
  const current =
    descriptor.status === 'AVAILABLE' &&
    descriptor.completeness === 'COMPLETE' &&
    reasons.length === 0;
  return current
    ? { label: 'CURRENT', complete: true, reasons }
    : { label: 'UNAVAILABLE', complete: false, reasons };
}

// -------------------------------------------------------- lease and custody

export interface ServerObservation {
  /** Server instant of the last authenticated observation. */
  serverNow: Date;
  /**
   * Monotonic time since that observation, or null when continuity was lost
   * (restart). The device wall clock is never an input.
   */
  monotonicElapsedMs: number | null;
}

export interface CachedAccessInput {
  lease: SyncLeaseRow | null;
  observation: ServerObservation;
  /** A relationship revocation the server reported on an authenticated read. */
  revocationObserved: boolean;
  /** Accepted only to prove it is ignored. */
  deviceWallClock?: Date;
}

export type CachedAccessVerdict =
  | { access: 'OPEN'; effectiveNow: Date }
  | {
      access: 'LOCKED';
      reason:
        | 'NO_LEASE'
        | 'REVOKED'
        | 'EXPIRED'
        | 'REOBSERVE_REQUIRED'
        | 'RELATIONSHIP_REVOKED';
    };

/**
 * FR-003: cached content opens only under an ACTIVE server lease evaluated at
 * server-observation time plus monotonic elapsed time. A restart (lost
 * monotonic continuity) or a stale wall clock can never prolong it; an
 * observed revocation locks immediately.
 */
export function evaluateCachedAccess(
  input: CachedAccessInput,
): CachedAccessVerdict {
  if (input.revocationObserved) {
    return { access: 'LOCKED', reason: 'RELATIONSHIP_REVOKED' };
  }
  if (!input.lease) return { access: 'LOCKED', reason: 'NO_LEASE' };
  const elapsed = input.observation.monotonicElapsedMs;
  if (elapsed === null || !Number.isFinite(elapsed) || elapsed < 0) {
    return { access: 'LOCKED', reason: 'REOBSERVE_REQUIRED' };
  }
  const effectiveNow = new Date(
    input.observation.serverNow.getTime() + elapsed,
  );
  const state = leaseState(input.lease, effectiveNow);
  if (state === 'REVOKED') return { access: 'LOCKED', reason: 'REVOKED' };
  if (state !== 'ACTIVE') return { access: 'LOCKED', reason: 'EXPIRED' };
  return { access: 'OPEN', effectiveNow };
}

/**
 * FR-003 / FR-023: a cached partition is revealed only to the exact principal,
 * tenant, school leaf and dataset it was written for (sha-256 partition key of
 * the real lease policy). Anything else locks it, untouched.
 */
export function evaluatePartitionAccess(
  stored: SyncLeasePartition,
  active: SyncLeasePartition | null,
): { reveal: boolean; action: 'OPEN' | 'LOCK' } {
  const same =
    active !== null && leasePartitionKey(stored) === leasePartitionKey(active);
  return same
    ? { reveal: true, action: 'OPEN' }
    : { reveal: false, action: 'LOCK' };
}

export interface RetainedReportInput {
  reportIdentity: string;
  asOf: Date;
  expiresAt: Date | null;
  revokedAt: Date | null;
  observation: ServerObservation;
}

/**
 * FR-005: a retained report always shows its as-of identity, locks at expiry
 * or revocation (no expiry = locked, deny by default), never renews read
 * authority and never implies current data.
 */
export function evaluateRetainedReport(input: RetainedReportInput) {
  const display = {
    reportIdentity: input.reportIdentity,
    asOf: input.asOf,
    label: 'AS_OF' as const,
  };
  const base = { display, renewsReadAuthority: false, impliesCurrent: false };
  if (input.revokedAt) return { ...base, access: 'PURGE' as const };
  const elapsed = input.observation.monotonicElapsedMs;
  if (
    !input.expiresAt ||
    elapsed === null ||
    input.observation.serverNow.getTime() + elapsed >= input.expiresAt.getTime()
  ) {
    return { ...base, access: 'LOCKED' as const };
  }
  return { ...base, access: 'OPEN' as const };
}

export interface CachedProjectionInput extends CachedAccessInput {
  observedAt: Date;
  cursorGap: boolean;
}

/**
 * FR-018: a cached projection (timetable) shows its observation time, locks on
 * an authenticated revocation or lease end, never claims to learn a remote
 * revocation while offline, and a cursor gap demands a scoped full resync.
 */
export function evaluateCachedProjection(input: CachedProjectionInput) {
  const access = evaluateCachedAccess(input);
  return {
    observedAtShown: input.observedAt,
    access,
    claimsInstantRemoteRevocation: false,
    resync: input.cursorGap ? ('FULL' as const) : null,
  };
}

// ----------------------------------------------- queue request and intent

/** The whitelisted fields of SyncOperationRecordDto (strict DTO). */
export const OPERATION_RECORD_FIELDS = [
  'operation_id',
  'intent_id',
  'idempotency_key',
  'semantic_digest',
  'sequence',
  'dependencies',
  'record_id',
  'base_version',
  'payload',
  'captured_authority',
] as const;

/** Table/action envelope shapes, including Flutter SyncOperation(table, entityId, data). */
const ENVELOPE_KEYS = [
  'table',
  'action',
  'entity',
  'entityId',
  'entity_id',
  'data',
];

const CREDENTIAL_KEY =
  /^(authorization|proxy[-_]?authorization|cookie|set[-_]?cookie|password|passcode|pin|secret|client[-_]?secret|api[-_]?key|access[-_]?token|refresh[-_]?token|id[-_]?token|session[-_]?token|bearer|private[-_]?key|provider[-_]?(key|token|secret))$/i;
const CREDENTIAL_VALUE =
  /^(bearer|basic)\s+\S+|^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.|^sk_(live|test)_|^-----BEGIN [A-Z ]*PRIVATE KEY-----/i;

/**
 * Paths of every credential-shaped key or value (bounded depth). FR-008 /
 * FR-012: no credential may enter a queued or durable payload.
 */
export function findCredentialPaths(
  value: unknown,
  path = '$',
  depth = 0,
): string[] {
  if (depth > 8) return [path];
  if (typeof value === 'string') {
    return CREDENTIAL_VALUE.test(value.trim()) ? [path] : [];
  }
  if (Array.isArray(value)) {
    return value.flatMap((v, i) =>
      findCredentialPaths(v, `${path}[${i}]`, depth + 1),
    );
  }
  if (!isRecord(value)) return [];
  return Object.keys(value).flatMap((key) => {
    const child = `${path}.${key}`;
    if (CREDENTIAL_KEY.test(key)) return [child];
    return findCredentialPaths(value[key], child, depth + 1);
  });
}

export interface IntentIdentity {
  intent_id: string;
  idempotency_key: string;
  semantic_digest: string;
  sequence: number;
  dependencies: readonly string[];
}

export type QueueRefusal =
  | 'UNSUPPORTED_PAYLOAD'
  | 'TABLE_ENVELOPE'
  | 'CREDENTIAL'
  | 'TRANSPORT_IDENTITY'
  | 'UNSUPPORTED_FIELD'
  | JourneyRefusal
  | 'SELF_DEPENDENCY'
  | 'DIGEST_MISMATCH';

export type QueueVerdict =
  | {
      outcome: 'RETAIN';
      saved: true;
      operationId: SyncOperationId;
      identity: IntentIdentity;
      baseVersion: string | null;
    }
  | {
      outcome: 'REFUSED';
      saved: false;
      reason: QueueRefusal;
      detail: string[];
    };

function refused(reason: QueueRefusal, detail: string[] = []): QueueVerdict {
  return { outcome: 'REFUSED', saved: false, reason, detail };
}

/**
 * FR-007 / FR-008: only a generated, allowlisted operation record is retained.
 * Table/action envelopes, credentials, a transport request_id posing as
 * identity, unknown fields, an unadmitted operation, a self-dependency or a
 * digest that does not match the payload are refused BEFORE any "saved" UI.
 */
export function evaluateQueueRequest(
  request: unknown,
  surface: OfflineSurface,
  options: AdmissionOptions = {},
): QueueVerdict {
  if (!isRecord(request)) return refused('UNSUPPORTED_PAYLOAD');
  const keys = Object.keys(request);
  const envelope = keys.filter((k) => ENVELOPE_KEYS.includes(k));
  if (envelope.length > 0) return refused('TABLE_ENVELOPE', envelope);
  const credentials = findCredentialPaths(request);
  if (credentials.length > 0) return refused('CREDENTIAL', credentials);
  if ('request_id' in request)
    return refused('TRANSPORT_IDENTITY', ['request_id']);
  const unknown = keys.filter(
    (k) => !(OPERATION_RECORD_FIELDS as readonly string[]).includes(k),
  );
  if (unknown.length > 0) return refused('UNSUPPORTED_FIELD', unknown);
  const operationId = request.operation_id;
  const admission = admitOfflineOperation(
    typeof operationId === 'string' ? operationId : '',
    surface,
    options,
  );
  if (!admission.admitted) return refused(admission.reason, admission.missing);
  const {
    intent_id,
    idempotency_key,
    semantic_digest,
    sequence,
    dependencies,
    record_id,
    base_version,
    payload,
  } = request;
  if (
    typeof intent_id !== 'string' ||
    typeof idempotency_key !== 'string' ||
    typeof semantic_digest !== 'string' ||
    typeof record_id !== 'string' ||
    typeof sequence !== 'number' ||
    !Number.isInteger(sequence) ||
    sequence < 0 ||
    !Array.isArray(dependencies) ||
    !dependencies.every((d) => typeof d === 'string') ||
    (payload !== undefined && !isRecord(payload)) ||
    (base_version !== undefined && typeof base_version !== 'string')
  ) {
    return refused('UNSUPPORTED_PAYLOAD');
  }
  if ((dependencies as string[]).includes(intent_id)) {
    return refused('SELF_DEPENDENCY');
  }
  const digest = semanticDigest(
    admission.operationId,
    record_id,
    (payload as Record<string, unknown> | undefined) ?? {},
  );
  if (digest !== semantic_digest) return refused('DIGEST_MISMATCH');
  return {
    outcome: 'RETAIN',
    saved: true,
    operationId: admission.operationId,
    identity: {
      intent_id,
      idempotency_key,
      semantic_digest,
      sequence,
      dependencies: [...(dependencies as string[])],
    },
    baseVersion: (base_version as string | undefined) ?? null,
  };
}

/** Identity equality; a transport request_id is never part of it. */
export function sameIntent(a: IntentIdentity, b: IntentIdentity): boolean {
  return (
    a.intent_id === b.intent_id &&
    a.idempotency_key === b.idempotency_key &&
    a.semantic_digest === b.semantic_digest &&
    a.sequence === b.sequence &&
    a.dependencies.length === b.dependencies.length &&
    a.dependencies.every((d, i) => d === b.dependencies[i])
  );
}

export interface RetainedIntent {
  operationId: SyncOperationId;
  identity: IntentIdentity;
  /** Transport attempt id: carried, never compared. */
  requestId?: string;
}

export type RetainOutcome =
  | { outcome: 'RETAINED'; queue: RetainedIntent[] }
  | { outcome: 'DUPLICATE'; queue: RetainedIntent[] }
  | {
      outcome: 'REFUSED_BEFORE_SAVE';
      queue: RetainedIntent[];
      reason:
        'IDENTITY_REUSED' | 'QUEUE_FULL' | 'KEY_FAILURE' | 'STORE_FAILURE';
    };

/**
 * FR-007 / FR-014: exactly one visible intent per intent_id. A duplicate
 * gesture or replay of the same identity is a no-op; a reused id or key with
 * different content, a full queue (journey queue_bound), a key or store
 * failure is refused before anything is called saved.
 */
export function retainIntent(
  queue: readonly RetainedIntent[],
  candidate: RetainedIntent,
  storage: { keyAvailable: boolean; writable: boolean },
  journeys: Journeys = SYNC_OPERATION_JOURNEYS,
): RetainOutcome {
  const current = [...queue];
  if (!storage.keyAvailable) {
    return {
      outcome: 'REFUSED_BEFORE_SAVE',
      queue: current,
      reason: 'KEY_FAILURE',
    };
  }
  if (!storage.writable) {
    return {
      outcome: 'REFUSED_BEFORE_SAVE',
      queue: current,
      reason: 'STORE_FAILURE',
    };
  }
  const byId = current.find(
    (q) => q.identity.intent_id === candidate.identity.intent_id,
  );
  if (byId) {
    return sameIntent(byId.identity, candidate.identity)
      ? { outcome: 'DUPLICATE', queue: current }
      : {
          outcome: 'REFUSED_BEFORE_SAVE',
          queue: current,
          reason: 'IDENTITY_REUSED',
        };
  }
  if (
    current.some(
      (q) => q.identity.idempotency_key === candidate.identity.idempotency_key,
    )
  ) {
    return {
      outcome: 'REFUSED_BEFORE_SAVE',
      queue: current,
      reason: 'IDENTITY_REUSED',
    };
  }
  const bound = journeys[candidate.operationId]?.queue_bound ?? 0;
  if (current.length >= bound) {
    return {
      outcome: 'REFUSED_BEFORE_SAVE',
      queue: current,
      reason: 'QUEUE_FULL',
    };
  }
  return { outcome: 'RETAINED', queue: [...current, candidate] };
}

/**
 * FR-011: dispatch order respects dependencies, then sequence. An intent whose
 * dependency is neither queued nor acknowledged waits (PENDING), it is never
 * sent out of order and never dropped.
 */
export function dispatchOrder(
  queue: readonly RetainedIntent[],
  acknowledged: ReadonlySet<string> = new Set(),
): { order: string[]; blocked: string[] } {
  const done = new Set(acknowledged);
  const order: string[] = [];
  const pending = [...queue].sort(
    (a, b) => a.identity.sequence - b.identity.sequence,
  );
  let progressed = true;
  while (progressed) {
    progressed = false;
    for (const q of pending) {
      const id = q.identity.intent_id;
      if (order.includes(id)) continue;
      if (q.identity.dependencies.every((d) => done.has(d))) {
        order.push(id);
        done.add(id);
        progressed = true;
      }
    }
  }
  const blocked = pending
    .map((q) => q.identity.intent_id)
    .filter((id) => !order.includes(id));
  // A dependency outside both the queue and the acknowledged set stays blocked.
  return { order, blocked };
}

// --------------------------------------------------------------- send

/** Every typed per-item status (FR-012 enum plus FR-013 CHANGED_AUTHORITY). */
export const API_SYNC_ITEM_STATUSES = SYNC_BATCH_ITEM_STATUSES;

export type BatchItemSettlement =
  | { intent_id: string; ok: true }
  | { intent_id: string; ok: false; error: unknown };

/**
 * FR-012: one typed result per item, classified by the REAL batch classifier.
 * Items are independent; result order and count equal the input.
 */
export function typedBatchResults(
  items: readonly BatchItemSettlement[],
): Array<SyncBatchItemOutcome & { intent_id: string }> {
  return items.map((item) =>
    item.ok
      ? { intent_id: item.intent_id, status: 'COMMITTED' as const }
      : { intent_id: item.intent_id, ...classifySyncBatchError(item.error) },
  );
}

/**
 * FR-013: a changed captured authority is a typed CHANGED_AUTHORITY outcome
 * BEFORE any effect; without a change the send may proceed to its own checks
 * (this verdict grants nothing).
 */
export function changedAuthorityGate(
  reason: ChangedAuthorityReason | null,
):
  | {
      status: SyncBatchItemStatus;
      effectAllowed: false;
      reason: ChangedAuthorityReason;
    }
  | { status: null; effectAllowed: true } {
  if (reason === null) return { status: null, effectAllowed: true };
  return {
    status: statusForCode(ErrorCode.SYNC_AUTHORITY_CHANGED),
    effectAllowed: false,
    reason,
  };
}

export type IntentState = SyncBatchItemStatus | 'QUEUED';

export type NextAction =
  | 'none'
  | 'send'
  | 'retry_later'
  | 'check_status'
  | 'review_conflict'
  | 'reauthenticate'
  | 'review_rejection'
  | 'update_app'
  | 'review_authority';

const NEXT_ACTION: Record<IntentState, NextAction> = {
  QUEUED: 'send',
  COMMITTED: 'none',
  PENDING: 'retry_later',
  INDETERMINATE: 'check_status',
  CONFLICTED: 'review_conflict',
  UNAUTHORIZED: 'reauthenticate',
  REJECTED: 'review_rejection',
  UNSUPPORTED_VERSION: 'update_app',
  CHANGED_AUTHORITY: 'review_authority',
};

export interface IntentView {
  state: IntentState;
  /** The intent and its authored work are still held on the device. */
  retained: boolean;
  /** Shown as needing attention (not silently waiting). */
  attention: boolean;
  nextAction: NextAction;
  /** The UI may say the server committed it. */
  serverCommitClaimed: boolean;
  /** UI availability label: UNAVAILABLE when the backend is unreachable. */
  availability: 'AVAILABLE' | 'UNAVAILABLE';
}

export type SendEvent =
  | { kind: 'response'; status: SyncBatchItemStatus }
  | {
      kind: 'transport';
      failure:
        | 'backend_unreachable'
        | 'timeout'
        | 'connection_lost'
        | 'malformed_proxy'
        | 'process_death_after_send';
    }
  | { kind: 'retry_exhausted' }
  | { kind: 'restart' }
  | { kind: 'authenticated_status'; status: SyncBatchItemStatus };

export function intentView(
  state: IntentState,
  overrides: Partial<Pick<IntentView, 'attention' | 'availability'>> = {},
): IntentView {
  const committed = state === 'COMMITTED';
  return {
    state,
    retained: !committed,
    attention:
      overrides.attention ??
      !['QUEUED', 'PENDING', 'COMMITTED'].includes(state),
    nextAction: NEXT_ACTION[state],
    serverCommitClaimed: committed,
    availability: overrides.availability ?? 'AVAILABLE',
  };
}

/**
 * FR-011 / FR-012 / FR-013 / FR-024 send state machine:
 *  - only an authenticated status read resolves INDETERMINATE;
 *  - a possible effect (timeout, lost connection, malformed proxy, death after
 *    send) is INDETERMINATE, never success and never a fresh send;
 *  - an unreachable backend keeps the intent PENDING and says UNAVAILABLE;
 *  - 409/401/timeout/exhausted retries never delete it: visible attention.
 */
export function nextIntentState(
  current: IntentView,
  event: SendEvent,
): IntentView {
  if (current.state === 'COMMITTED') return current;
  switch (event.kind) {
    case 'authenticated_status':
      return intentView(event.status);
    case 'restart':
      return { ...current };
    case 'retry_exhausted':
      return intentView(current.state, { attention: true });
    case 'transport':
      if (current.state === 'INDETERMINATE') return { ...current };
      if (event.failure === 'backend_unreachable') {
        return intentView('PENDING', { availability: 'UNAVAILABLE' });
      }
      return intentView('INDETERMINATE');
    case 'response':
      if (current.state === 'INDETERMINATE') return { ...current };
      return intentView(event.status);
  }
}

/**
 * FR-015: background execution is never a correctness dependency. Foreground
 * resume and app start always reconcile; a background task only when allowed.
 */
export function shouldReconcile(
  trigger:
    | 'foreground_resume'
    | 'app_start'
    | 'background_task'
    | 'connectivity_change',
  backgroundWorkAllowed: boolean,
): boolean {
  if (trigger === 'foreground_resume' || trigger === 'app_start') return true;
  if (trigger === 'background_task') return backgroundWorkAllowed;
  return true;
}

/** FR-009: what a local save may claim. Delivery and read are never claimed. */
export function localSaveClaims(view: IntentView) {
  return {
    savedOnDevice: view.retained || view.serverCommitClaimed,
    serverCommitted: view.serverCommitClaimed,
    providerDelivered: false,
    authenticatedRead: false,
  };
}

// --------------------------------------------------------------- pull

/** Every field of the signed pull-cursor binding (FR-016). */
export const PULL_BINDING_FIELDS = [
  'principal',
  'tenant',
  'school',
  'dataset',
  'schemaVersion',
] as const satisfies ReadonlyArray<keyof SyncPullBinding>;

export type CursorVerdict =
  | { outcome: 'RESUME' }
  | {
      outcome: 'DENIED';
      code: ErrorCode;
      denial: 'PARTITION' | 'RESYNC_REQUIRED';
      mismatched: Array<(typeof PULL_BINDING_FIELDS)[number]>;
      resync: 'FULL';
    };

/**
 * FR-016 / FR-017 / FR-019: a cursor resumes only for its exact binding and
 * inside the retention bound. Another school is a PARTITION denial; any other
 * mismatch, a raw timestamp or a retention gap demands a bounded full resync.
 */
export function evaluateCursorBinding(input: {
  minted: SyncPullBinding;
  expected: SyncPullBinding;
  issuedAtMs: number;
  serverNowMs: number;
  rawSince?: string;
}): CursorVerdict {
  if (input.rawSince !== undefined) {
    return {
      outcome: 'DENIED',
      code: ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED,
      denial: 'RESYNC_REQUIRED',
      mismatched: [],
      resync: 'FULL',
    };
  }
  const mismatched = PULL_BINDING_FIELDS.filter(
    (f) => input.minted[f] !== input.expected[f],
  );
  if (mismatched.includes('school')) {
    return {
      outcome: 'DENIED',
      code: ErrorCode.SYNC_CURSOR_PARTITION,
      denial: 'PARTITION',
      mismatched,
      resync: 'FULL',
    };
  }
  if (
    mismatched.length > 0 ||
    input.serverNowMs - input.issuedAtMs > SYNC_PULL_CURSOR_MAX_AGE_MS
  ) {
    return {
      outcome: 'DENIED',
      code: ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED,
      denial: 'RESYNC_REQUIRED',
      mismatched,
      resync: 'FULL',
    };
  }
  return { outcome: 'RESUME' };
}

export interface PullPageApplication {
  durableCursor: string | null;
  pageCursor: string | null;
  activeBinding: SyncPullBinding;
  pageBinding: SyncPullBinding;
  itemCount: number;
  appliedCount: number;
  localCommitted: boolean;
  partial: boolean;
  retentionGap: boolean;
}

export type CheckpointVerdict =
  | { action: 'ADVANCE'; cursor: string }
  | { action: 'KEEP'; cursor: string | null }
  | { action: 'FENCE_AND_BOOTSTRAP'; cursor: null; fenced: SyncPullBinding }
  | { action: 'FULL_RESYNC'; cursor: null };

/**
 * FR-016 / FR-017: the durable checkpoint advances only after the whole page
 * is applied AND locally committed. A crash mid-page, a partial page or a
 * missing cursor keeps the old cursor; a principal/tenant/school switch fences
 * the old partition and bootstraps the new one; a gap demands a full resync.
 */
export function nextDurableCursor(p: PullPageApplication): CheckpointVerdict {
  const switched = PULL_BINDING_FIELDS.some(
    (f) => p.activeBinding[f] !== p.pageBinding[f],
  );
  if (switched) {
    return {
      action: 'FENCE_AND_BOOTSTRAP',
      cursor: null,
      fenced: p.pageBinding,
    };
  }
  if (p.retentionGap) return { action: 'FULL_RESYNC', cursor: null };
  if (
    !p.localCommitted ||
    p.partial ||
    p.pageCursor === null ||
    p.appliedCount < p.itemCount
  ) {
    return { action: 'KEEP', cursor: p.durableCursor };
  }
  return { action: 'ADVANCE', cursor: p.pageCursor };
}

export interface PulledRow {
  id: string;
  tenant: string;
  school: string;
  tombstone: boolean;
}

/**
 * FR-016 / FR-017: rows and tombstones outside the active tenant and school
 * leaf are never applied (no unauthorized tombstone, no partition crossing).
 * Equal-timestamp duplicates are idempotent: the last copy of an id wins once.
 */
export function admitPulledRows(
  rows: readonly PulledRow[],
  binding: SyncPullBinding,
): { applied: PulledRow[]; rejected: PulledRow[] } {
  const applied = new Map<string, PulledRow>();
  const rejected: PulledRow[] = [];
  for (const row of rows) {
    if (
      row.tenant !== binding.tenant ||
      `school:${row.school}` !== binding.school
    ) {
      rejected.push(row);
      continue;
    }
    applied.set(row.id, row);
  }
  return { applied: [...applied.values()], rejected };
}

// ----------------------------------------------------------- conflicts

export const GENERIC_CONFLICT_RULES = [
  'last_write_wins',
  'server_wins',
  'client_wins',
  'timestamp',
] as const;

/** FR-020: a generic timestamp/server-wins/client-wins rule is never admitted. */
export function evaluateConflictRule(rule: string): {
  admitted: false;
  reason: 'GENERIC_RULE_REFUSED' | 'UNDECLARED_RULE';
} {
  return {
    admitted: false,
    reason: (GENERIC_CONFLICT_RULES as readonly string[]).includes(rule)
      ? 'GENERIC_RULE_REFUSED'
      : 'UNDECLARED_RULE',
  };
}

export type ConflictVerdict =
  | {
      resolution: 'explicit_resolution_required';
      status: SyncBatchItemStatus;
      contract: SyncOperationConflictContract;
      authoredVersion: unknown;
      serverVersion: unknown;
      publishes: false;
      erasesEvidence: false;
    }
  | {
      resolution: 'commutative_merge';
      contract: SyncOperationConflictContract;
      authoredVersion: unknown;
      serverVersion: unknown;
      publishes: false;
      erasesEvidence: false;
    };

/**
 * FR-020 / FR-021: a conflict follows the operation's declared contract and
 * always retains both versions; no queued draft publishes (a grade included).
 */
export function evaluateOperationConflict(
  operationId: SyncOperationId,
  authoredVersion: unknown,
  serverVersion: unknown,
): ConflictVerdict {
  const contract = conflictContractFor(operationId);
  if (contract.kind === 'commutative_merge') {
    return {
      resolution: 'commutative_merge',
      contract,
      authoredVersion,
      serverVersion,
      publishes: false,
      erasesEvidence: false,
    };
  }
  return {
    resolution: 'explicit_resolution_required',
    status: statusForCode(ErrorCode.SYNC_CONFLICT),
    contract,
    authoredVersion,
    serverVersion,
    publishes: false,
    erasesEvidence: false,
  };
}

/**
 * FR-015 (US-57.5): two devices editing a noncommutative aggregate keep BOTH
 * intents; only a contract that proves commutativity may merge.
 */
export function evaluateTwoDeviceEdits<T>(
  operationId: SyncOperationId,
  first: T,
  second: T,
): { kept: T[]; conflict: boolean; merged: boolean } {
  const contract = conflictContractFor(operationId);
  return contract.kind === 'commutative_merge'
    ? { kept: [first, second], conflict: false, merged: true }
    : { kept: [first, second], conflict: true, merged: false };
}

export type ResolutionVerdict =
  | {
      outcome: 'RESOLVED';
      nextVersion: number;
      retained: { authored: unknown; server: unknown };
    }
  | {
      outcome: 'REFUSED';
      reason: 'STALE_RESOLVER_AUTHORITY' | 'STALE_RESOLUTION_VERSION';
      expectedVersion: number;
    };

/**
 * FR-021: one versioned result. The submitted version must be exactly the
 * next one (appended + 1, as the real resolution service checks), so of two
 * concurrent resolvers only one wins; a stale resolver authority is refused;
 * a correction appends a new version and both versions stay retained.
 */
export function evaluateResolution(input: {
  appended: number;
  submittedVersion: number;
  resolverAuthorityCurrent: boolean;
  authored: unknown;
  server: unknown;
}): ResolutionVerdict {
  const expectedVersion = input.appended + 1;
  if (!input.resolverAuthorityCurrent) {
    return {
      outcome: 'REFUSED',
      reason: 'STALE_RESOLVER_AUTHORITY',
      expectedVersion,
    };
  }
  if (input.submittedVersion !== expectedVersion) {
    return {
      outcome: 'REFUSED',
      reason: 'STALE_RESOLUTION_VERSION',
      expectedVersion,
    };
  }
  return {
    outcome: 'RESOLVED',
    nextVersion: expectedVersion + 1,
    retained: { authored: input.authored, server: input.server },
  };
}

/**
 * FR-021: a roster intent replayed after relationship revocation, a schema
 * migration or reordered dependencies is rejected or conflicted explicitly by
 * the real typed statuses, and the allowed unsynced intent is preserved.
 */
export function evaluateRosterReplay(input: {
  changedAuthority: ChangedAuthorityReason | null;
  capturedSchemaVersion: number;
  currentSchemaVersion: number;
  dependenciesCommitted: boolean;
}): {
  status: SyncBatchItemStatus | null;
  preserved: boolean;
  effectAllowed: boolean;
} {
  if (input.changedAuthority !== null) {
    return {
      status: statusForCode(ErrorCode.SYNC_AUTHORITY_CHANGED),
      preserved: true,
      effectAllowed: false,
    };
  }
  if (input.capturedSchemaVersion !== input.currentSchemaVersion) {
    return {
      status: statusForCode(ErrorCode.SYNC_ENVELOPE_REFUSED),
      preserved: true,
      effectAllowed: false,
    };
  }
  if (!input.dependenciesCommitted) {
    return {
      status: statusForCode(ErrorCode.SYNC_DEPENDENCY_MISSING),
      preserved: true,
      effectAllowed: false,
    };
  }
  return { status: null, preserved: true, effectAllowed: true };
}

/**
 * FR-022: an offline approval proposal is a draft only. No approval operation
 * exists in the closed catalogue, so nothing auto-commits on reconnect and no
 * generic approval queue bypasses operation-specific authority and review.
 */
export function evaluateOfflineApproval(input: {
  operationId: string;
  policyVersionAtDraft: number;
  currentPolicyVersion: number | null;
}): {
  outcome: 'DRAFT_ONLY';
  autoCommit: false;
  reason:
    | 'NO_ADMITTED_APPROVAL_OPERATION'
    | 'POLICY_CHANGED'
    | 'FRESH_REVIEW_REQUIRED';
} {
  if (!isCatalogueOperation(input.operationId)) {
    return {
      outcome: 'DRAFT_ONLY',
      autoCommit: false,
      reason: 'NO_ADMITTED_APPROVAL_OPERATION',
    };
  }
  if (input.currentPolicyVersion !== input.policyVersionAtDraft) {
    return {
      outcome: 'DRAFT_ONLY',
      autoCommit: false,
      reason: 'POLICY_CHANGED',
    };
  }
  return {
    outcome: 'DRAFT_ONLY',
    autoCommit: false,
    reason: 'FRESH_REVIEW_REQUIRED',
  };
}

// ------------------------------------------------- repair and status UX

export type RepairTrigger =
  | 'corruption'
  | 'migration_failure'
  | 'key_lost'
  | 'device_lost'
  | 'unsynced_intent'
  | 'logout'
  | 'custody_change';

export type RepairAction = 'LOCK' | 'QUARANTINE' | 'REPAIR' | 'EXPORT';

/**
 * FR-023 / FR-024: every repair discloses the declared RPO, warns about
 * unsynced intents, never claims recovery of lost bytes and never purges or
 * sends another principal's partition silently (foreign data only locks).
 */
export function repairDisclosure(input: {
  trigger: RepairTrigger;
  unsyncedIntentCount: number;
  storeOwner: SyncLeasePartition;
  activePartition: SyncLeasePartition | null;
  exportPermitted: boolean;
}) {
  const own = evaluatePartitionAccess(
    input.storeOwner,
    input.activePartition,
  ).reveal;
  const actions: RepairAction[] = own
    ? input.trigger === 'device_lost'
      ? ['LOCK']
      : ['LOCK', 'QUARANTINE', 'REPAIR']
    : ['LOCK'];
  if (
    own &&
    input.exportPermitted &&
    input.trigger !== 'device_lost' &&
    input.trigger !== 'key_lost'
  ) {
    actions.push('EXPORT');
  }
  return {
    rpo: API_SYNC_DEVICE_LOSS_RPO,
    unsyncedAtRisk: Math.max(0, input.unsyncedIntentCount),
    warning:
      input.unsyncedIntentCount > 0 ? ('UNSYNCED_DATA_LOSS' as const) : null,
    recoversLostBytes: false as const,
    foreignPartition: own ? null : ('LOCKED_UNTOUCHED' as const),
    silentPurge: false as const,
    silentSend: false as const,
    assertsCurrentRole: false as const,
    assertsCurrentBalance: false as const,
    actions,
  };
}

export interface SyncStatusInput {
  networkInterfaceUp: boolean;
  backendReachable: boolean;
  queued: number;
  pending: number;
  indeterminate: number;
  conflicted: number;
  attention: number;
}

/**
 * FR-025: the status derives from authoritative reachability and queue state.
 * Wi-Fi without a reachable backend is never SYNCHRONIZED; one open conflict
 * keeps "all changes synced" false.
 */
export function deriveSyncStatus(s: SyncStatusInput): {
  label: 'OFFLINE' | 'UNAVAILABLE' | 'ATTENTION' | 'PENDING' | 'SYNCHRONIZED';
  allChangesSynced: boolean;
} {
  const open =
    s.queued + s.pending + s.indeterminate + s.conflicted + s.attention;
  const allChangesSynced = s.backendReachable && open === 0;
  if (!s.networkInterfaceUp)
    return { label: 'OFFLINE', allChangesSynced: false };
  if (!s.backendReachable)
    return { label: 'UNAVAILABLE', allChangesSynced: false };
  if (s.conflicted + s.indeterminate + s.attention > 0) {
    return { label: 'ATTENTION', allChangesSynced: false };
  }
  if (open > 0) return { label: 'PENDING', allChangesSynced: false };
  return { label: 'SYNCHRONIZED', allChangesSynced };
}

/** FR-025: a destructive reset warns (accessible text) when unsynced work exists. */
export function destructiveResetWarning(unsynced: number): {
  required: boolean;
  role: 'alertdialog';
  message: string | null;
} {
  return unsynced > 0
    ? {
        required: true,
        role: 'alertdialog',
        message: `${unsynced} change(s) on this device have not reached the server and will be lost by this reset.`,
      }
    : { required: false, role: 'alertdialog', message: null };
}

// ------------------------------------------- storage and service worker

export type OfflineStoreEngine =
  | 'drift_sqlite'
  | 'indexeddb'
  | 'cache_storage'
  | 'shared_preferences'
  | 'local_storage';

/**
 * FR-010: structured, partitioned stores only (native Drift/SQLite; PWA
 * IndexedDB only where the profile admits a PWA journey, which it does not);
 * the cache store may hold the public shell only.
 */
export function evaluateOfflineStore(store: {
  engine: OfflineStoreEngine;
  surface: OfflineSurface;
  holds: 'intents' | 'projections' | 'public_shell';
}): { admitted: boolean; survivesRestart: boolean } {
  const structured =
    store.engine === 'drift_sqlite' || store.engine === 'indexeddb';
  if (store.holds === 'public_shell') {
    return {
      admitted: store.engine === 'cache_storage',
      survivesRestart: true,
    };
  }
  const surfaceAdmitted = OFFLINE_ADMITTED_SURFACES.includes(store.surface);
  const engineMatches =
    (store.surface === 'native' && store.engine === 'drift_sqlite') ||
    (store.surface === 'pwa' && store.engine === 'indexeddb');
  return {
    admitted: structured && surfaceAdmitted && engineMatches,
    survivesRestart: structured,
  };
}

export interface CachePolicyEntry {
  url: string;
  method: string;
  authenticated: boolean;
  kind: 'public_shell' | 'response' | 'mutation_queue';
}

const SIGNED_QUERY =
  /^(x-amz-signature|x-amz-credential|x-goog-signature|signature|sig|token|se|sp|sv|expires)$/i;

function isSignedUrl(url: string): boolean {
  const q = url.indexOf('?');
  if (q < 0) return false;
  return url
    .slice(q + 1)
    .split('&')
    .some((pair) =>
      SIGNED_QUERY.test(decodeURIComponent(pair.split('=')[0] ?? '')),
    );
}

/**
 * FR-004 / FR-010 PWA policy check: fails when a signed private URL is cached,
 * a mutation is queued in the service worker, or an authenticated response is
 * cached. Only the public shell passes.
 */
export function evaluateServiceWorkerPolicy(
  entries: readonly CachePolicyEntry[],
): {
  pass: boolean;
  violations: Array<{
    url: string;
    rule: 'SIGNED_PRIVATE_URL' | 'GENERIC_MUTATION' | 'AUTHENTICATED_RESPONSE';
  }>;
} {
  const violations: Array<{
    url: string;
    rule: 'SIGNED_PRIVATE_URL' | 'GENERIC_MUTATION' | 'AUTHENTICATED_RESPONSE';
  }> = [];
  for (const e of entries) {
    if (isSignedUrl(e.url))
      violations.push({ url: e.url, rule: 'SIGNED_PRIVATE_URL' });
    if (e.kind === 'mutation_queue' || e.method.toUpperCase() !== 'GET') {
      violations.push({ url: e.url, rule: 'GENERIC_MUTATION' });
    }
    if (e.authenticated)
      violations.push({ url: e.url, rule: 'AUTHENTICATED_RESPONSE' });
  }
  return { pass: violations.length === 0, violations };
}

/** FR-004: logout or any tenant/school/profile switch locks or purges projections. */
export function onSessionBoundary(
  event:
    | 'logout'
    | 'tenant_switch'
    | 'school_switch'
    | 'profile_switch'
    | 'principal_switch',
): { projections: 'LOCK_OR_PURGE'; event: typeof event } {
  return { projections: 'LOCK_OR_PURGE', event };
}

// -------------------------------------------------- unproven transports

export const UNPROVEN_TRANSPORTS = [
  'peer_to_peer_sync',
  'predictive_private_caching',
  'guaranteed_background_delivery',
  'lost_byte_recovery',
] as const;
export type UnprovenTransport = (typeof UNPROVEN_TRANSPORTS)[number];

const TRANSPORT_CLAIMS: Record<UnprovenTransport, RegExp> = {
  peer_to_peer_sync:
    /\b(peer[- ]to[- ]peer|p2p|mesh sync|bluetooth sync|nearby sync)\b/i,
  predictive_private_caching:
    /\bpredictive(ly)?\s+(private\s+)?(cach|prefetch)/i,
  guaranteed_background_delivery:
    /\bguarantee[sd]?\b[^.]{0,40}\bbackground\b|\bbackground\b[^.]{0,40}\bguarantee[sd]?\b/i,
  lost_byte_recovery:
    /\b(recover|restore)[a-z]*\b[^.]{0,40}\b(lost|deleted|wiped)\b[^.]{0,30}\b(data|bytes|device|changes)\b/i,
};

/** FR-026: every unproven transport claimed in product text (to be refused). */
export function findUnprovenTransportClaims(text: string): UnprovenTransport[] {
  return UNPROVEN_TRANSPORTS.filter((t) => TRANSPORT_CLAIMS[t].test(text));
}

/** FR-026: an unproven transport is never exposed, whatever is requested. */
export function requestTransport(_transport: string): {
  exposed: false;
  promised: false;
} {
  return { exposed: false, promised: false };
}

// ------------------------------------------------- FR-027 evidence matrix

/** FR-027: dimensions the evidence matrix must exercise SEPARATELY. */
export const OFFLINE_EVIDENCE_DIMENSIONS = [
  'cursor_tombstones',
  'full_resync',
  'dependency_order',
  'long_disconnect',
  'capacity_pressure',
  'schema_migration',
  'corruption',
  'clock_skew',
  'tenant_switch',
  'logout',
  'role_relationship_profile_revocation',
  'indeterminate_provider_effect',
] as const;
export type OfflineEvidenceDimension =
  (typeof OFFLINE_EVIDENCE_DIMENSIONS)[number];

/** FR-027 required boundary mutants (plus the client-clock lease mutant). */
export const OFFLINE_REQUIRED_MUTANTS = [
  'timestamp_cursor',
  'missing_partition',
  'discard_on_conflict',
  'duplicate_operation_identity',
  'client_clock_lease',
] as const;
export type OfflineRequiredMutant = (typeof OFFLINE_REQUIRED_MUTANTS)[number];

export const OFFLINE_CONTROLLED_CASES = ['two_device', 'process_kill'] as const;
export type OfflineControlledCase = (typeof OFFLINE_CONTROLLED_CASES)[number];

export interface EvidenceMatrixInput {
  dimensions: Partial<Record<string, 'PASS' | 'FAIL'>>;
  mutants: Partial<Record<string, 'KILLED' | 'SURVIVED'>>;
  controlled: Partial<Record<string, 'PASS' | 'FAIL'>>;
}

/**
 * FR-027: the matrix is complete only when every named dimension and
 * controlled case PASSES and every required mutant is KILLED. A missing
 * result can never be replaced by a generic two-device or process-kill PASS,
 * and unknown keys count for nothing.
 */
export function evaluateEvidenceMatrix(input: EvidenceMatrixInput): {
  complete: boolean;
  missing: string[];
  failed: string[];
  survived: string[];
} {
  const missing: string[] = [];
  const failed: string[] = [];
  const survived: string[] = [];
  for (const d of OFFLINE_EVIDENCE_DIMENSIONS) {
    const r = input.dimensions[d];
    if (r === undefined) missing.push(d);
    else if (r !== 'PASS') failed.push(d);
  }
  for (const c of OFFLINE_CONTROLLED_CASES) {
    const r = input.controlled[c];
    if (r === undefined) missing.push(c);
    else if (r !== 'PASS') failed.push(c);
  }
  for (const m of OFFLINE_REQUIRED_MUTANTS) {
    const r = input.mutants[m];
    if (r === undefined) missing.push(m);
    else if (r !== 'KILLED') survived.push(m);
  }
  return {
    complete: missing.length + failed.length + survived.length === 0,
    missing,
    failed,
    survived,
  };
}
