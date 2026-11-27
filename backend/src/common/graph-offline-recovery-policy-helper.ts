/**
 * BPA-OFFLINE-RECOVERY D2 - profile-admission policy boundary (non-activating).
 *
 * Pure verdict functions that bound every offline-recovery operation (offline
 * pack list/create/download, preload, sync offline pack, conflict read and
 * queued-intent replay) by the exact admission tuple
 * (country, institution type, profile id, catalogue operation, evidence cohort)
 * whose evidence cohort is recorded. A missing tuple is denial, never a
 * default (FR-002); one country's passing cohort never widens another
 * country or institution variant (FR-001, US-28.1).
 *
 * Deliberately has NO I/O: no Prisma, no Nest, no clock (callers pass `now`).
 * It grants nothing by itself: until ADR-007 accepts the signed release
 * profile, the runtime policy input below is NON-ACTIVATING and admits no
 * tuple, so FIRST_SCHOOL_PORTAL_V1 (online-only, LB-18) admits no
 * offline-recovery operation and its boundary statement is "none" (FR-006).
 * Server-side derivation of the profile key lives in
 * backend/src/offline/offline-recovery.helper.ts (FR-005).
 *
 * Spec: features/feature-28-offline-recovery.md (FR-001..FR-006, US-28.1,
 * US-28.2); requirement BP-COUNTRY-PROFILE-EVIDENCE-001; decisions O-28-2
 * (tuples live in the ADR-007 signed registry, no separate table), O-53-4 and
 * DC-5 (typed outcome RELEASE.OPERATION.DISABLED, 404).
 */

// --------------------------------------------------------------- vocabulary

/**
 * Offline-recovery operation classes. Catalogue operation ids are not yet
 * assigned (LB-09, ADR-007 open), so the classes are the working ids.
 */
export const OFFLINE_RECOVERY_OPERATIONS = [
  'offline.pack.list',
  'offline.pack.create',
  'offline.pack.download',
  'offline.preload',
  'sync.offline_pack',
  'sync.conflict_read',
  'sync.replay',
] as const;
export type OfflineRecoveryOperation =
  (typeof OFFLINE_RECOVERY_OPERATIONS)[number];

export function isOfflineRecoveryOperation(
  value: unknown,
): value is OfflineRecoveryOperation {
  return (
    typeof value === 'string' &&
    (OFFLINE_RECOVERY_OPERATIONS as readonly string[]).includes(value)
  );
}

/** The single registered disabled-operation outcome (O-53-4, DC-5). */
export const OFFLINE_RECOVERY_UNAVAILABLE = {
  status: 404,
  code: 'RELEASE.OPERATION.DISABLED',
  /** Fixed copy: identical for unknown and unadmitted operations, no hint. */
  message: 'This operation is not available.',
} as const;

/** Server-derived profile key for one request (FR-005). */
export interface OfflineRecoveryProfileKey {
  readonly countryCode: string;
  readonly institutionType: string;
  readonly profileId: string;
}

/** A named evidence cohort (BP-COUNTRY-RESEARCH-001 discipline). */
export interface OfflineRecoveryEvidenceCohort {
  readonly cohortId: string;
  readonly countryCode: string;
  readonly institutionType: string;
  /** Recruitment, setting, device, language and limits must all be named. */
  readonly recruitment: string;
  readonly setting: string;
  readonly device: string;
  readonly language: string;
  readonly limitations: string;
  /** When set and <= now, the cohort is superseded and its claims are stale. */
  readonly supersededAt?: Date | null;
}

/** Operation admission tuple; absence means denied. */
export interface OfflineRecoveryAdmissionTuple {
  readonly profileId: string;
  readonly countryCode: string;
  readonly institutionType: string;
  readonly operation: OfflineRecoveryOperation;
  readonly evidenceCohortId: string;
  readonly effectiveFrom: Date;
  readonly effectiveTo?: Date | null;
  readonly profileGeneration: number;
}

/** A release steward's support claim for an offline-recovery capability. */
export interface OfflineRecoverySupportClaim {
  readonly profileId: string;
  readonly countryCode: string;
  readonly institutionType: string;
  readonly operations: readonly string[];
  readonly evidenceCohortId: string;
}

export type OfflineRecoveryClaimRefusal =
  | 'operations_missing'
  | 'operation_unknown'
  | 'cohort_missing'
  | 'cohort_unknown'
  | 'cohort_incomplete'
  | 'cohort_country_mismatch'
  | 'cohort_institution_mismatch'
  | 'cohort_superseded';

export type OfflineRecoveryClaimVerdict =
  | {
      readonly accepted: true;
      readonly tuples: readonly OfflineRecoveryAdmissionTuple[];
    }
  | { readonly accepted: false; readonly reason: OfflineRecoveryClaimRefusal };

