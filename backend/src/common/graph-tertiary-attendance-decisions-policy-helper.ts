/**
 * BPB-TERTIARY-ATTENDANCE-DECISIONS D2 - pure policy verdicts (non-activating).
 *
 * Spec: features/feature-86-tertiary-attendance-decisions.md (FR-001..FR-011).
 *
 * Deliberately has NO I/O: no Prisma, no Nest, no clock (callers pass `now`),
 * no network. Services gather facts from tenant- AND school-scoped queries and
 * ask this module for the verdict. Nothing here supplies a threshold, a grace
 * interval, a late conversion, a minimum cohort or an expiry: every number is
 * read from an approved policy the caller passes in, and a missing policy is a
 * refusal (`policy_missing`), never a default (FR-005, SC-003).
 */

// --------------------------------------------------------------- projection

/** A versioned attendance projection: counts only, never a stored verdict. */
export interface TertiaryAttendanceProjection {
  learnerId: string;
  /** Effective committed marks per status (corrections applied). */
  statusCounts: Record<string, number>;
  denominator: number;
  isComplete: boolean;
  projectionVersion: string;
}

/**
 * FR-001: a projection on its own creates nothing. The answer is the same for
 * every percentage: no decision, no warning, no bar; only a "policy missing"
 * signal when no approved rule exists.
 */
export function percentageCreatesNothing(
  projection: TertiaryAttendanceProjection,
  approvedRule: TertiaryEligibilityRule | null,
): { decisions: 0; warnings: 0; bars: 0; signal: 'policy_missing' | null } {
  void projection;
  return {
    decisions: 0,
    warnings: 0,
    bars: 0,
    signal: approvedRule ? null : 'policy_missing',
  };
}

/** Numerator under an approved rule's attended statuses; null without a rule. */
export function projectionNumerator(
  projection: TertiaryAttendanceProjection,
  rule: TertiaryEligibilityRule | null,
): number | null {
  if (!rule || rule.attendedStatuses.length === 0) return null;
  const counted = new Set(rule.attendedStatuses);
  if (rule.excusedTreatment === 'ATTENDED') counted.add('excused');
  else if (rule.excusedTreatment) counted.delete('excused');
  return [...counted].reduce(
    (sum, status) => sum + (projection.statusCounts[status] ?? 0),
    0,
  );
}

/**
 * The projection as the rule counts it: excused marks a rule leaves out leave
 * the denominator too, and nothing left to count is incomplete evidence.
 */
export function projectionUnderRule(
  projection: TertiaryAttendanceProjection,
  rule: TertiaryEligibilityRule | null,
): TertiaryAttendanceProjection {
  if (rule?.excusedTreatment !== 'LEFT_OUT') return projection;
  const denominator =
    projection.denominator - (projection.statusCounts.excused ?? 0);
  return {
    ...projection,
    denominator,
    isComplete: projection.isComplete && denominator > 0,
  };
}

// --------------------------------------------------------------- eligibility

export const TERTIARY_ELIGIBILITY_STATES = [
  'ELIGIBLE',
  'INELIGIBLE',
  'PENDING',
  'UNDER_REVIEW',
  'APPEALED',
  'OVERRIDDEN',
] as const;
export type TertiaryEligibilityState =
  (typeof TERTIARY_ELIGIBILITY_STATES)[number];

/** An approved eligibility rule version (shape validated by the service). */
export interface TertiaryEligibilityRule {
  ruleVersionId: string;
  requiresAttendance: boolean;
  attendedStatuses: string[];
  excusedTreatment?: 'ATTENDED' | 'ABSENT' | 'LEFT_OUT';
}

export interface TertiaryEligibilityDecisionFacts {
  state: TertiaryEligibilityState;
  ruleVersionId: string;
  examRef: string;
  examVersion: number;
}

export type ExamEligibilityVerdict =
  | { state: TertiaryEligibilityState; source: 'decision' | 'not_required' }
  | { state: 'PENDING'; source: 'policy_missing' | 'no_decision' | 'stale' };

/**
 * FR-007: exam registration consumes only an explicit decision state under the
 * exact exam version. A programme that does not require attendance is eligible
 * on that dimension; a missing rule or decision is PENDING (never INELIGIBLE);
 * an open appeal keeps APPEALED; a decision for another exam version is stale.
 */
