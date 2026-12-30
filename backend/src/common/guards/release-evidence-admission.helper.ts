import { SetMetadata } from '@nestjs/common';
import {
  attendanceRegisterVerdict,
  implementationAuthorized,
  releaseAcceptance,
  type UxEvidenceRecord,
  type UxJourneyClaim,
  type UxNarrowingReceipt,
  type UxRegisterCommitMeasurement,
} from '../ux/ux-evidence-gate.helper';

/**
 * Feature 40 FR-004 / FR-005 / FR-014, US-40.4
 * (BP-UX-DESIGN-RELEASE-GATES-001, BP-UX-ATTENDANCE-RESEARCH-001,
 * BP-UX-OUTCOME-OBSERVATION-001): the evidence half of release admission.
 *
 * ReleaseAdmissionGuard consults this helper. The decision is a conjunction:
 *   1. UX release evidence for the route's journey is complete in THIS
 *      runtime environment (ux-evidence-gate `releaseAcceptance`). A reviewed
 *      wireflow (WIREFLOW_REVIEW) authorizes implementation only and never
 *      satisfies this term; neither does a component test, screenshot,
 *      mockup or developer run.
 *   2. For an attendance journey (OWNER-UX-001-Q2 portal exception) a measured
 *      50-learner register commit on the NAMED low-end phone over a
 *      constrained profile exists; otherwise the attendance rows are withdrawn
 *      by narrowing receipt (deny by default: no measurement, withdrawn).
 *   3. Signed release-profile authority (ADR-007 / INV-AUTHZ-028) admits the
 *      operation. ADR-007 is Proposed and no production profile is approved,
 *      so this term is the constant `false`: complete evidence is necessary
 *      but never sufficient, and the production fail-closed boundary holds.
 *
 * Pure apart from the route-metadata decorator: no Prisma, no clock, no I/O.
 */

/** Route metadata naming the critical journey an operation belongs to. */
export const RELEASE_JOURNEY_KEY = 'releaseJourney';

/**
 * Marks a handler or controller as part of a named critical journey so the
 * release gate can look up that journey's evidence. It grants nothing: an
 * unmarked route and a marked route are both refused in a restricted runtime
 * until every term above holds.
 */
export const ReleaseJourney = (journeyId: string) =>
  SetMetadata(RELEASE_JOURNEY_KEY, journeyId);

/**
 * ADR-007 signed release authority. Proposed, not accepted; no signed
 * production profile exists. Never derived from an environment variable.
 */
export const SIGNED_RELEASE_PROFILE_AUTHORITY = false as const;

/**
 * The named low-end Android phone for the attendance measurement
 * (OWNER-UX-001-DEVICE). Not named yet, so no measurement can match it.
 */
export const RELEASE_NAMED_LOW_END_DEVICE: string | null = null;

/** Injection token for an optional, synchronous evidence snapshot source. */
export const RELEASE_EVIDENCE_READER = Symbol('RELEASE_EVIDENCE_READER');

export interface ReleaseAttendanceEvidence {
  /** Register rows of the attendance journey that ship only if measured. */
  rows: readonly string[];
  measurement: UxRegisterCommitMeasurement | null;
}

export interface ReleaseEvidenceSnapshot {
  claim: UxJourneyClaim;
  records: readonly UxEvidenceRecord[];
  /** Present for the attendance journey only. */
  attendance?: ReleaseAttendanceEvidence;
}

/**
 * A pre-loaded, read-only view of `ux_evidence_records` for one journey and
 * environment. Synchronous so the global guard keeps its synchronous
 * contract; no implementation is registered today (wiring.md).
 */
export interface ReleaseEvidenceReader {
  snapshot(
    journeyId: string,
    environment: string,
  ): ReleaseEvidenceSnapshot | null;
}

export type ReleaseEvidenceDenialReason =
  | 'NO_JOURNEY'
  | 'NO_EVIDENCE'
  | 'ENVIRONMENT_MISMATCH'
  | 'RELEASE_EVIDENCE_INCOMPLETE'
  | 'ATTENDANCE_ROWS_WITHDRAWN'
  | 'SIGNED_PROFILE_AUTHORITY_ABSENT';

