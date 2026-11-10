/**
 * BPA-RECRUITMENT D2 - pure policy verdicts for recruitment, human decisions,
 * offers and hiring conversion.
 *
 * Deliberately has NO I/O: no Prisma, no Nest, no clock (callers pass every
 * version, digest and authority fact). Services gather tenant- and
 * school-scoped facts and ask this module for the verdict; this module never
 * ranks, recommends, infers a trait or commits a decision by calculation.
 *
 * Spec: features/feature-32-recruitment.md (FR-001..FR-018). Error codes are
 * registered in backend/src/common/errors/error-codes.ts (RECRUITMENT.*).
 */

// ----------------------------------------------------------------- reasons

export const RECRUITMENT_REFUSAL = {
  REQUISITION_INCOMPLETE: 'RECRUITMENT.REQUISITION.INCOMPLETE',
  REQUISITION_STALE: 'RECRUITMENT.REQUISITION.STALE_DRAFT',
  REQUISITION_SCOPE: 'RECRUITMENT.REQUISITION.SCOPE_MISMATCH',
  REQUISITION_NOT_PUBLISHED: 'RECRUITMENT.REQUISITION.NOT_PUBLISHED',
  REQUISITION_NOT_DRAFT: 'RECRUITMENT.REQUISITION.NOT_DRAFT',
  REQUISITION_NOT_AUTHORIZED: 'RECRUITMENT.REQUISITION.NOT_AUTHORIZED',
  REQUISITION_ACTOR_CONFLICTED: 'RECRUITMENT.REQUISITION.ACTOR_CONFLICTED',
  REQUISITION_POLICY_NOT_CONFIGURED:
    'RECRUITMENT.REQUISITION.POLICY_NOT_CONFIGURED',
  INTENT_CONFLICT: 'RECRUITMENT.INTENT.CONFLICT',
  POLICY_INCOMPLETE: 'RECRUITMENT.POLICY.INCOMPLETE',
  POLICY_NOT_DRAFT: 'RECRUITMENT.POLICY.NOT_DRAFT',
  POLICY_NOT_CONFIGURED: 'RECRUITMENT.POLICY.NOT_CONFIGURED',
  APPLICATION_VERSION_CONFLICT: 'RECRUITMENT.APPLICATION.VERSION_CONFLICT',
  APPLICATION_WITHDRAWN: 'RECRUITMENT.APPLICATION.WITHDRAWN',
  CHECK_BASIS_REQUIRED: 'RECRUITMENT.CHECK.BASIS_REQUIRED',
  CHECK_STATE_CONFLICT: 'RECRUITMENT.CHECK.STATE_CONFLICT',
  APPLICATION_FIELD_NOT_PERMITTED:
    'RECRUITMENT.APPLICATION.FIELD_NOT_PERMITTED',
  APPLICATION_FILE_NOT_USABLE: 'RECRUITMENT.APPLICATION.FILE_NOT_USABLE',
  APPLICATION_REPLAY_MISMATCH: 'RECRUITMENT.APPLICATION.REPLAY_MISMATCH',
  DECISION_NOT_HUMAN: 'RECRUITMENT.DECISION.NOT_HUMAN',
  DECISION_NOT_AUTHORIZED: 'RECRUITMENT.DECISION.NOT_AUTHORIZED',
  DECISION_REVIEWER_CONFLICTED: 'RECRUITMENT.DECISION.REVIEWER_CONFLICTED',
  DECISION_STALE_EVIDENCE: 'RECRUITMENT.DECISION.STALE_EVIDENCE',
  DECISION_REASONS_REQUIRED: 'RECRUITMENT.DECISION.REASONS_REQUIRED',
  DECISION_CONCURRENT: 'RECRUITMENT.DECISION.CONCURRENT',
  ASSESSMENT_CRITERION_MISMATCH: 'RECRUITMENT.ASSESSMENT.CRITERION_MISMATCH',
  CHECK_NOT_USABLE: 'RECRUITMENT.CHECK.NOT_USABLE',
  OFFER_CONFLICT: 'RECRUITMENT.OFFER.CONFLICT',
  OFFER_NOT_AUTHORIZED: 'RECRUITMENT.OFFER.NOT_AUTHORIZED',
  CONVERSION_NOT_ACCEPTED: 'RECRUITMENT.CONVERSION.NOT_ACCEPTED',
  CONVERSION_APPROVER_NOT_AUTHORIZED:
    'RECRUITMENT.CONVERSION.APPROVER_NOT_AUTHORIZED',
} as const;