export function examEligibilityState(
  decision: TertiaryEligibilityDecisionFacts | null,
  rule: TertiaryEligibilityRule | null,
  exam: { examRef: string; examVersion: number },
  openAppeal: boolean,
): ExamEligibilityVerdict {
  if (!rule) return { state: 'PENDING', source: 'policy_missing' };
  if (!rule.requiresAttendance) {
    return { state: 'ELIGIBLE', source: 'not_required' };
  }
  if (!decision) return { state: 'PENDING', source: 'no_decision' };
  if (
    decision.examRef !== exam.examRef ||
    decision.examVersion !== exam.examVersion ||
    decision.ruleVersionId !== rule.ruleVersionId
  ) {
    return { state: 'PENDING', source: 'stale' };
  }
  if (openAppeal) return { state: 'APPEALED', source: 'decision' };
  return { state: decision.state, source: 'decision' };
}

/**
 * FR-001/FR-007: a decision may be recorded only with an approved rule and a
 * complete projection; ELIGIBLE/INELIGIBLE are refused while evidence is
 * incomplete (zero or incomplete denominator stays PENDING).
 */
export function eligibilityDecisionAdmissible(input: {
  rule: TertiaryEligibilityRule | null;
  projection: TertiaryAttendanceProjection;
  state: TertiaryEligibilityState;
  reason: string;
  expectedProjectionVersion: string;
}):
  | { ok: true }
  | {
      ok: false;
      refusal:
        'policy_missing' | 'pending_evidence' | 'stale' | 'reason_required';
    } {
  if (!input.rule) return { ok: false, refusal: 'policy_missing' };
  if (input.reason.trim().length === 0) {
    return { ok: false, refusal: 'reason_required' };
  }
  if (input.projection.projectionVersion !== input.expectedProjectionVersion) {
    return { ok: false, refusal: 'stale' };
  }
  const verdictState =
    input.state === 'ELIGIBLE' || input.state === 'INELIGIBLE';
  if (
    verdictState &&
    (!input.projection.isComplete || input.projection.denominator === 0)
  ) {
    return { ok: false, refusal: 'pending_evidence' };
  }
  return { ok: true };
}

// --------------------------------------------------------------- notices

export const TERTIARY_NOTICE_CHANNELS = ['IN_APP', 'EMAIL', 'SMS'] as const;
export type TertiaryNoticeChannel = (typeof TERTIARY_NOTICE_CHANNELS)[number];
export type TertiaryNoticeAudience = 'LEARNER' | 'GUARDIAN';

/** An approved notice policy version (shape validated by the service). */
export interface TertiaryNoticePolicy {
  policyVersionId: string;
  audiences: TertiaryNoticeAudience[];
  channels: TertiaryNoticeChannel[];
  /** Channels the policy declares authenticated (sensitive content allowed). */
  authenticatedChannels: TertiaryNoticeChannel[];
  wordingKeys: string[];
  locales: string[];
}

export type NoticeDenial =
  | 'policy_missing'
  | 'audience_not_in_policy'
  | 'channel_not_in_policy'
  | 'wording_not_in_policy'
  | 'locale_not_in_policy'
  | 'guardian_relationship_absent'
  | 'preference_withdrawn'
  | 'sensitive_on_unauthenticated_channel'
  // FR-003 dispatch-time denials (TertiaryNoticeDispatchService):
  /** The notice is no longer ISSUED (withdrawn or corrected); nothing is sent. */
  | 'notice_withdrawn'
  /** No provider adapter is registered for the channel: dispatch denies. */
  | 'channel_adapter_missing'
  /** The registered adapter refused the message; it is not retried here. */
  | 'provider_rejected';

/**
 * FR-002/FR-003: a notice is admitted for one recipient on one channel only
 * under an approved policy, a CURRENT relationship and preference, and never
 * carries a sensitive percentage on an unauthenticated channel. A tertiary
 * enrolment never implies a guardian: the caller passes `guardianRelationship`
 * only from an independent current tertiary guardian relationship.
 */
