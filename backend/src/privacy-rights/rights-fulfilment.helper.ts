/**
 * Feature 83 D2 - rights fulfilment: access export, correction, restriction
 * and erasure plans (pure).
 *
 * FR-013 / FR-015 / FR-016 / FR-017, US-83.8 / US-83.9 / US-83.10 / US-83.11.
 */
import { createHash } from 'crypto';
import {
  RightsStore,
  RIGHTS_STORES,
  WorkItemState,
} from './rights-case-policy.helper';

// ----------------------------------------------------------- access export

export interface SourceRecord {
  readonly source: string;
  readonly recordId: string;
  /** Subject reference of each field's data owner; others are third parties. */
  readonly fieldOwners: Readonly<Record<string, string>>;
  readonly fields: Readonly<Record<string, unknown>>;
  readonly lawfullyWithheldFields?: readonly string[];
}

export interface CopyState {
  readonly copy: string;
  readonly store: RightsStore;
  readonly state: 'COMPLETE' | 'PARTIAL' | 'UNAVAILABLE' | 'LEGAL_HOLD';
}

export interface AccessExport {
  readonly records: Array<{
    readonly source: string;
    readonly recordId: string;
    readonly fields: Record<string, unknown>;
  }>;
  readonly redactedThirdPartyFields: number;
  readonly withheld: Array<{ readonly source: string; readonly field: string }>;
  readonly copies: readonly CopyState[];
  /** Stable digest: same inputs give the same export digest. */
  readonly digest: string;
}

/** Canonical JSON (sorted keys): the stable-export serialisation (FR-015). */
export function stableJson(value: unknown): string {
  return stable(value);
}

function stable(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${stable(obj[k])}`)
    .join(',')}}`;
}

/**
 * FR-015: only the subject's own fields leave; third-party fields are redacted,
 * lawfully withheld fields are listed for the denial-with-appeal notice, and
 * provider/backup copy state is reported rather than hidden.
 */
export function buildAccessExport(
  subjectRef: string,
  records: readonly SourceRecord[],
  copies: readonly CopyState[],
): AccessExport {
  let redacted = 0;
  const withheld: Array<{ source: string; field: string }> = [];
  const out = [...records]
    .sort(
      (a, b) =>
        a.source.localeCompare(b.source) ||
        a.recordId.localeCompare(b.recordId),
    )
    .map((r) => {
      const fields: Record<string, unknown> = {};
      for (const name of Object.keys(r.fields).sort()) {
        if (r.lawfullyWithheldFields?.includes(name)) {
          withheld.push({ source: r.source, field: name });
          continue;
        }
        if (r.fieldOwners[name] !== subjectRef) {
          redacted++;
          continue;
        }
        fields[name] = r.fields[name];
      }
      return { source: r.source, recordId: r.recordId, fields };
    });
  const digest = createHash('sha256').update(stable(out)).digest('hex');
  return {
    records: out,
    redactedThirdPartyFields: redacted,
    withheld,
    copies,
    digest,
  };
}

export interface ExportCapability {
  readonly tokenDigest: string;
  readonly caseId: string;
  readonly requesterRef: string;
  readonly expiresAt: Date;
  readonly consumedAt: Date | null;
}

export type CapabilityVerdict =
  | { readonly ok: true }
  | { readonly ok: false; readonly code: 'RIGHTS.EXPORT.CAPABILITY_INVALID' };

/**
 * FR-015: single-use, short-lived, bound to requester and case. Every failure
 * answers the same code so a probe learns nothing.
 */
export function exportCapabilityUsable(
  cap: ExportCapability | null,
  presentedTokenDigest: string,
  requesterRef: string,
  caseId: string,
  now: Date,
): CapabilityVerdict {
  const ok =
    cap !== null &&
    cap.tokenDigest === presentedTokenDigest &&
    cap.requesterRef === requesterRef &&
    cap.caseId === caseId &&
    cap.consumedAt === null &&
    now.getTime() < cap.expiresAt.getTime();
  return ok
    ? { ok: true }
    : { ok: false, code: 'RIGHTS.EXPORT.CAPABILITY_INVALID' };
}

// -------------------------------------------------------------- correction

export const IMMUTABLE_DOMAINS = [
  'MONEY',
  'ACADEMIC',
  'AUDIT',
  'PROVIDER',
] as const;
export type CorrectionOperation =
  | {
      readonly kind: 'APPEND_SUPERSEDING';
      readonly supersededFactRef: string;
      readonly newFactRef: string;
      readonly reason: string;
    }
  | { readonly kind: 'UPDATE_IN_PLACE'; readonly domain: string }
  | { readonly kind: 'DELETE'; readonly domain: string }
  | { readonly kind: 'DELETE_ALL' };