export type RecruitmentRefusal =
  (typeof RECRUITMENT_REFUSAL)[keyof typeof RECRUITMENT_REFUSAL];

export type Verdict =
  { ok: true } | { ok: false; reason: RecruitmentRefusal; detail?: string[] };

// -------------------------------------------------------- requisitions (FR-007..010)

export interface RequisitionDraft {
  purpose?: string | null;
  essential_criteria?: string[] | null;
  location?: string | null;
  terms_ref?: string | null;
  compensation_min?: string | null;
  compensation_max?: string | null;
  currency?: string | null;
  reviewer_ids?: string[] | null;
  conflict_declarations?: string[] | null;
  outreach_channels?: string[] | null;
}

const DECIMAL_PATTERN = /^(0|[1-9]\d{0,15})(\.\d{1,4})?$/;
const CURRENCY_PATTERN = /^[A-Z]{3}$/;

/** Scales a validated decimal string to an integer at 4 places (no floats). */
function scaledDecimal(value: string): bigint {
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole + fraction.padEnd(4, '0'));
}

/** Compares two validated decimal strings exactly: -1, 0 or 1. */
export function compareDecimalStrings(a: string, b: string): number {
  const x = scaledDecimal(a);
  const y = scaledDecimal(b);
  if (x === y) return 0;
  return x < y ? -1 : 1;
}

function isBlank(value: string | null | undefined): boolean {
  return value === null || value === undefined || value.trim().length === 0;
}

/**
 * FR-007: every required part of a requisition must be present and current.
 * Returns the missing or invalid parts; an empty list means complete.
 */
export function requisitionMissingParts(draft: RequisitionDraft): string[] {
  const missing: string[] = [];
  if (isBlank(draft.purpose)) missing.push('purpose');
  if (!draft.essential_criteria || draft.essential_criteria.length === 0) {
    missing.push('essential_criteria');
  }
  if (isBlank(draft.location)) missing.push('location');
  if (isBlank(draft.terms_ref)) missing.push('terms_ref');
  if (!draft.reviewer_ids || draft.reviewer_ids.length === 0) {
    missing.push('reviewer_ids');
  }
  if (!draft.conflict_declarations) missing.push('conflict_declarations');
  // An empty list is not an approved outreach choice: it is incomplete.
  if (!draft.outreach_channels || draft.outreach_channels.length === 0) {
    missing.push('outreach_channels');
  }
  if (!draft.currency || !CURRENCY_PATTERN.test(draft.currency)) {
    missing.push('currency');
  }
  const min = draft.compensation_min ?? null;
  const max = draft.compensation_max ?? null;
  if (min === null || !DECIMAL_PATTERN.test(min))
    missing.push('compensation_min');
  if (max === null || !DECIMAL_PATTERN.test(max))
    missing.push('compensation_max');
  if (
    missing.length === 0 &&
    compareDecimalStrings(min as string, max as string) > 0
  ) {
    missing.push('compensation_range');
  }
  return missing;
}

export interface PublicationFacts {
  draft: RequisitionDraft;
  requisitionTenantId: string;
  requisitionOrganizationId: string;
  actorTenantId: string;
  actorOrganizationId: string;
  actorHasPublishCapability: boolean;
  actorConflicted: boolean;
  /** Version the actor reviewed, and the version currently in the draft. */
  reviewedVersion: number;
  currentVersion: number;
  /** Approved job, employment and outreach policy version, if any. */
  approvedPolicyVersion: number | null;
  currentPolicyVersion: number;
}