export function noticeAdmitted(
  notice: {
    audience: TertiaryNoticeAudience;
    channel: TertiaryNoticeChannel;
    wordingKey: string;
    locale: string;
    carriesSensitivePercentage: boolean;
  },
  audience: {
    guardianRelationshipCurrent: boolean;
    preferenceCurrent: boolean;
  },
  policy: TertiaryNoticePolicy | null,
): { ok: true } | { ok: false; denial: NoticeDenial } {
  if (!policy) return { ok: false, denial: 'policy_missing' };
  if (!policy.audiences.includes(notice.audience)) {
    return { ok: false, denial: 'audience_not_in_policy' };
  }
  if (!policy.channels.includes(notice.channel)) {
    return { ok: false, denial: 'channel_not_in_policy' };
  }
  if (!policy.wordingKeys.includes(notice.wordingKey)) {
    return { ok: false, denial: 'wording_not_in_policy' };
  }
  if (!policy.locales.includes(notice.locale)) {
    return { ok: false, denial: 'locale_not_in_policy' };
  }
  if (notice.audience === 'GUARDIAN' && !audience.guardianRelationshipCurrent) {
    return { ok: false, denial: 'guardian_relationship_absent' };
  }
  if (!audience.preferenceCurrent) {
    return { ok: false, denial: 'preference_withdrawn' };
  }
  if (
    notice.carriesSensitivePercentage &&
    !policy.authenticatedChannels.includes(notice.channel)
  ) {
    return { ok: false, denial: 'sensitive_on_unauthenticated_channel' };
  }
  return { ok: true };
}

// --------------------------------------------------------------- excuses

export interface TertiaryExcuseFacts {
  outcome: 'REQUESTED' | 'APPROVED' | 'REJECTED';
  denominatorEffect: string | null;
  evidence: { scanState: 'QUARANTINED' | 'CLEAN'; reference: string }[];
}

export type ExcuseViewer = 'LECTURER' | 'HEALTH_EVIDENCE_REVIEWER';

/**
 * FR-004: an ordinary lecturer receives only the operational outcome. Only the
 * health-evidence reviewer sees evidence, and a quarantined upload is listed
 * without its reference: it grants neither clinical nor attendance authority.
 */
export function excuseOutcomeVisibility(
  viewer: ExcuseViewer,
  excuse: TertiaryExcuseFacts,
): {
  outcome: TertiaryExcuseFacts['outcome'];
  denominatorEffect: string | null;
  evidence?: { scanState: 'QUARANTINED' | 'CLEAN'; reference: string | null }[];
} {
  const operational = {
    outcome: excuse.outcome,
    denominatorEffect: excuse.denominatorEffect,
  };
  if (viewer !== 'HEALTH_EVIDENCE_REVIEWER') return operational;
  return {
    ...operational,
    evidence: excuse.evidence.map((item) => ({
      scanState: item.scanState,
      reference: item.scanState === 'CLEAN' ? item.reference : null,
    })),
  };
}

// --------------------------------------------------------------- late policy

export interface TertiaryLatePolicy {
  graceIntervalMinutes: number;
  lateStateMeaning: string;
}

/**
 * FR-005: the late state exists only under an approved late policy. With no
 * policy there is no grace and no late conversion; an arrival is reported as
 * its raw minutes with state `NO_LATE_SEMANTICS`. There is no aggregate
 * conversion (late-to-absence) in code at all.
 */
export function lateStateFor(
  policy: TertiaryLatePolicy | null,
  arrivalMinutesAfterStart: number,
):
  | { state: 'NO_LATE_SEMANTICS'; minutes: number }
  | { state: 'ON_TIME' | 'LATE'; minutes: number; meaning: string } {
  if (!policy) {
    return { state: 'NO_LATE_SEMANTICS', minutes: arrivalMinutesAfterStart };
  }
  return {
    state:
      arrivalMinutesAfterStart > policy.graceIntervalMinutes
        ? 'LATE'
        : 'ON_TIME',
    minutes: arrivalMinutesAfterStart,
    meaning: policy.lateStateMeaning,
  };
}

// --------------------------------------------------------------- engagement

export interface TertiaryEngagementModel {
  modelVersion: string;
  purpose: string;
  approved: boolean;
  purposeWithdrawn: boolean;
  minimumCohort: number;
  biasEvidenceValid: boolean;
}

export type EngagementSuppression =
  | 'model_not_approved'
  | 'purpose_withdrawn'
  | 'bias_evidence_invalid'
  | 'source_incomplete'
  | 'below_minimum_cohort';

/**
 * FR-006: an engagement indicator is publishable only under an approved model
 * and purpose, valid bias evidence, complete sources and at least the model's
 * own minimum cohort. Suppression routes human review; the indicator never
 * decides an academic consequence.
 */