export type OfflineRecoveryDenialReason =
  | 'tuple_absent'
  | 'not_yet_effective'
  | 'expired'
  | 'cohort_superseded'
  | 'generation_mismatch';

export type OfflineRecoveryAdmissionVerdict =
  | { readonly admitted: true; readonly tuple: OfflineRecoveryAdmissionTuple }
  | { readonly admitted: false; readonly reason: OfflineRecoveryDenialReason };

// ---------------------------------------------------------- policy input

/**
 * Versioned, NON-ACTIVATING runtime policy input. Admission data is read from
 * the signed ADR-007 release profile once that is accepted; until then this
 * input grants nothing (`activating: false`, no tuples, no cohorts).
 */
export interface OfflineRecoveryPolicyInput {
  readonly version: number;
  readonly profileId: string;
  readonly activating: boolean;
  readonly profileGeneration: number;
  readonly tuples: readonly OfflineRecoveryAdmissionTuple[];
  readonly cohorts: readonly OfflineRecoveryEvidenceCohort[];
}

export const FIRST_SCHOOL_PORTAL_V1 = 'FIRST_SCHOOL_PORTAL_V1';

export const OFFLINE_RECOVERY_POLICY_INPUT: OfflineRecoveryPolicyInput =
  Object.freeze({
    version: 1,
    profileId: FIRST_SCHOOL_PORTAL_V1,
    activating: false,
    profileGeneration: 1,
    tuples: Object.freeze([]) as readonly OfflineRecoveryAdmissionTuple[],
    cohorts: Object.freeze([]) as readonly OfflineRecoveryEvidenceCohort[],
  });

/**
 * The tuples a policy input actually admits at runtime. A non-activating
 * input admits nothing whatever it lists; there is no flag that bypasses this.
 *
 * US-28.1 / SC-001: every listed tuple is also re-checked at admission as the
 * support claim it projects (`tupleClaimRefusal`). A tuple whose claim lacks
 * its exact operation id or evidence cohort id, cites an unknown or incomplete
 * cohort, or cites another country's or institution variant's cohort (a Kenyan
 * cohort used for a Ugandan or university tuple) contributes nothing. A
 * superseded cohort is NOT dropped here: its tuple stays visible as stale in
 * the operator read and `decideAdmission` refuses it at the next boundary.
 */
export function runtimeAdmittedTuples(
  input: OfflineRecoveryPolicyInput,
): readonly OfflineRecoveryAdmissionTuple[] {
  if (!input.activating) return [];
  return input.tuples.filter(
    (tuple) => tupleClaimRefusal(tuple, input.cohorts) === null,
  );
}

// ---------------------------------------------------------------- verdicts

const norm = (value: string): string => value.trim().toUpperCase();

const cohortComplete = (cohort: OfflineRecoveryEvidenceCohort): boolean =>
  [
    cohort.recruitment,
    cohort.setting,
    cohort.device,
    cohort.language,
    cohort.limitations,
  ].every((field) => typeof field === 'string' && field.trim().length > 0);

const isSuperseded = (
  cohort: OfflineRecoveryEvidenceCohort | undefined,
  now: Date,
): boolean =>
  !!cohort?.supersededAt && cohort.supersededAt.getTime() <= now.getTime();

/**
 * The time-independent part of a support-claim check: exact operation ids,
 * a named, recorded and complete evidence cohort of the SAME country and
 * institution variant. Superseding is time-dependent and checked by callers.
 */
function structuralClaimCheck(
  claim: OfflineRecoverySupportClaim,
  cohorts: readonly OfflineRecoveryEvidenceCohort[],
):
  | { readonly cohort: OfflineRecoveryEvidenceCohort }
  | {
      readonly reason: Exclude<
        OfflineRecoveryClaimRefusal,
        'cohort_superseded'
      >;
    } {
  if (!claim.operations || claim.operations.length === 0) {
    return { reason: 'operations_missing' };
  }
  if (!claim.operations.every(isOfflineRecoveryOperation)) {
    return { reason: 'operation_unknown' };
  }
  if (
    typeof claim.evidenceCohortId !== 'string' ||
    claim.evidenceCohortId.trim() === ''
  ) {
    return { reason: 'cohort_missing' };
  }
  const cohort = cohorts.find((c) => c.cohortId === claim.evidenceCohortId);
  if (!cohort) return { reason: 'cohort_unknown' };
  if (!cohortComplete(cohort)) return { reason: 'cohort_incomplete' };
  if (
    typeof claim.countryCode !== 'string' ||
    norm(cohort.countryCode) !== norm(claim.countryCode)
  ) {
    return { reason: 'cohort_country_mismatch' };
  }
  if (
    typeof claim.institutionType !== 'string' ||
    norm(cohort.institutionType) !== norm(claim.institutionType)
  ) {
    return { reason: 'cohort_institution_mismatch' };
  }
  return { cohort };
}