/**
 * FR-008/FR-009: publication is refused before any write unless the actor is
 * authorized in the exact school scope, not conflicted, reviewed the current
 * draft under the current policy and the draft is complete.
 */
export function evaluatePublication(facts: PublicationFacts): Verdict {
  if (
    facts.requisitionTenantId !== facts.actorTenantId ||
    facts.requisitionOrganizationId !== facts.actorOrganizationId
  ) {
    return { ok: false, reason: RECRUITMENT_REFUSAL.REQUISITION_SCOPE };
  }
  if (!facts.actorHasPublishCapability) {
    return {
      ok: false,
      reason: RECRUITMENT_REFUSAL.REQUISITION_NOT_AUTHORIZED,
    };
  }
  if (facts.actorConflicted) {
    return {
      ok: false,
      reason: RECRUITMENT_REFUSAL.REQUISITION_ACTOR_CONFLICTED,
    };
  }
  if (
    facts.reviewedVersion !== facts.currentVersion ||
    facts.approvedPolicyVersion !== facts.currentPolicyVersion
  ) {
    return { ok: false, reason: RECRUITMENT_REFUSAL.REQUISITION_STALE };
  }
  const missing = requisitionMissingParts(facts.draft);
  if (missing.length > 0) {
    return {
      ok: false,
      reason: RECRUITMENT_REFUSAL.REQUISITION_INCOMPLETE,
      detail: missing,
    };
  }
  return { ok: true };
}

/** FR-009: an edit invalidates any review of an earlier draft version. */
export function reviewRemainsValid(
  reviewedVersion: number,
  currentVersion: number,
): boolean {
  return reviewedVersion === currentVersion;
}

/**
 * FR-010: supersession retains the prior version and only moves the publication
 * pointer. It never submits applications, decides applicants or dispatches
 * outreach; those are separate, separately authorized operations.
 */
export const SUPERSESSION_SIDE_EFFECTS = {
  submitsApplications: false,
  decidesApplicants: false,
  dispatchesOutreach: false,
} as const;

export function supersedeRequisition(prior: {
  version: number;
  status: string;
}): Verdict & { nextVersion?: number; priorStatus?: string } {
  if (prior.status !== 'published') {
    return { ok: false, reason: RECRUITMENT_REFUSAL.REQUISITION_NOT_PUBLISHED };
  }
  return {
    ok: true,
    nextVersion: prior.version + 1,
    priorStatus: 'superseded',
  };
}

// ---------------------------------------------- application intake (FR-011..014)

/**
 * Allowlisted application fields for the minimum accessible application. Any
 * other key is refused; the list is a minimisation boundary, not a suggestion.
 */
export const APPLICATION_FIELD_ALLOWLIST: readonly string[] = [
  'full_name',
  'contact_email',
  'contact_phone',
  'employment_history',
  'qualifications',
  'availability',
  'cv_file_ref',
];

/**
 * Protected characteristics, family status, health or disability, photograph,
 * religion, ethnicity, age, social-media activity, credit and criminal history
 * and their proxies. Named here so the refusal reason is specific.
 */
export const PROTECTED_FIELD_KEYS: readonly string[] = [
  'race',
  'ethnicity',
  'religion',
  'religious_belief',
  'disability',
  'health',
  'pregnancy',
  'family_status',
  'marital_status',
  'date_of_birth',
  'age',
  'photo',
  'photograph',
  'social_media',
  'credit_history',
  'criminal_record',
  'sexual_orientation',
  'gender',
  'political_affiliation',
  'trade_union',
];

function normalizeFieldKey(key: string): string {
  return key
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_');
}

export interface FieldScreen {
  accepted: Record<string, unknown>;
  rejected: string[];
}

