/**
 * BP-UX-STATUS-CORRECTION-001 (feature 41 FR-007, FR-008).
 *
 * FR-007: a promised durable intent is restored after process death with text
 * and semantic status, age and a recovery action. Status never depends on
 * colour, icon or a transient snackbar alone, and restoring many intents emits
 * one summary announcement rather than a flood. A revoked principal's intents
 * are quarantined, not retried.
 *
 * FR-008: a committed high-integrity record (attendance, grade, payment,
 * correction) offers an authorized, reasoned, append-only versioned
 * correction available beyond any timed undo. A timed undo may exist only
 * before commit and never rewrites a committed record. Each owning domain
 * feature creates its `<aggregate>_versions` table from this contract.
 */

export type IntentStatus =
  | 'pending'
  | 'syncing'
  | 'failed'
  | 'conflicted'
  | 'indeterminate'
  | 'committed'
  | 'quarantined';

/** StatusRecord: durable client intent status (no PII, no HTTP body). */
export interface StatusRecord {
  intentId: string;
  catalogueOperationId: string;
  status: IntentStatus;
  /** Epoch ms the intent was created on the device. */
  createdAtMs: number;
}

export type RecoveryAction =
  | 'wait_for_sync'
  | 'retry_same_intent'
  | 'resolve_conflict'
  | 'reconcile_outcome'
  | 'none'
  | 'contact_school_quarantined';

export interface RestoredStatus {
  intentId: string;
  catalogueOperationId: string;
  /** Semantic status (programmatic state for assistive technology). */
  semanticStatus: IntentStatus;
  /** Human text: never colour/icon alone. */
  textStatus: string;
  ageSeconds: number;
  recoveryAction: RecoveryAction;
  /** Only server-committed is ever "Saved". */
  presentsAsSaved: boolean;
}

const STATUS_TEXT: Readonly<Record<IntentStatus, string>> = {
  pending: 'Waiting to sync, on this device only',
  syncing: 'Sending, not yet saved',
  failed: 'Not sent, still on this device',
  conflicted: 'Changed elsewhere, needs your review',
  indeterminate: 'Outcome unknown, check before repeating',
  committed: 'Saved',
  quarantined: 'Held on this device, access changed',
};

const STATUS_RECOVERY: Readonly<Record<IntentStatus, RecoveryAction>> = {
  pending: 'wait_for_sync',
  syncing: 'wait_for_sync',
  failed: 'retry_same_intent',
  conflicted: 'resolve_conflict',
  indeterminate: 'reconcile_outcome',
  committed: 'none',
  quarantined: 'contact_school_quarantined',
};

/** Restore one record after process death. */
export function restoreStatus(
  record: StatusRecord,
  nowMs: number,
  principalRevoked = false,
): RestoredStatus {
  const status: IntentStatus =
    principalRevoked && record.status !== 'committed'
      ? 'quarantined'
      : record.status === 'syncing'
        ? 'pending' // a send in flight at death is not known to be sent
        : record.status;
  return {
    intentId: record.intentId,
    catalogueOperationId: record.catalogueOperationId,
    semanticStatus: status,
    textStatus: STATUS_TEXT[status],
    ageSeconds: Math.max(0, Math.floor((nowMs - record.createdAtMs) / 1000)),
    recoveryAction: STATUS_RECOVERY[status],
    presentsAsSaved: status === 'committed',
  };
}

export interface RestorePlan {
  restored: RestoredStatus[];
  /** At most one polite live-region announcement for the whole restore. */
  announcements: string[];
  /** Signal `hidden_pending_state`: pending intents not listed. Always 0. */
  hiddenPendingCount: number;
}

export function planRestore(
  records: readonly StatusRecord[],
  nowMs: number,
  principalRevoked = false,
): RestorePlan {
  const restored = records.map((r) =>
    restoreStatus(r, nowMs, principalRevoked),
  );
  const unsaved = restored.filter((r) => !r.presentsAsSaved).length;
  return {
    restored,
    announcements:
      unsaved === 0
        ? []
        : [`${unsaved} item${unsaved === 1 ? '' : 's'} not yet saved`],
    hiddenPendingCount: records.length - restored.length,
  };
}

// ------------------------------------------------------------- corrections

export const HIGH_INTEGRITY_AGGREGATES = [
  'attendance',
  'grade',
  'payment',
  'correction',
] as const;
export type HighIntegrityAggregate =
  (typeof HIGH_INTEGRITY_AGGREGATES)[number];

/** CorrectionVersion: append-only version linking the prior one. */
export interface CorrectionVersion {
  versionId: string;
  aggregate: HighIntegrityAggregate;
  recordId: string;
  version: number;
  priorVersionId: string | null;
  reason: string | null;
  actorId: string;
  authority: string | null;
  snapshot: Readonly<Record<string, unknown>>;
}

export interface CorrectionRequest {
  newVersionId: string;
  actorId: string;
  reason?: string;
  /** Capability or grant reference proving authority (never a role label). */
  authority?: string;
  actorAuthorized: boolean;
  snapshot: Readonly<Record<string, unknown>>;
}

export type CorrectionRefusal =
  | 'not_committed'
  | 'actor_not_authorized'
  | 'reason_required'
  | 'authority_required';

export type CorrectionVerdict =
  | { ok: true; history: CorrectionVersion[]; appended: CorrectionVersion }
  | { ok: false; refusal: CorrectionRefusal };

/**
 * Append a correction. The committed history is never rewritten: the result
 * is the prior history plus one new version. Available at any time after
 * commit; there is no expiry.
 */
export function appendCorrection(
  history: readonly CorrectionVersion[],
  request: CorrectionRequest,
): CorrectionVerdict {
  const latest = history.at(-1);
  if (!latest) return { ok: false, refusal: 'not_committed' };
  if (!request.actorAuthorized) {
    return { ok: false, refusal: 'actor_not_authorized' };
  }
  if (!request.reason || request.reason.trim().length === 0) {
    return { ok: false, refusal: 'reason_required' };
  }
  if (!request.authority || request.authority.trim().length === 0) {
    return { ok: false, refusal: 'authority_required' };
  }
  const appended: CorrectionVersion = {
    versionId: request.newVersionId,
    aggregate: latest.aggregate,
    recordId: latest.recordId,
    version: latest.version + 1,
    priorVersionId: latest.versionId,
    reason: request.reason.trim(),
    actorId: request.actorId,
    authority: request.authority,
    snapshot: request.snapshot,
  };
  return { ok: true, history: [...history, appended], appended };
}

/** A timed undo applies only before commit; after commit it is refused. */
export function undoAllowed(
  state: 'local_draft' | 'pending_intent' | 'committed',
): boolean {
  return state !== 'committed';
}