/**
 * US-28.1 claim refusal at admission: re-checks one listed tuple as the
 * single-operation support claim it projects. Returns the refusal reason, or
 * null when the tuple's claim is structurally admissible. Superseding is left
 * to `decideAdmission` so a superseded claim stays visible as stale.
 */
export function tupleClaimRefusal(
  tuple: OfflineRecoveryAdmissionTuple,
  cohorts: readonly OfflineRecoveryEvidenceCohort[],
): Exclude<OfflineRecoveryClaimRefusal, 'cohort_superseded'> | null {
  const verdict = structuralClaimCheck(
    {
      profileId: tuple.profileId,
      countryCode: tuple.countryCode,
      institutionType: tuple.institutionType,
      operations: tuple.operation ? [tuple.operation] : [],
      evidenceCohortId: tuple.evidenceCohortId,
    },
    cohorts,
  );
  return 'reason' in verdict ? verdict.reason : null;
}

/**
 * US-28.1 / FR-001 / FR-002: a support claim is accepted only when it names
 * its exact operation ids and an evidence cohort recorded for the SAME
 * country and institution variant. Another country's or variant's cohort
 * never proves this claim.
 */
export function evaluateSupportClaim(
  claim: OfflineRecoverySupportClaim,
  cohorts: readonly OfflineRecoveryEvidenceCohort[],
  effectiveFrom: Date,
  profileGeneration: number,
  now: Date,
): OfflineRecoveryClaimVerdict {
  const structural = structuralClaimCheck(claim, cohorts);
  if ('reason' in structural) {
    return { accepted: false, reason: structural.reason };
  }
  const { cohort } = structural;
  if (isSuperseded(cohort, now)) {
    return { accepted: false, reason: 'cohort_superseded' };
  }
  const operations = [...new Set(claim.operations)].filter(
    isOfflineRecoveryOperation,
  );
  return {
    accepted: true,
    tuples: operations.map((operation) => ({
      profileId: claim.profileId,
      countryCode: norm(claim.countryCode),
      institutionType: norm(claim.institutionType),
      operation,
      evidenceCohortId: cohort.cohortId,
      effectiveFrom,
      effectiveTo: null,
      profileGeneration,
    })),
  };
}

/**
 * FR-002: the admission decision for one server-derived key and operation.
 * Exact match on every tuple field; a missing tuple is denial.
 */
export function decideAdmission(
  tuples: readonly OfflineRecoveryAdmissionTuple[],
  cohorts: readonly OfflineRecoveryEvidenceCohort[],
  key: OfflineRecoveryProfileKey,
  operation: OfflineRecoveryOperation,
  now: Date,
  stampedGeneration?: number | null,
): OfflineRecoveryAdmissionVerdict {
  const tuple = tuples.find(
    (t) =>
      t.profileId === key.profileId &&
      norm(t.countryCode) === norm(key.countryCode) &&
      norm(t.institutionType) === norm(key.institutionType) &&
      t.operation === operation,
  );
  if (!tuple) return { admitted: false, reason: 'tuple_absent' };
  if (tuple.effectiveFrom.getTime() > now.getTime()) {
    return { admitted: false, reason: 'not_yet_effective' };
  }
  if (tuple.effectiveTo && tuple.effectiveTo.getTime() <= now.getTime()) {
    return { admitted: false, reason: 'expired' };
  }
  const cohort = cohorts.find((c) => c.cohortId === tuple.evidenceCohortId);
  if (!cohort || isSuperseded(cohort, now)) {
    return { admitted: false, reason: 'cohort_superseded' };
  }
  if (
    stampedGeneration !== undefined &&
    stampedGeneration !== null &&
    stampedGeneration !== tuple.profileGeneration
  ) {
    return { admitted: false, reason: 'generation_mismatch' };
  }
  return { admitted: true, tuple };
}

/**
 * FR-003 / US-28.2: project any operation list (search results, deep-link
 * targets, manifest entries, preload sections, sync allowlist, generated SDK
 * operation lists) down to the operations the key admits. Order is kept; an
 * unknown or unadmitted entry is dropped without a trace.
 */
export function filterAdmittedOperations<T>(
  entries: readonly T[],
  operationOf: (entry: T) => string,
  tuples: readonly OfflineRecoveryAdmissionTuple[],
  cohorts: readonly OfflineRecoveryEvidenceCohort[],
  key: OfflineRecoveryProfileKey,
  now: Date,
): T[] {
  return entries.filter((entry) => {
    const operation = operationOf(entry);
    return (
      isOfflineRecoveryOperation(operation) &&
      decideAdmission(tuples, cohorts, key, operation, now).admitted
    );
  });
}

