/**
 * BPA-LEARNER-MEMBERSHIP D2 - policy-input and target-contract boundary
 * (non-activating).
 *
 * Pure verdict functions for learner membership transitions: evidence
 * completeness, the decision status, policy currency, capacity, re-entry
 * revalidation, batch resume, the external-transfer state machine, the
 * minimum handover packet and the transfer-in staging rule.
 *
 * Deliberately has NO I/O: no Prisma, no Nest, no clock (callers pass `now`),
 * no network. It enables no route, navigation item, SDK operation or job and
 * grants no authority by itself; the services in backend/src/learner-membership
 * gather the facts from tenant- and school-scoped queries and ask this module
 * for the verdict. Role labels, rank and wildcards never create authority.
 *
 * No function here takes a score, an attendance figure, a balance, a
 * threshold result or a model output as a deciding input: a transition is
 * always the human `kind` plus bound references (FR-009, FR-012).
 *
 * Spec: features/feature-22-learner-membership.md (FR-009..FR-019).
 */

// --------------------------------------------------------------- vocabulary

/** Lifecycle decisions this feature maps (BP-BLUEPRINT-0548). */
export const MAPPED_LIFECYCLE_DECISIONS = [
  'promotion',
  'repeat',
  'graduation',
  'withdrawal',
  're-entry',
] as const;
export type MappedLifecycleDecision =
  (typeof MAPPED_LIFECYCLE_DECISIONS)[number];

/**
 * Lifecycle requirements that are NOT mapped here. Each is a distinct missing
 * requirement; none is implied or created by a mapped decision.
 */
export const UNMAPPED_LIFECYCLE_REQUIREMENTS = [
  'standing',
  'deferral',
  'probation',
] as const;

export interface LifecycleCoverageReport {
  mapped: string[];
  missing: string[];
  /** Never true while any unmapped requirement exists. */
  complete: boolean;
  claimsProbationCoverage: false;
}

/**
 * Reconciles a lifecycle proposal against the mapped decisions. Standing,
 * deferral and probation are always reported as distinct missing requirements,
 * so a proposal can never declare lifecycle coverage complete, and a proposal
 * that drops probation cannot claim it through the other decisions.
 */
export function reconcileLifecycleCoverage(
  proposed: readonly string[],
): LifecycleCoverageReport {
  const mapped = MAPPED_LIFECYCLE_DECISIONS.filter((kind) =>
    proposed.includes(kind),
  );
  const missing = [
    ...MAPPED_LIFECYCLE_DECISIONS.filter((kind) => !proposed.includes(kind)),
    ...UNMAPPED_LIFECYCLE_REQUIREMENTS,
  ];
  return {
    mapped: [...mapped],
    missing,
    complete: false,
    claimsProbationCoverage: false,
  };
}

/** No mapped decision creates a standing, deferral or probation record. */
export function impliedLifecycleRecords(_decision: string): readonly string[] {
  return [];
}

export type LearnerMembershipRefusalReason =
  | 'capability_not_granted'
  | 'resource_not_found'
  | 'policy_missing'
  | 'policy_not_current'
  | 'programme_unavailable'
  | 'evidence_incomplete'
  | 'decider_conflict'
  | 'transition_conflict'
  | 'membership_not_active'
  | 'cohort_unavailable'
  | 'capacity_exceeded'
  | 'reentry_prior_invalid'
  | 'decision_not_approved'
  | 'decision_superseded'
  | 'appeal_same_reviewer'
  | 'transfer_stage_not_allowed'
  | 'transfer_recipient_unconfirmed'
  | 'transfer_packet_field_not_approved'
  | 'operation_disabled'
  | 'intent_reused';

export interface LearnerMembershipRefusalDescriptor {
  readonly status: 403 | 404 | 409 | 422;
  readonly code: string;
}

const refusal = (
  status: 403 | 404 | 409 | 422,
  code: string,
): LearnerMembershipRefusalDescriptor => ({ status, code });