export function engagementPublishable(
  model: TertiaryEngagementModel | null,
  cohort: { size: number; sourceComplete: boolean },
):
  | { publish: true }
  | {
      publish: false;
      suppression: EngagementSuppression;
      humanReview: boolean;
    } {
  if (!model || !model.approved) {
    return {
      publish: false,
      suppression: 'model_not_approved',
      humanReview: false,
    };
  }
  if (model.purposeWithdrawn) {
    return {
      publish: false,
      suppression: 'purpose_withdrawn',
      humanReview: true,
    };
  }
  if (!model.biasEvidenceValid) {
    return {
      publish: false,
      suppression: 'bias_evidence_invalid',
      humanReview: true,
    };
  }
  if (!cohort.sourceComplete) {
    return {
      publish: false,
      suppression: 'source_incomplete',
      humanReview: true,
    };
  }
  if (cohort.size < model.minimumCohort) {
    return {
      publish: false,
      suppression: 'below_minimum_cohort',
      humanReview: true,
    };
  }
  return { publish: true };
}

// --------------------------------------------------------------- exceptions

export interface TertiaryExceptionFacts {
  learnerId: string;
  examRef: string;
  examVersion: number;
  ruleVersionId: string;
  requestedBy: string;
  reason: string;
  evidenceRefs: string[];
  expiresAt: Date;
}

export type ExceptionRefusal =
  | 'capability_missing'
  | 'separation_of_duties'
  | 'reason_required'
  | 'evidence_required'
  | 'expired'
  | 'wrong_scope';

/**
 * FR-008: only the exception capability may approve; the requester never
 * approves their own request; reason, evidence and a future expiry are
 * required; the approval binds the exact learner, exam and rule version.
 */
export function exceptionAdmissible(
  exception: TertiaryExceptionFacts,
  approver: { userId: string; holdsExceptionCapability: boolean },
  now: Date,
  scope?: {
    learnerId: string;
    examRef: string;
    examVersion: number;
    ruleVersionId: string;
  },
): { ok: true } | { ok: false; refusal: ExceptionRefusal } {
  if (!approver.holdsExceptionCapability) {
    return { ok: false, refusal: 'capability_missing' };
  }
  if (approver.userId === exception.requestedBy) {
    return { ok: false, refusal: 'separation_of_duties' };
  }
  if (exception.reason.trim().length === 0) {
    return { ok: false, refusal: 'reason_required' };
  }
  if (exception.evidenceRefs.length === 0) {
    return { ok: false, refusal: 'evidence_required' };
  }
  if (exception.expiresAt.getTime() <= now.getTime()) {
    return { ok: false, refusal: 'expired' };
  }
  if (
    scope &&
    (scope.learnerId !== exception.learnerId ||
      scope.examRef !== exception.examRef ||
      scope.examVersion !== exception.examVersion ||
      scope.ruleVersionId !== exception.ruleVersionId)
  ) {
    return { ok: false, refusal: 'wrong_scope' };
  }
  return { ok: true };
}

// --------------------------------------------------------------- feature phone

export interface FeaturePhoneCheckInFacts {
  channel: 'SMS' | 'USSD';
  providerAuthenticated: boolean;
  providerAccountBound: boolean;
  costAuthorityCurrent: boolean;
  identityBound: boolean;
  simSwapDetected: boolean;
  replayKeySeen: boolean;
  disclosureCurrent: boolean;
}

export type FeaturePhoneDenial =
  | 'provider_unauthenticated'
  | 'provider_account_unbound'
  | 'cost_authority_missing'
  | 'identity_unbound'
  | 'sim_swap'
  | 'replay'
  | 'disclosure_revoked';

/**
 * FR-009: a feature-phone check-in is evidence only. Even a fully admitted
 * message creates NO presence (`createsPresence: false`) and borrows no native
 * roster authority; any failed binding denies the evidence too.
 */