/**
 * Deep-link / search resolution: an unadmitted operation resolves exactly as
 * an unknown one (no redirect, no profile hint).
 */
export function resolveOperationLink(
  target: string,
  tuples: readonly OfflineRecoveryAdmissionTuple[],
  cohorts: readonly OfflineRecoveryEvidenceCohort[],
  key: OfflineRecoveryProfileKey,
  now: Date,
):
  | { readonly available: true; readonly operation: OfflineRecoveryOperation }
  | {
      readonly available: false;
      readonly outcome: typeof OFFLINE_RECOVERY_UNAVAILABLE;
    } {
  if (
    isOfflineRecoveryOperation(target) &&
    decideAdmission(tuples, cohorts, key, target, now).admitted
  ) {
    return { available: true, operation: target };
  }
  return { available: false, outcome: OFFLINE_RECOVERY_UNAVAILABLE };
}

// ------------------------------------------------- boundary statement (FR-006)

export interface OfflineRecoveryBoundaryStatement {
  readonly profileId: string;
  readonly profileGeneration: number;
  /** 'none' when the profile has no offline-capable portion. */
  readonly offlineCapablePortion: 'none' | readonly OfflineRecoveryOperation[];
  /** No RPO is stated for device-held input without an evidence cohort. */
  readonly recoveryPoint: 'none' | 'server_acknowledged_only';
  /** Queued-intent attention states are owned by BPB-API-SYNC (O-28-3). */
  readonly attentionStatesOwner: 'BPB-API-SYNC';
  /** Cohort ids the statement is bounded by; empty when portion is none. */
  readonly evidenceCohortIds: readonly string[];
}

/**
 * FR-006: a boundary statement is made only for the evidence cohort that
 * proved it, and says "none" where the profile admits no offline-recovery
 * operation (as FIRST_SCHOOL_PORTAL_V1 does).
 */
export function offlineBoundaryStatement(
  input: OfflineRecoveryPolicyInput,
  key: OfflineRecoveryProfileKey,
  now: Date,
): OfflineRecoveryBoundaryStatement {
  const tuples = runtimeAdmittedTuples(input);
  const admitted = OFFLINE_RECOVERY_OPERATIONS.map((operation) =>
    decideAdmission(tuples, input.cohorts, key, operation, now),
  ).flatMap((v) => (v.admitted ? [v.tuple] : []));
  if (admitted.length === 0) {
    return {
      profileId: key.profileId,
      profileGeneration: input.profileGeneration,
      offlineCapablePortion: 'none',
      recoveryPoint: 'none',
      attentionStatesOwner: 'BPB-API-SYNC',
      evidenceCohortIds: [],
    };
  }
  return {
    profileId: key.profileId,
    profileGeneration: input.profileGeneration,
    offlineCapablePortion: admitted.map((t) => t.operation),
    recoveryPoint: 'server_acknowledged_only',
    attentionStatesOwner: 'BPB-API-SYNC',
    evidenceCohortIds: [...new Set(admitted.map((t) => t.evidenceCohortId))],
  };
}

/**
 * FR-006 for an actor spanning several leaf schools: the offline-capable
 * portion is only what EVERY school's key admits; no key, or an empty
 * intersection, states "none".
 */
export function offlineBoundaryStatementForKeys(
  input: OfflineRecoveryPolicyInput,
  keys: readonly OfflineRecoveryProfileKey[],
  now: Date,
): OfflineRecoveryBoundaryStatement {
  const none: OfflineRecoveryBoundaryStatement = {
    profileId: input.profileId,
    profileGeneration: input.profileGeneration,
    offlineCapablePortion: 'none',
    recoveryPoint: 'none',
    attentionStatesOwner: 'BPB-API-SYNC',
    evidenceCohortIds: [],
  };
  if (keys.length === 0) return none;
  const statements = keys.map((key) =>
    offlineBoundaryStatement(input, key, now),
  );
  let portion: OfflineRecoveryOperation[] | null = null;
  for (const s of statements) {
    if (s.offlineCapablePortion === 'none') return none;
    const ops: readonly OfflineRecoveryOperation[] = s.offlineCapablePortion;
    portion =
      portion === null ? [...ops] : portion.filter((op) => ops.includes(op));
  }
  if (!portion || portion.length === 0) return none;
  return {
    ...none,
    offlineCapablePortion: portion,
    recoveryPoint: 'server_acknowledged_only',
    evidenceCohortIds: [
      ...new Set(statements.flatMap((s) => [...s.evidenceCohortIds])),
    ].sort(),
  };
}