/**
 * FR-011 / SC-002: keeps only allowlisted fields. Protected, proxy and unknown
 * keys are rejected; the caller persists nothing when any are rejected.
 */
export function screenApplicationFields(
  fields: Record<string, unknown>,
): FieldScreen & { verdict: Verdict } {
  const accepted: Record<string, unknown> = {};
  const rejected: string[] = [];
  for (const [key, value] of Object.entries(fields)) {
    const normalized = normalizeFieldKey(key);
    if (!APPLICATION_FIELD_ALLOWLIST.includes(normalized)) {
      rejected.push(key);
      continue;
    }
    accepted[normalized] = value;
  }
  const verdict: Verdict =
    rejected.length === 0
      ? { ok: true }
      : {
          ok: false,
          reason: RECRUITMENT_REFUSAL.APPLICATION_FIELD_NOT_PERMITTED,
          detail: rejected.map(() => 'field_not_permitted'),
        };
  return { accepted, rejected, verdict };
}

export interface PriorSubmission {
  intentId: string;
  digest: string;
  applicationId: string;
}

export type SubmissionDecision =
  | { kind: 'create'; duplicateReviewFlag: boolean }
  | { kind: 'replay'; applicationId: string }
  | { kind: 'mismatch'; reason: RecruitmentRefusal };

/**
 * FR-012: one durable identity per intent. A matching intent and digest replays
 * the same application; a reused intent with a different digest is refused.
 * Matching contacts never merge people: a contact match only raises a
 * duplicate-review flag for a human.
 */
export function decideSubmission(input: {
  intentId: string;
  digest: string;
  prior: PriorSubmission[];
  contactMatchCount: number;
}): SubmissionDecision {
  const sameIntent = input.prior.find((p) => p.intentId === input.intentId);
  if (sameIntent) {
    if (sameIntent.digest === input.digest) {
      return { kind: 'replay', applicationId: sameIntent.applicationId };
    }
    return {
      kind: 'mismatch',
      reason: RECRUITMENT_REFUSAL.APPLICATION_REPLAY_MISMATCH,
    };
  }
  return { kind: 'create', duplicateReviewFlag: input.contactMatchCount > 0 };
}

/** FR-014: submission creates no learner, account, employee, offer, payee, role or message. */
export const SUBMISSION_SIDE_EFFECTS = {
  learnerAdmissions: 0,
  accounts: 0,
  employees: 0,
  offers: 0,
  payees: 0,
  roleGrants: 0,
  messages: 0,
} as const;

/** FR-013: a file reference is usable only when currently authorized and usable. */
export function fileReferenceUsable(ref: {
  authorized: boolean;
  status: string;
}): Verdict {
  if (ref.authorized && ref.status === 'usable') return { ok: true };
  return { ok: false, reason: RECRUITMENT_REFUSAL.APPLICATION_FILE_NOT_USABLE };
}

/** FR-013: a correction appends a version; it never rewrites the prior one. */
export function appendCorrectionVersion(current: { version: number }): {
  version: number;
  parentVersion: number;
} {
  return { version: current.version + 1, parentVersion: current.version };
}

// ----------------------------------------------- assessments and checks (FR-005/006)

export interface AssessmentInput {
  criterionVersion: number;
  approvedCriterionVersion: number;
  scores: Record<string, number>;
  notes: string | null;
  accommodationNote: string | null;
}

/** FR-005: every interviewer scores against the same approved criterion version. */
export function evaluateAssessment(input: AssessmentInput): Verdict & {
  scorecard?: { criterion_version: number; scores: Record<string, number> };
  minimisedNotes?: string | null;
  accommodations?: string | null;
} {
  if (input.criterionVersion !== input.approvedCriterionVersion) {
    return {
      ok: false,
      reason: RECRUITMENT_REFUSAL.ASSESSMENT_CRITERION_MISMATCH,
    };
  }
  // Accommodations are kept out of the scorecard and the notes; they are
  // returned separately so the audience split is structural.
  return {
    ok: true,
    scorecard: {
      criterion_version: input.criterionVersion,
      scores: { ...input.scores },
    },
    minimisedNotes: input.notes,
    accommodations: input.accommodationNote,
  };
}