export function featurePhonePresence(
  checkIn: FeaturePhoneCheckInFacts,
):
  | { admitted: true; createsPresence: false }
  | { admitted: false; createsPresence: false; denial: FeaturePhoneDenial } {
  const deny = (denial: FeaturePhoneDenial) =>
    ({ admitted: false, createsPresence: false, denial }) as const;
  if (!checkIn.providerAuthenticated) return deny('provider_unauthenticated');
  if (!checkIn.providerAccountBound) return deny('provider_account_unbound');
  if (!checkIn.costAuthorityCurrent) return deny('cost_authority_missing');
  if (!checkIn.identityBound) return deny('identity_unbound');
  if (checkIn.simSwapDetected) return deny('sim_swap');
  if (checkIn.replayKeySeen) return deny('replay');
  if (!checkIn.disclosureCurrent) return deny('disclosure_revoked');
  return { admitted: true, createsPresence: false };
}

// --------------------------------------------------------------- capture method

/** FR-010: every evidence kind a capture-method activation needs. */
export const CAPTURE_METHOD_EVIDENCE_KINDS = [
  'cohort_prevalence',
  'coercion',
  'false_accept_rate',
  'false_reject_rate',
  'demographic_bias',
  'accessible_fallback',
  'hardware_lifecycle',
  'support',
  'offline_trust',
  'breach_recovery',
  'total_cost',
] as const;
export type CaptureMethodEvidenceKind =
  (typeof CAPTURE_METHOD_EVIDENCE_KINDS)[number];

export interface CaptureMethodEvidenceItem {
  kind: CaptureMethodEvidenceKind;
  measured: boolean;
  expiresAt: Date;
}

/**
 * FR-010: returns the exact missing or stale evidence kinds. A non-empty list
 * keeps only that method unavailable; the accessible non-biometric path is
 * always preserved. Unmeasured (marketing or device-presence) claims count as
 * missing.
 */
export function methodActivationBlockers(
  evidence: CaptureMethodEvidenceItem[],
  now: Date,
): {
  activatable: boolean;
  missing: CaptureMethodEvidenceKind[];
  stale: CaptureMethodEvidenceKind[];
  accessiblePathPreserved: true;
} {
  const missing: CaptureMethodEvidenceKind[] = [];
  const stale: CaptureMethodEvidenceKind[] = [];
  for (const kind of CAPTURE_METHOD_EVIDENCE_KINDS) {
    const items = evidence.filter((e) => e.kind === kind && e.measured);
    if (items.length === 0) {
      missing.push(kind);
    } else if (items.every((e) => e.expiresAt.getTime() <= now.getTime())) {
      stale.push(kind);
    }
  }
  return {
    activatable: missing.length === 0 && stale.length === 0,
    missing,
    stale,
    accessiblePathPreserved: true,
  };
}

// --------------------------------------------------------------- boundary cases

/** FR-011: the named boundary cases every enabled operation must cover. */
export const TERTIARY_BOUNDARY_CASES = [
  'wrong_tenant',
  'wrong_school',
  'wrong_learner',
  'wrong_offering',
  'stale_catalogue_or_policy',
  'invalid_waiver_or_appeal_authority',
  'same_key_different_payload',
  'last_seat_and_waitlist_race',
  'add_drop_swap_interruption',
  'room_staff_cohort_reservation_race',
  'cancelled_or_corrected_session_during_projection',
  'zero_or_incomplete_denominator',
  'offline_queue_exhaustion',
  'schema_or_key_interruption',
  'device_loss',
  'duplicate_or_conflicting_roster_replay',
  'provider_or_evidence_outage',
] as const;
export type TertiaryBoundaryCase = (typeof TERTIARY_BOUNDARY_CASES)[number];

export interface BoundaryCaseResult {
  caseName: TertiaryBoundaryCase;
  passed: boolean;
  expectedResult: string;
  safeSignal: string;
  containment: string;
  recovery: string;
  evidenceRef: string;
}

/**
 * FR-011: an operation may be enabled only when every named case has a passing
 * record with a non-empty expected result, safe signal, containment, recovery
 * and evidence reference. A rendered view is never evidence.
 */
export function boundaryCasesComplete(
  operation: string,
  cases: BoundaryCaseResult[],
): { operation: string; complete: boolean; missing: TertiaryBoundaryCase[] } {
  const missing = TERTIARY_BOUNDARY_CASES.filter(
    (name) =>
      !cases.some(
        (c) =>
          c.caseName === name &&
          c.passed &&
          [
            c.expectedResult,
            c.safeSignal,
            c.containment,
            c.recovery,
            c.evidenceRef,
          ].every((field) => field.trim().length > 0),
      ),
  );
  return { operation, complete: missing.length === 0, missing };
}