/**
 * The registered refusal of each reason (API Requirements: 403 capability,
 * 404 uniform, 409 conflict, 422 policy/evidence/programme/destination).
 * The codes equal the ErrorCode values in common/errors/error-codes.ts.
 */
export const LEARNER_MEMBERSHIP_REFUSALS: Readonly<
  Record<LearnerMembershipRefusalReason, LearnerMembershipRefusalDescriptor>
> = {
  capability_not_granted: refusal(403, 'PROGRESSION.CAPABILITY.NOT_GRANTED'),
  resource_not_found: refusal(404, 'PROGRESSION.RESOURCE.NOT_FOUND'),
  policy_missing: refusal(422, 'PROGRESSION.POLICY.MISSING'),
  policy_not_current: refusal(422, 'PROGRESSION.POLICY.NOT_CURRENT'),
  programme_unavailable: refusal(422, 'PROGRESSION.PROGRAMME.UNAVAILABLE'),
  evidence_incomplete: refusal(422, 'PROGRESSION.EVIDENCE.INCOMPLETE'),
  decider_conflict: refusal(403, 'PROGRESSION.DECIDER.CONFLICT'),
  transition_conflict: refusal(409, 'PROGRESSION.TRANSITION.CONFLICT'),
  membership_not_active: refusal(409, 'PROGRESSION.MEMBERSHIP.NOT_ACTIVE'),
  cohort_unavailable: refusal(409, 'PROGRESSION.COHORT.UNAVAILABLE'),
  capacity_exceeded: refusal(409, 'PROGRESSION.CAPACITY.EXCEEDED'),
  reentry_prior_invalid: refusal(409, 'PROGRESSION.REENTRY.PRIOR_INVALID'),
  decision_not_approved: refusal(409, 'PROGRESSION.DECISION.NOT_APPROVED'),
  decision_superseded: refusal(409, 'PROGRESSION.DECISION.SUPERSEDED'),
  appeal_same_reviewer: refusal(403, 'PROGRESSION.APPEAL.SAME_REVIEWER'),
  transfer_stage_not_allowed: refusal(409, 'TRANSFER.STAGE.NOT_ALLOWED'),
  transfer_recipient_unconfirmed: refusal(
    422,
    'TRANSFER.RECIPIENT.UNCONFIRMED',
  ),
  transfer_packet_field_not_approved: refusal(
    422,
    'TRANSFER.PACKET.FIELD_NOT_APPROVED',
  ),
  operation_disabled: refusal(404, 'RELEASE.OPERATION.DISABLED'),
  intent_reused: refusal(409, 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST'),
};

const hasText = (value: string | null | undefined): value is string =>
  typeof value === 'string' && value.trim() !== '';

// ------------------------------------------------- no automatic progression

/** Values that may be shown as evidence and may never decide a transition. */
export interface EvidenceSignals {
  score?: number | null;
  attendancePercentage?: number | null;
  balance?: string | null;
  paymentStatus?: string | null;
  gradeThreshold?: number | null;
  creditsEarned?: number | null;
  gpa?: number | null;
  modelOutput?: unknown;
  protectedTraits?: unknown;
}

export interface AutomaticProgressionVerdict {
  transition: null;
  automatic: false;
  reason: 'human_decision_required';
}

/**
 * FR-009/FR-012/SC-002: whatever the evidence says, the answer is the same.
 * A changed score, attendance percentage, balance, payment status, grade
 * threshold, credit count, GPA or model output yields no transition and no
 * stream; only a recorded human decision does.
 */
export function evaluateAutomaticProgression(
  _signals: EvidenceSignals,
): AutomaticProgressionVerdict {
  return {
    transition: null,
    automatic: false,
    reason: 'human_decision_required',
  };
}

export interface DecisionBindingInput {
  kind: string | null;
  decidedBy: string | null;
  policyVersionId: string | null;
  evidenceSnapshotRef: string | null;
  conflictCheckRef: string | null;
  noticeRef: string | null;
  appealRef: string | null;
  reason: string | null;
}

export type DecisionBindingVerdict =
  { ok: true } | { ok: false; missing: (keyof DecisionBindingInput)[] };

/**
 * Each authorized human decision binds a kind chosen by a named person, the
 * policy version, the evidence snapshot, the conflict check, the notice, the
 * appeal route and a reason. Anything absent names what is missing.
 */
export function evaluateDecisionBinding(
  input: DecisionBindingInput,
): DecisionBindingVerdict {
  const missing = (Object.keys(input) as (keyof DecisionBindingInput)[]).filter(
    (key) => !hasText(input[key]),
  );
  return missing.length === 0 ? { ok: true } : { ok: false, missing };
}

// ------------------------------------------------------- policy and evidence

/**
 * Programme types whose progression semantics this feature implements.
 * Tertiary credit, competency and award rules are separately admitted variants
 * (FR-012): any other type answers "unavailable pending its own schema and
 * acceptance".
 */
export const SUPPORTED_PROGRAMME_TYPES: ReadonlySet<string> = new Set([
  'school_level',
]);

export interface PolicyVersionFacts {
  status: string;
  programmeType: string;
  effectiveFrom: Date;
}

export type PolicyVerdict =
  | { ok: true }
  | {
      ok: false;
      reason: 'policy_missing' | 'programme_unavailable' | 'policy_not_current';
    };

/**
 * The cited policy version must exist at the school, be of a supported
 * programme type, be approved and be in force on the effective date. A
 * superseded or draft version (a stale rule) binds nothing. No numeric rule is
 * read here: the policy binds the decision, it never makes it.
 */
export function evaluatePolicyInForce(
  policy: PolicyVersionFacts | null,
  effectiveFrom: Date,
): PolicyVerdict {
  if (policy === null) return { ok: false, reason: 'policy_missing' };
  if (!SUPPORTED_PROGRAMME_TYPES.has(policy.programmeType)) {
    return { ok: false, reason: 'programme_unavailable' };
  }
  if (
    policy.status !== 'approved' ||
    policy.effectiveFrom.getTime() > effectiveFrom.getTime()
  ) {
    return { ok: false, reason: 'policy_not_current' };
  }
  return { ok: true };
}

export interface EvidenceComponent {
  key: string;
  state: string;
}

/** Required component keys that are absent or not in the `approved` state. */
export function evidenceGaps(
  required: readonly string[],
  components: readonly EvidenceComponent[],
): string[] {
  const approved = new Set(
    components.filter((c) => c.state === 'approved').map((c) => c.key),
  );
  return required.filter((key) => !approved.has(key));
}

export type DecisionStatus = 'effective' | 'approved' | 'pending_prerequisites';

/**
 * Decision status after recording. A graduation with a missing, unpublished or
 * contested required component stays pending: it closes no membership and
 * issues nothing. Otherwise `batch` decisions wait as approved and `immediate`
 * decisions take effect.
 */
export function decisionStatusFor(
  kind: string,
  gaps: readonly string[],
  applyMode: string,
): DecisionStatus {
  if (gaps.length > 0 && kind === 'graduate') return 'pending_prerequisites';
  return applyMode === 'batch' ? 'approved' : 'effective';
}

export type AwardEligibilityVerdict =
  | { outcome: 'eligible'; issuesAward: false; frozenComponents: string[] }
  | { outcome: 'pending_prerequisites'; issuesAward: false; gaps: string[] }
  | {
      outcome: 'refused';
      issuesAward: false;
      reason: 'policy_missing' | 'programme_unavailable';
    };

/**
 * BP-BLUEPRINT-0552: completion is judged only against the components the
 * admitted programme rule names. A cited figure (for example 120 credits or a
 * 2.0 GPA) is ignored unless such a rule exists; a missing rule or an
 * unsupported programme type is refused; an unpublished, changed or contested
 * component keeps the decision pending. Eligibility freezes the exact approved
 * components and never issues an award, transcript or GPA.
 */
export function evaluateAwardEligibility(input: {
  programmeType: string;
  ruleComponents: readonly string[] | null;
  components: readonly EvidenceComponent[];
  citedThresholds?: Readonly<Record<string, number>>;
}): AwardEligibilityVerdict {
  if (!SUPPORTED_PROGRAMME_TYPES.has(input.programmeType)) {
    return {
      outcome: 'refused',
      issuesAward: false,
      reason: 'programme_unavailable',
    };
  }
  if (input.ruleComponents === null) {
    return { outcome: 'refused', issuesAward: false, reason: 'policy_missing' };
  }
  const gaps = evidenceGaps(input.ruleComponents, input.components);
  if (gaps.length > 0) {
    return { outcome: 'pending_prerequisites', issuesAward: false, gaps };
  }
  return {
    outcome: 'eligible',
    issuesAward: false,
    frozenComponents: [...input.ruleComponents],
  };
}

// ------------------------------------------------------ membership transition

export type TransitionVerdict =
  | { outcome: 'apply' }
  | {
      outcome: 'refused';
      reason:
        | 'resource_not_found'
        | 'transition_conflict'
        | 'decider_conflict'
        | 'capacity_exceeded'
        | 'cohort_unavailable';
    };

/**
 * One learner has exactly one effective outcome: a decision applies only
 * against the exact source membership while it is still active. A source that
 * a concurrent promote, repeat, graduation, withdrawal or transfer already
 * closed is a conflict, and the prior period stays as it was closed.
 */
export function evaluateTransitionSource(
  source: { status: string } | null,
): TransitionVerdict {
  if (source === null)
    return { outcome: 'refused', reason: 'resource_not_found' };
  if (source.status !== 'active') {
    return { outcome: 'refused', reason: 'transition_conflict' };
  }
  return { outcome: 'apply' };
}

export type CapacityVerdict =
  { ok: true; remaining: number } | { ok: false; reason: 'capacity_exceeded' };

/** Capacity is counted from authoritative active memberships, never a counter. */
export function evaluateCohortCapacity(input: {
  capacity: number;
  activeMemberships: number;
}): CapacityVerdict {
  if (input.activeMemberships >= input.capacity) {
    return { ok: false, reason: 'capacity_exceeded' };
  }
  return { ok: true, remaining: input.capacity - input.activeMemberships - 1 };
}

/**
 * Debt and library custody are not inputs of a graduation or a transfer: this
 * returns no blocker whatever they hold, and names no alumni artefact
 * (directory entry, communication subscription or perpetual access), which
 * needs a separate eligible-adult opt-in outside this feature.
 */
export function evaluateCompletionSideConditions(_input: {
  unrelatedDebt: boolean;
  libraryCustodyOpen: boolean;
}): { blockers: never[]; alumniArtefacts: never[]; invoices: never[] } {
  return { blockers: [], alumniArtefacts: [], invoices: [] };
}

/** An appeal outcome must come from a principal other than the decider. */
export function evaluateAppealReviewer(input: {
  kind: string;
  reviewerId: string;
  decidedBy: string;
}): { ok: true } | { ok: false; reason: 'appeal_same_reviewer' } {
  if (input.kind === 'appeal_outcome' && input.reviewerId === input.decidedBy) {
    return { ok: false, reason: 'appeal_same_reviewer' };
  }
  return { ok: true };
}

/** Reasons are projected only to the decider, the reviewer and reasons readers. */
export function mayReadDecisionReason(input: {
  viewerId: string;
  decidedBy: string;
  holdsReasonsRead: boolean;
  holdsAppealReview: boolean;
}): boolean {
  return (
    input.viewerId === input.decidedBy ||
    input.holdsReasonsRead ||
    input.holdsAppealReview
  );
}

// ------------------------------------------------------------------ re-entry

/** Closure reasons after which a learner may re-enter (FR-016). */
export const REENTRY_PRIOR_REASONS: ReadonlySet<string> = new Set([
  'withdrawn',
  'graduated',
]);

export const REENTRY_REVALIDATIONS = [
  'identity',
  'school',
  'period',
  'capacity',
  'relationships',
] as const;
export type ReentryRevalidation = (typeof REENTRY_REVALIDATIONS)[number];

export interface ReentryFacts {
  /** A live learner record at this school leaf. */
  learnerLiveAtLeaf: boolean;
  /** The cited prior membership of this learner at this leaf, if any. */
  prior: { status: string; closedReason: string | null } | null;
  hasActiveMembership: boolean;
  cohortPublishedAtLeaf: boolean;
  periodPublishedAtLeaf: boolean;
  capacity: { capacity: number; activeMemberships: number };
  deciderIsLinkedGuardian: boolean;
}

export type ReentryVerdict =
  | {
      outcome: 'create_membership';
      reopensPrior: false;
      inheritedGrants: never[];
      revalidated: Record<ReentryRevalidation, 'passed'>;
    }
  | {
      outcome: 'refused';
      failed: ReentryRevalidation | 'prior';
      reason:
        | 'resource_not_found'
        | 'decider_conflict'
        | 'reentry_prior_invalid'
        | 'transition_conflict'
        | 'cohort_unavailable'
        | 'capacity_exceeded';
    };

/**
 * FR-016: re-entry creates a NEW membership that references the prior one and
 * never reopens it. Identity, school, period, capacity and relationships are
 * each revalidated; no guardian, payer, pickup, consent or source-school grant
 * is inherited (`inheritedGrants` is always empty).
 */
export function evaluateReentry(facts: ReentryFacts): ReentryVerdict {
  const refuse = (
    failed: ReentryRevalidation | 'prior',
    reason: Extract<ReentryVerdict, { outcome: 'refused' }>['reason'],
  ): ReentryVerdict => ({ outcome: 'refused', failed, reason });
  if (!facts.learnerLiveAtLeaf) return refuse('identity', 'resource_not_found');
  if (facts.deciderIsLinkedGuardian) {
    return refuse('relationships', 'decider_conflict');
  }
  if (
    facts.prior === null ||
    facts.prior.status !== 'closed' ||
    !REENTRY_PRIOR_REASONS.has(facts.prior.closedReason ?? '')
  ) {
    return refuse('prior', 'reentry_prior_invalid');
  }
  if (facts.hasActiveMembership) return refuse('prior', 'transition_conflict');
  if (!facts.cohortPublishedAtLeaf)
    return refuse('school', 'cohort_unavailable');
  if (!facts.periodPublishedAtLeaf)
    return refuse('period', 'cohort_unavailable');
  if (!evaluateCohortCapacity(facts.capacity).ok) {
    return refuse('capacity', 'capacity_exceeded');
  }
  return {
    outcome: 'create_membership',
    reopensPrior: false,
    inheritedGrants: [],
    revalidated: REENTRY_REVALIDATION_PASSED,
  };
}

/** The revalidation record returned with every created re-entry. */
export const REENTRY_REVALIDATION_PASSED: Record<
  ReentryRevalidation,
  'passed'
> = {
  identity: 'passed',
  school: 'passed',
  period: 'passed',
  capacity: 'passed',
  relationships: 'passed',
};

// --------------------------------------------------------------------- batch

export type BatchItemOutcome = 'succeeded' | 'failed' | null;
export type BatchStatus =
  'interrupted' | 'completed' | 'completed_with_failures';

/** Batch status derived only from stored item outcomes (no process memory). */
export function batchStatusFrom(
  outcomes: readonly (string | null)[],
): BatchStatus {
  if (outcomes.some((outcome) => outcome === null)) return 'interrupted';
  if (outcomes.some((outcome) => outcome === 'failed')) {
    return 'completed_with_failures';
  }
  return 'completed';
}

export interface BatchItemFacts {
  itemIntentId: string;
  position: number;
  outcome: string | null;
  effectId: string | null;
}

/**
 * FR-010/FR-013: a resume runs exactly the items without a stored outcome, in
 * position order, under their stored `item_intent_id`. Applied and failed
 * items are never run again and nothing is defaulted for the remainder.
 */
export function planBatchResume<T extends BatchItemFacts>(
  items: readonly T[],
): { run: T[]; keep: T[] } {
  const ordered = [...items].sort((a, b) => a.position - b.position);
  return {
    run: ordered.filter((item) => item.outcome === null),
    keep: ordered.filter((item) => item.outcome !== null),
  };
}

/** Mixed outcomes reported per batch; a batch never creates an invoice. */
export function summariseBatch(items: readonly { outcome: string | null }[]) {
  return {
    succeeded: items.filter((item) => item.outcome === 'succeeded').length,
    failed: items.filter((item) => item.outcome === 'failed').length,
    not_applied: items.filter((item) => item.outcome === null).length,
  };
}

export type BatchItemVerdict =
  | { outcome: 'apply' }
  | { outcome: 'skip_already_applied' }
  | {
      outcome: 'fail';
      reasonClass:
        'decision_not_approved' | 'policy_changed' | 'decision_corrected';
    };

/**
 * One batch item applies only a decision that a decider already approved for
 * that learner (the applier cannot approve). A changed policy version or a
 * revoking/amending correction or appeal outcome fails that item alone.
 */
export function evaluateBatchItem(input: {
  itemOutcome: string | null;
  decisionStatus: string | null;
  policyStatus: string | null;
  correctionOutcomes: readonly string[];
}): BatchItemVerdict {
  if (input.itemOutcome !== null) return { outcome: 'skip_already_applied' };
  if (input.decisionStatus !== 'approved') {
    return { outcome: 'fail', reasonClass: 'decision_not_approved' };
  }
  if (
    input.correctionOutcomes.some(
      (outcome) => outcome === 'revoked' || outcome === 'amended',
    )
  ) {
    return { outcome: 'fail', reasonClass: 'decision_corrected' };
  }
  if (input.policyStatus !== 'approved') {
    return { outcome: 'fail', reasonClass: 'policy_changed' };
  }
  return { outcome: 'apply' };
}

// ------------------------------------------------------------ transfer saga

type Edges = Readonly<Record<string, Readonly<Record<string, string>>>>;
export type TransferDirection = 'out' | 'in';

/**
 * External-transfer saga (FR-011): each stage is a distinct, append-only fact
 * and the saga state only moves along these edges. A destination failure may
 * be retried (transfer-out) or compensated; nothing here deletes or rewrites
 * source history. Transfer-in has no edge to `completed`: destination
 * enrolment belongs to BP-ENROLMENT-CREATE-001 and stays unavailable here.
 */
export const TRANSFER_TRANSITIONS: Readonly<Record<TransferDirection, Edges>> =
  {
    out: {
      requested: {
        'source_decision:approve': 'source_approved',
        'source_decision:refuse': 'source_refused',
      },
      source_approved: {
        'destination_decision:approve': 'destination_accepted',
        'destination_decision:refuse': 'destination_rejected',
      },
      destination_accepted: { 'export:issued': 'packet_issued' },
      packet_issued: { 'handover:effective': 'source_closed' },
      source_closed: {
        'handover:destination_enrolled': 'completed',
        'handover:destination_failed': 'destination_failed',
      },
      destination_failed: { 'handover:destination_enrolled': 'completed' },
    },
    in: {
      requested: {
        'source_decision:approve': 'source_approved',
        'source_decision:refuse': 'source_refused',
      },
      source_approved: {
        'admit:staged': 'staged',
        'admit:conflict': 'reconciliation_open',
      },
      staged: {
        'destination_decision:approve': 'destination_accepted',
        'destination_decision:refuse': 'destination_rejected',
      },
      reconciliation_open: {
        'destination_decision:refuse': 'destination_rejected',
      },
      destination_accepted: { 'handover:effective': 'handed_over' },
      handed_over: { 'handover:destination_failed': 'destination_failed' },
    },
  };

/** States from which nothing, not even a compensation, may follow. */
export const TRANSFER_TERMINAL_STATES: ReadonlySet<string> = new Set([
  'completed',
  'compensated',
]);

/** Only this state is a completed transfer. */
export const TRANSFER_COMPLETED_STATE = 'completed';

export function nextTransferState(
  direction: string,
  state: string,
  stage: string,
  outcome: string,
): string | null {
  if (stage === 'compensation') {
    return TRANSFER_TERMINAL_STATES.has(state) ? null : 'compensated';
  }
  const edges = TRANSFER_TRANSITIONS[direction as TransferDirection];
  return edges?.[state]?.[`${stage}:${outcome}`] ?? null;
}

/** A transfer is complete only in `completed`; nothing else may say so. */
export function isTransferCompleted(state: string): boolean {
  return state === TRANSFER_COMPLETED_STATE;
}

/**
 * Destination access exists only after the completed destination enrolment.
 * A request, a pending or refused decision, a staged packet, a handover and a
 * failed or compensated saga grant none; sharing a tenant grants none either.
 */
export function grantsDestinationAccess(state: string): boolean {
  return isTransferCompleted(state);
}

export const TRANSFER_SAGA_STAGES = [
  'request',
  'source_decision',
  'destination_decision',
  'effective_handover',
  'source_closure',
  'destination_enrolment',
] as const;
export type TransferSagaStage = (typeof TRANSFER_SAGA_STAGES)[number];
export type TransferStageStatus =
  'done' | 'pending' | 'failed' | 'refused' | 'compensated';

const done = (count: number): TransferStageStatus[] =>
  TRANSFER_SAGA_STAGES.map((_, index) => (index < count ? 'done' : 'pending'));
const withStatus = (
  count: number,
  status: TransferStageStatus,
): TransferStageStatus[] => {
  const tracker = done(count);
  tracker[count] = status;
  return tracker;
};

const STAGE_TRACKER: Readonly<
  Record<TransferDirection, Readonly<Record<string, TransferStageStatus[]>>>
> = {
  out: {
    requested: done(1),
    source_approved: done(2),
    source_refused: withStatus(1, 'refused'),
    destination_accepted: done(3),
    destination_rejected: withStatus(2, 'refused'),
    packet_issued: done(3),
    source_closed: done(5),
    destination_failed: withStatus(5, 'failed'),
    completed: done(6),
  },
  in: {
    requested: done(1),
    source_approved: done(2),
    source_refused: withStatus(1, 'refused'),
    staged: done(2),
    reconciliation_open: done(2),
    destination_accepted: done(3),
    destination_rejected: withStatus(2, 'refused'),
    handed_over: done(4),
    destination_failed: withStatus(5, 'failed'),
  },
};

/**
 * The six saga stages with their status in a given state, for the stage
 * tracker: pending and failed stages are always visible, and the last stage is
 * `done` only when the saga is `completed`. A compensated saga marks every
 * stage that was not done as `compensated`; done stages keep their history.
 */
export function transferStageTracker(
  direction: string,
  state: string,
  stateBeforeCompensation: string | null = null,
): { stage: TransferSagaStage; status: TransferStageStatus }[] {
  const table = STAGE_TRACKER[direction as TransferDirection] ?? {};
  const base =
    state === 'compensated'
      ? (table[stateBeforeCompensation ?? 'requested'] ?? done(1)).map(
          (status) => (status === 'done' ? 'done' : 'compensated'),
        )
      : (table[state] ?? done(1));
  return TRANSFER_SAGA_STAGES.map((stage, index) => ({
    stage,
    status: base[index],
  }));
}

// ----------------------------------------------------------- handover packet

/** Field keys that can never be part of a handover packet (BP-BLUEPRINT-0207). */
const FORBIDDEN_PACKET_FIELD =
  /balance|debt|invoice|payment|fee|financ|arrear|clinic|medical|health|immuni|conduct|disciplin|sanction|incident|guardian|payer|parent|library|loan|custody|consent|pickup/i;

export function isForbiddenPacketField(field: string): boolean {
  return FORBIDDEN_PACKET_FIELD.test(field);
}

export type HandoverPacketVerdict =
  | { ok: true; fields: string[] }
  | {
      ok: false;
      reason:
        'transfer_recipient_unconfirmed' | 'transfer_packet_field_not_approved';
    };

/**
 * FR-019: a packet is issued only with a recipient confirmation, a recorded
 * basis, a future expiry and the irreversible-download acknowledgement, and
 * only for fields that are approved, resolvable and not financial, clinical,
 * conduct, relationship or library data. Debt and library clearance are not
 * inputs, so they cannot withhold a lawful transfer.
 */
export function evaluateHandoverPacket(input: {
  fields: readonly string[];
  approvedFields: ReadonlySet<string>;
  resolvableFields: ReadonlySet<string>;
  recipientConfirmationRef: string | null;
  basisRef: string | null;
  expiresAt: Date;
  now: Date;
  irreversibleDownloadAcknowledged: boolean;
}): HandoverPacketVerdict {
  const confirmed =
    hasText(input.recipientConfirmationRef) &&
    hasText(input.basisRef) &&
    input.irreversibleDownloadAcknowledged === true &&
    input.expiresAt.getTime() > input.now.getTime();
  if (!confirmed)
    return { ok: false, reason: 'transfer_recipient_unconfirmed' };
  const allowed =
    input.fields.length > 0 &&
    input.fields.every(
      (field) =>
        input.approvedFields.has(field) &&
        input.resolvableFields.has(field) &&
        !isForbiddenPacketField(field),
    );
  if (!allowed) {
    return { ok: false, reason: 'transfer_packet_field_not_approved' };
  }
  return { ok: true, fields: [...input.fields] };
}

export const HANDOVER_DOWNLOAD_WARNING =
  'Once downloaded by the recipient, this packet cannot be recalled.';

// --------------------------------------------------------------- transfer-in

/** The only keys a staged external record may carry. */
export const TRANSFER_IN_PACKET_FIELDS = [
  'full_name',
  'date_of_birth',
  'external_learner_ref',
] as const;

/** NFC, case-folded, whitespace-collapsed name used only to detect a possible duplicate. */
export function normalizeLearnerName(value: string): string {
  return value
    .normalize('NFC')
    .toLocaleLowerCase('und')
    .replace(/\s+/g, ' ')
    .trim();
}

export type TransferInVerdict =
  | { outcome: 'staged'; createsLearner: false; merges: false }
  | { outcome: 'conflict'; createsLearner: false; merges: false }
  | { outcome: 'refused'; unmappedKeys: string[] };

/**
 * FR-018: an external record is untrusted. Any key outside the minimum packet
 * is refused (never stored); a possible duplicate identity opens a
 * reconciliation case and is never merged; staging creates no local learner,
 * relationship or access.
 */
export function evaluateTransferInPacket(input: {
  packetKeys: readonly string[];
  possibleDuplicate: boolean;
}): TransferInVerdict {
  const allowed: readonly string[] = TRANSFER_IN_PACKET_FIELDS;
  const unmappedKeys = input.packetKeys.filter((key) => !allowed.includes(key));
  if (unmappedKeys.length > 0) return { outcome: 'refused', unmappedKeys };
  return {
    outcome: input.possibleDuplicate ? 'conflict' : 'staged',
    createsLearner: false,
    merges: false,
  };
}

// --------------------------------------------------------------------- audit

const OPAQUE_VALUE =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[A-Za-z0-9][A-Za-z0-9._:/-]{0,199})$/;

/**
 * FR-004: lists every audit fact that is not an opaque identifier, a closed
 * vocabulary value, a number, a boolean or null. An empty list is the only
 * passing answer (no reason text, name or payload in an audit fact).
 */
export function findNonOpaqueAuditFacts(
  facts: Readonly<Record<string, unknown>>,
): string[] {
  return Object.entries(facts)
    .filter(([, value]) => {
      if (value === null) return false;
      if (typeof value === 'number' || typeof value === 'boolean') return false;
      return typeof value !== 'string' || !OPAQUE_VALUE.test(value);
    })
    .map(([key]) => key);
}