export interface BackgroundCheckFact {
  basis: 'consent' | 'legal_basis' | null;
  verifiedSource: boolean;
  relevanceRecorded: boolean;
  disputeState: 'none' | 'open' | 'upheld' | 'resolved_allowed';
}

/**
 * FR-006: a check informs a decision only with a basis, a verified source,
 * recorded relevance and no open or upheld dispute.
 */
export function checkUsableForDecision(check: BackgroundCheckFact): Verdict {
  const usable =
    check.basis !== null &&
    check.verifiedSource &&
    check.relevanceRecorded &&
    (check.disputeState === 'none' ||
      check.disputeState === 'resolved_allowed');
  return usable
    ? { ok: true }
    : { ok: false, reason: RECRUITMENT_REFUSAL.CHECK_NOT_USABLE };
}

// ---------------------------------------------------------- decisions (FR-015..018)

export interface DecisionFacts {
  actorIsHuman: boolean;
  actorHasDecideCapability: boolean;
  actorConflicted: boolean;
  applicationVersion: number;
  currentApplicationVersion: number;
  evidenceDigest: string;
  currentEvidenceDigest: string;
  criteriaVersion: number;
  currentCriteriaVersion: number;
  reasons: string[];
  decisionAlreadyRecorded: boolean;
}

/**
 * FR-015..017: only an authorized, conflict-checked human records a decision,
 * against current evidence and criteria, with reasons, and only one decision
 * stands. A calculation or a missing field is never a decision.
 */
export function evaluateDecision(facts: DecisionFacts): Verdict {
  if (!facts.actorIsHuman) {
    return { ok: false, reason: RECRUITMENT_REFUSAL.DECISION_NOT_HUMAN };
  }
  if (!facts.actorHasDecideCapability) {
    return { ok: false, reason: RECRUITMENT_REFUSAL.DECISION_NOT_AUTHORIZED };
  }
  if (facts.actorConflicted) {
    return {
      ok: false,
      reason: RECRUITMENT_REFUSAL.DECISION_REVIEWER_CONFLICTED,
    };
  }
  if (
    facts.applicationVersion !== facts.currentApplicationVersion ||
    facts.evidenceDigest !== facts.currentEvidenceDigest ||
    facts.criteriaVersion !== facts.currentCriteriaVersion
  ) {
    return { ok: false, reason: RECRUITMENT_REFUSAL.DECISION_STALE_EVIDENCE };
  }
  if (facts.reasons.length === 0) {
    return { ok: false, reason: RECRUITMENT_REFUSAL.DECISION_REASONS_REQUIRED };
  }
  if (facts.decisionAlreadyRecorded) {
    return { ok: false, reason: RECRUITMENT_REFUSAL.DECISION_CONCURRENT };
  }
  return { ok: true };
}

/**
 * FR-015: screening reports factual completeness only. It returns no decision,
 * score, rank or recommendation by construction.
 */
export function screenApplicationCompleteness(
  requiredFields: string[],
  submittedFields: Record<string, unknown>,
): { missing: string[]; decision: null } {
  const missing = requiredFields.filter((field) => {
    const value = submittedFields[field];
    return value === undefined || value === null || value === '';
  });
  return { missing, decision: null };
}

/**
 * FR-018: an appeal or correction appends to the record; the original decision
 * and its evidence are retained, never replaced.
 */
export function appealRetainsOriginal(original: {
  decisionId: string;
  evidenceDigest: string;
}): { originalRetained: true; decisionId: string; evidenceDigest: string } {
  return {
    originalRetained: true,
    decisionId: original.decisionId,
    evidenceDigest: original.evidenceDigest,
  };
}

// ----------------------------------------------------- offers and conversion (FR-001..004)