export interface ReleaseEvidenceDecision {
  /** Whether product traffic may be served. Always false today. */
  serve: boolean;
  reason: ReleaseEvidenceDenialReason | 'ADMITTED';
  /** FR-005: a reviewed wireflow authorizes implementation, nothing more. */
  implementation_authorized: boolean;
  /** FR-005 / FR-014: release acceptance of the claimed journey completion. */
  release_accepted: boolean;
  missing: readonly string[];
  narrowing_receipt: UxNarrowingReceipt | null;
}

/** The runtime environment label a claim must match (FR-014). */
export function releaseRuntimeEnvironment(
  environment: Readonly<Record<string, string | undefined>>,
): string {
  if (environment.VERCEL_ENV) return `vercel:${environment.VERCEL_ENV}`;
  if (environment.VERCEL === '1') return 'vercel:unknown';
  return `node:${environment.NODE_ENV ?? 'unset'}`;
}

/** FR-004: deny by default; no proven 50-learner commit withdraws the rows. */
export function attendanceNarrowingVerdict(
  attendance: ReleaseAttendanceEvidence,
  namedDevice: string | null = RELEASE_NAMED_LOW_END_DEVICE,
): UxNarrowingReceipt | null {
  const verdict = attendanceRegisterVerdict(
    attendance.measurement ?? null,
    namedDevice,
    attendance.rows,
  );
  return verdict.ship ? null : verdict.receipt;
}

/**
 * Journey release verdict without the signed-authority term: what the
 * evidence alone proves. Used by the guard and by release tooling.
 */
export function journeyReleaseVerdict(
  journeyId: string,
  snapshot: ReleaseEvidenceSnapshot | null,
  runtimeEnvironment: string,
  namedDevice: string | null = RELEASE_NAMED_LOW_END_DEVICE,
): Omit<ReleaseEvidenceDecision, 'serve'> {
  const denied = (
    reason: ReleaseEvidenceDenialReason,
    missing: readonly string[],
    implementation = false,
    receipt: UxNarrowingReceipt | null = null,
  ) => ({
    reason,
    implementation_authorized: implementation,
    release_accepted: false,
    missing,
    narrowing_receipt: receipt,
  });
  if (!journeyId) return denied('NO_JOURNEY', ['journey']);
  if (!snapshot || snapshot.claim.journey_id !== journeyId) {
    return denied('NO_EVIDENCE', ['evidence_source']);
  }
  const implementation = implementationAuthorized(snapshot.records, journeyId);
  if (snapshot.claim.environment !== runtimeEnvironment) {
    return denied('ENVIRONMENT_MISMATCH', ['environment'], implementation);
  }
  const acceptance = releaseAcceptance(snapshot.claim, snapshot.records);
  if (!acceptance.admitted) {
    return denied(
      'RELEASE_EVIDENCE_INCOMPLETE',
      acceptance.missing,
      implementation,
    );
  }
  if (snapshot.attendance) {
    const receipt = attendanceNarrowingVerdict(
      snapshot.attendance,
      namedDevice,
    );
    if (receipt) {
      return denied(
        'ATTENDANCE_ROWS_WITHDRAWN',
        ['attendance_register_commit'],
        implementation,
        receipt,
      );
    }
  }
  return {
    reason: 'ADMITTED',
    implementation_authorized: implementation,
    release_accepted: true,
    missing: [],
    narrowing_receipt: null,
  };
}

/** The full decision, including the signed-authority term. */
export function releaseEvidenceDecision(
  journeyId: string | undefined,
  snapshot: ReleaseEvidenceSnapshot | null,
  runtimeEnvironment: string,
  signedAuthority: boolean = SIGNED_RELEASE_PROFILE_AUTHORITY,
  namedDevice: string | null = RELEASE_NAMED_LOW_END_DEVICE,
): ReleaseEvidenceDecision {
  const verdict = journeyReleaseVerdict(
    journeyId ?? '',
    snapshot,
    runtimeEnvironment,
    namedDevice,
  );
  if (!verdict.release_accepted) return { serve: false, ...verdict };
  if (signedAuthority !== true) {
    return {
      ...verdict,
      serve: false,
      reason: 'SIGNED_PROFILE_AUTHORITY_ABSENT',
      missing: ['signed_release_profile'],
    };
  }
  return { serve: true, ...verdict };
}