export type CorrectionVerdict =
  | { readonly append: true }
  | {
      readonly append: false;
      readonly code:
        'RIGHTS.CORRECTION.NOT_APPEND' | 'RIGHTS.CORRECTION.LINK_INVALID';
    };

/** FR-016: only a linked superseding append is a safe correction. */
export function correctionIsAppend(op: CorrectionOperation): CorrectionVerdict {
  if (op.kind !== 'APPEND_SUPERSEDING') {
    return { append: false, code: 'RIGHTS.CORRECTION.NOT_APPEND' };
  }
  if (
    !op.supersededFactRef ||
    !op.newFactRef ||
    op.supersededFactRef === op.newFactRef ||
    op.reason.trim().length === 0
  ) {
    return { append: false, code: 'RIGHTS.CORRECTION.LINK_INVALID' };
  }
  return { append: true };
}

// ------------------------------------------------------------- restriction

export const RESTRICTION_EXCEPTION_KINDS = [
  'SAFETY',
  'LEGAL_HOLD',
  'RECONCILIATION',
] as const;
export type RestrictionExceptionKind =
  (typeof RESTRICTION_EXCEPTION_KINDS)[number];

export interface RestrictionView {
  readonly id: string;
  readonly purpose: string;
  readonly dataClasses: readonly string[];
  readonly effectiveFrom: Date;
  readonly liftedAt: Date | null;
  readonly exceptions: ReadonlyArray<{
    readonly kind: RestrictionExceptionKind;
    readonly ref: string;
    readonly operation: string;
  }>;
}

export interface DependentProcessing {
  readonly operation: string;
  readonly purpose: string;
  readonly dataClasses: readonly string[];
  readonly at: Date;
}

export type RestrictionVerdict =
  | { readonly proceed: true; readonly exceptionRef?: string }
  | { readonly proceed: false; readonly restrictionId: string };

/**
 * FR-017: a job or provider call stops at the effective boundary of a matching
 * restriction; only an exception named for that exact operation proceeds.
 * A lift restores only its own purpose (other restrictions still apply).
 */
export function restrictionBoundary(
  restrictions: readonly RestrictionView[],
  job: DependentProcessing,
): RestrictionVerdict {
  for (const r of restrictions) {
    const active =
      r.effectiveFrom.getTime() <= job.at.getTime() &&
      (r.liftedAt === null || job.at.getTime() < r.liftedAt.getTime());
    const matches =
      r.purpose === job.purpose &&
      job.dataClasses.some((c) => r.dataClasses.includes(c));
    if (!active || !matches) continue;
    const exception = r.exceptions.find((e) => e.operation === job.operation);
    if (exception) return { proceed: true, exceptionRef: exception.ref };
    return { proceed: false, restrictionId: r.id };
  }
  return { proceed: true };
}

// ------------------------------------------------------------ erasure plan

export interface HoldFact {
  readonly store: RightsStore;
  readonly basisRef: string;
}

export interface PlannedWorkItem {
  readonly store: RightsStore;
  readonly state: WorkItemState;
  readonly lawfulExceptionRef: string | null;
}

/**
 * US-83.11 / FR-013: one work item per store in the whole inventory. A store
 * under legal hold or immutable-history retention is EXCEPTED with its basis;
 * preservation never re-opens access. TOMBSTONE always remains to do.
 */
export function buildErasurePlan(
  holds: readonly HoldFact[],
): PlannedWorkItem[] {
  return RIGHTS_STORES.map((store) => {
    const hold =
      store === 'TOMBSTONE' ? undefined : holds.find((h) => h.store === store);
    return hold
      ? { store, state: 'EXCEPTED' as const, lawfulExceptionRef: hold.basisRef }
      : { store, state: 'PENDING' as const, lawfulExceptionRef: null };
  });
}

export interface WorkItemAttempt {
  readonly attemptId: string;
  readonly outcome: 'DONE' | 'FAILED';
}

/**
 * Idempotent retry: replaying a recorded attempt changes nothing; a DONE or
 * EXCEPTED item is terminal.
 */
export function applyWorkItemAttempt(
  item: {
    readonly state: WorkItemState;
    readonly retries: number;
    readonly attemptIds: readonly string[];
  },
  attempt: WorkItemAttempt,
): {
  readonly state: WorkItemState;
  readonly retries: number;
  readonly attemptIds: string[];
  readonly changed: boolean;
} {
  if (
    item.attemptIds.includes(attempt.attemptId) ||
    item.state === 'DONE' ||
    item.state === 'EXCEPTED'
  ) {
    return { ...item, attemptIds: [...item.attemptIds], changed: false };
  }
  return {
    state: attempt.outcome,
    retries: item.state === 'FAILED' ? item.retries + 1 : item.retries,
    attemptIds: [...item.attemptIds, attempt.attemptId],
    changed: true,
  };
}