export const OFFER_STATES = [
  'issued',
  'accepted',
  'rejected',
  'withdrawn',
] as const;
export type OfferState = (typeof OFFER_STATES)[number];
export type OfferAction = 'accept' | 'reject' | 'withdraw';

const OFFER_TARGET: Record<OfferAction, OfferState> = {
  accept: 'accepted',
  reject: 'rejected',
  withdraw: 'withdrawn',
};

/**
 * FR-003/FR-004: a compare-and-set transition over the offer version. Exactly
 * one of accept, reject or withdraw can win; a loser sees a typed conflict. A
 * repeat of the winning action with the same intent replays its outcome.
 */
export function transitionOffer(input: {
  state: OfferState;
  version: number;
  expectedVersion: number;
  action: OfferAction;
  winningIntentId: string | null;
  intentId: string;
}): Verdict & {
  nextState?: OfferState;
  nextVersion?: number;
  replay?: boolean;
} {
  const target = OFFER_TARGET[input.action];
  if (input.state === target && input.winningIntentId === input.intentId) {
    return {
      ok: true,
      nextState: input.state,
      nextVersion: input.version,
      replay: true,
    };
  }
  if (input.state !== 'issued' || input.expectedVersion !== input.version) {
    return { ok: false, reason: RECRUITMENT_REFUSAL.OFFER_CONFLICT };
  }
  return {
    ok: true,
    nextState: target,
    nextVersion: input.version + 1,
    replay: false,
  };
}

/**
 * FR-004: a delivery result changes only the delivery record. Terms, the offer
 * state and the accepted version are returned unchanged; "delivered" is claimed
 * only on an accepted provider receipt.
 */
export function applyDeliveryResult(
  offer: { state: OfferState; version: number; termsDigest: string },
  result: { accepted: boolean; receiptId: string | null },
): {
  offer: { state: OfferState; version: number; termsDigest: string };
  delivery: 'delivered' | 'failed';
} {
  const delivered = result.accepted && result.receiptId !== null;
  return {
    offer: { ...offer },
    delivery: delivered ? 'delivered' : 'failed',
  };
}

export interface ConversionFacts {
  offerState: OfferState;
  existingConversion: {
    state: 'completed' | 'abandoned' | 'in_progress';
  } | null;
  approverAuthorized: boolean;
}

export type ConversionPlan =
  | { kind: 'create'; creates: readonly ['employment'] }
  | { kind: 'reuse_completed' }
  | { kind: 'resume'; creates: readonly ['employment'] }
  | { kind: 'refuse'; reason: RecruitmentRefusal };

/**
 * FR-001/FR-002: conversion creates one employment relationship per accepted
 * offer. A completed conversion is reused, an abandoned one is resumed, and an
 * unauthorized approver is re-validated before anything is written. It creates
 * no role grant and no account; the plan names only the employment.
 */
export function planConversion(facts: ConversionFacts): ConversionPlan {
  if (facts.existingConversion?.state === 'completed') {
    return { kind: 'reuse_completed' };
  }
  if (facts.offerState !== 'accepted') {
    return {
      kind: 'refuse',
      reason: RECRUITMENT_REFUSAL.CONVERSION_NOT_ACCEPTED,
    };
  }
  if (!facts.approverAuthorized) {
    return {
      kind: 'refuse',
      reason: RECRUITMENT_REFUSAL.CONVERSION_APPROVER_NOT_AUTHORIZED,
    };
  }
  if (
    facts.existingConversion?.state === 'abandoned' ||
    facts.existingConversion?.state === 'in_progress'
  ) {
    return { kind: 'resume', creates: ['employment'] };
  }
  return { kind: 'create', creates: ['employment'] };
}

/** FR-002: hiring or conversion grants no access; grants stay with feature 30. */
export const CONVERSION_SIDE_EFFECTS = {
  roleGrants: 0,
  sessions: 0,
  accounts: 0,
  payees: 0,
} as const;
