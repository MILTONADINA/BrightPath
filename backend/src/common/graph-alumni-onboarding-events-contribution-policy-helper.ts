/**
 * BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION D2 - pure policy helper (no I/O).
 *
 * Verdict functions for feature 48: private eligibility and invitation
 * (FR-001/FR-002), identity binding (FR-003), field-by-field publication
 * (FR-004), restricted-fund allocation headroom (FR-005/FR-006), the
 * non-financial service lifecycle (FR-007), event publication and invitation
 * dispatch (FR-008), the separation of participation from every disclosure
 * authority (FR-009), check-in evidence (FR-010), attendance decisions
 * (FR-011), media publication (FR-012), feedback (FR-013) and thank-you
 * author/dispatcher separation (FR-014).
 *
 * Deliberately has NO Prisma, Nest or clock access (callers pass values). It
 * grants no authority by itself: operation helpers gather tenant- and
 * school-scoped facts and ask this module for the verdict. Refusals carry a
 * registered code and never an identifier of the person concerned.
 */
import { ErrorCode } from './errors/error-codes';
import type { AlumniOecCapability } from './capabilities/alumni-onboarding-events-contribution.capabilities';

export type Verdict<T = undefined> =
  | ({ ok: true } & (T extends undefined ? object : { value: T }))
  | { ok: false; code: ErrorCode; signal?: AlumniOecSignal };

export type AlumniOecSignal =
  | 'alumni_invitation_denied'
  | 'contribution_indeterminate_age'
  | 'event_media_denied'
  | 'alumni_identity_conflict'
  | 'purpose_grant_missing'
  | 'field_disclosure_denied';

const deny = (code: ErrorCode, signal?: AlumniOecSignal) =>
  ({ ok: false, code, ...(signal ? { signal } : {}) }) as const;
const allow = { ok: true } as const;

export function hasCapability(
  held: ReadonlySet<AlumniOecCapability>,
  needed: AlumniOecCapability,
): boolean {
  return held.has(needed);
}

// ---------------------------------------------------------------- onboarding

export const ELIGIBILITY_STATES = [
  'ELIGIBLE',
  'INVITED',
  'DECLINED',
  'EXPIRED',
  'BOUNCED',
  'WITHDRAWN',
  'BOUND',
] as const;
export type EligibilityState = (typeof ELIGIBILITY_STATES)[number];

/** Approved invitation expiry and issue bounds (OWNER-IDENTITY-001). */
export const INVITATION_EXPIRY_SECONDS = 259_200;
export const INVITATION_ISSUE_LIMIT = 3;
export const INVITATION_ISSUE_WINDOW_SECONDS = 3_600;
export const INVITATION_CLAIM_ATTEMPTS = 3;

export function eligibilityVerdict(facts: {
  awardPublished: boolean;
  purposeRef: string | null;
  legalBasisRef: string | null;
}): Verdict {
  if (!facts.awardPublished) return deny(ErrorCode.RESOURCE_NOT_FOUND);
  if (!facts.purposeRef || !facts.legalBasisRef) {
    return deny(ErrorCode.ALUMNI_ELIGIBILITY_PURPOSE_MISSING);
  }
  return allow;
}

export function invitationIssueVerdict(facts: {
  eligibilityState: EligibilityState;
  destinationVerified: boolean;
  channelConsented: boolean;
  issuedInWindow: number;
}): Verdict {
  // Re-issue after expiry or bounce is allowed once eligibility is re-verified.
  if (!['ELIGIBLE', 'EXPIRED', 'BOUNCED'].includes(facts.eligibilityState)) {
    return deny(ErrorCode.ALUMNI_VERSION_STALE, 'alumni_invitation_denied');
  }
  // An unverified destination learns nothing: no invitation is created.
  if (!facts.destinationVerified || !facts.channelConsented) {
    return deny(
      ErrorCode.ALUMNI_INVITATION_DESTINATION_UNVERIFIED,
      'alumni_invitation_denied',
    );
  }
  if (facts.issuedInWindow >= INVITATION_ISSUE_LIMIT) {
    return deny(ErrorCode.ALUMNI_INVITATION_RATE_LIMITED);
  }
  return allow;
}

export type InvitationOutcome =
  'DECLINED' | 'EXPIRED' | 'BOUNCED' | 'WITHDRAWN';

/**
 * Decline, expiry, bounce and withdrawal only move the private eligibility
 * state. None creates a searchable profile or touches the academic record.
 */
export function invitationOutcomeTransition(
  current: EligibilityState,
  outcome: InvitationOutcome,
): Verdict<{ next: EligibilityState; createsSearchableProfile: false }> {
  const allowed: Record<InvitationOutcome, EligibilityState[]> = {
    DECLINED: ['INVITED'],
    EXPIRED: ['INVITED'],
    BOUNCED: ['INVITED'],
    WITHDRAWN: ['ELIGIBLE', 'INVITED', 'BOUND'],
  };
  if (!allowed[outcome].includes(current)) {
    return deny(ErrorCode.ALUMNI_VERSION_STALE);
  }
  return {
    ok: true,
    value: { next: outcome, createsSearchableProfile: false },
  };
}

export interface BindingFacts {
  invitationState:
    'ISSUED' | 'ACCEPTED' | 'DECLINED' | 'REVOKED' | 'EXPIRED' | 'BOUNCED';
  expiresAt: Date;
  now: Date;
  claimAttempts: number;
  eligibilityState: EligibilityState;
  /** Ceremony evidence subject equals the eligible graduate's identity. */
  ceremonySubjectMatchesGraduate: boolean;
  /** The principal is already bound to a DIFFERENT graduate. */
  principalBoundToOtherGraduate: boolean;
  /** The graduate is already bound to a DIFFERENT principal. */
  graduateBoundToOtherPrincipal: boolean;
}

export function bindingVerdict(f: BindingFacts): Verdict {
  if (f.invitationState === 'ACCEPTED') {
    return deny(
      ErrorCode.ALUMNI_INVITATION_REPLAYED,
      'alumni_invitation_denied',
    );
  }
  if (
    f.invitationState !== 'ISSUED' ||
    f.now.getTime() >= f.expiresAt.getTime()
  ) {
    return deny(
      ErrorCode.ALUMNI_INVITATION_EXPIRED,
      'alumni_invitation_denied',
    );
  }
  if (f.claimAttempts >= INVITATION_CLAIM_ATTEMPTS) {
    return deny(
      ErrorCode.ALUMNI_INVITATION_RATE_LIMITED,
      'alumni_invitation_denied',
    );
  }
  // Eligibility is re-verified at acceptance: a withdrawn or corrected award
  // does not bind on a stale invitation.
  if (f.eligibilityState !== 'INVITED') {
    return deny(ErrorCode.ALUMNI_BINDING_REFUSED, 'alumni_invitation_denied');
  }
  if (!f.ceremonySubjectMatchesGraduate) {
    return deny(ErrorCode.ALUMNI_BINDING_REFUSED, 'alumni_identity_conflict');
  }
  if (f.principalBoundToOtherGraduate || f.graduateBoundToOtherPrincipal) {
    return deny(ErrorCode.ALUMNI_BINDING_DUPLICATE, 'alumni_identity_conflict');
  }
  return allow;
}

export const ALUMNI_PURPOSES = [
  'COMMUNICATIONS',
  'DIRECTORY',
  'MENTORSHIP',
  'RESEARCH',
  'FUNDRAISING',
] as const;
export type AlumniPurpose = (typeof ALUMNI_PURPOSES)[number];
export const PRIVATE_AUDIENCE = 'PRIVATE';

export function fieldChoiceVerdict(f: {
  field: string;
  catalogueFields: readonly string[];
  audience: string;
  catalogueAudiences: readonly string[];
  suppliedByGraduate: boolean;
}): Verdict<{ effectiveAudience: string; requiresReview: boolean }> {
  if (!f.catalogueFields.includes(f.field) || !f.suppliedByGraduate) {
    return deny(
      ErrorCode.ALUMNI_FIELD_NOT_PERMITTED,
      'field_disclosure_denied',
    );
  }
  if (
    f.audience !== PRIVATE_AUDIENCE &&
    !f.catalogueAudiences.includes(f.audience)
  ) {
    return deny(
      ErrorCode.ALUMNI_FIELD_NOT_PERMITTED,
      'field_disclosure_denied',
    );
  }
  // The choice is recorded; exposure beyond PRIVATE waits for the review
  // transition, so the effective audience stays PRIVATE until then.
  return {
    ok: true,
    value: {
      effectiveAudience: PRIVATE_AUDIENCE,
      requiresReview: f.audience !== PRIVATE_AUDIENCE,
    },
  };
}

export function publicationReviewVerdict(f: {
  reviewerCapabilities: ReadonlySet<AlumniOecCapability>;
  reviewerIsSubject: boolean;
  choiceVersion: number;
  expectedVersion: number;
}): Verdict {
  if (
    !hasCapability(f.reviewerCapabilities, 'alumni.field.publication.review')
  ) {
    return deny(ErrorCode.ALUMNI_CAPABILITY_MISSING, 'field_disclosure_denied');
  }
  if (f.reviewerIsSubject) {
    return deny(ErrorCode.ALUMNI_CAPABILITY_MISSING, 'field_disclosure_denied');
  }
  if (f.choiceVersion !== f.expectedVersion) {
    return deny(ErrorCode.ALUMNI_VERSION_STALE);
  }
  return allow;
}

// ---------------------------------------------------------- fund allocation

export interface SettlementFacts {
  authentic: boolean;
  currency: string;
  settledMinor: bigint;
  refundedMinor: bigint;
}

export interface FundFacts {
  status: 'ACTIVE' | 'CLOSED';
  currency: string;
  purposeRef: string;
  version: number;
}

/** Headroom = settled - refunded - net allocations (corrections included). */
export function allocationHeadroom(
  settlement: SettlementFacts,
  netAllocatedMinor: bigint,
): bigint {
  return settlement.settledMinor - settlement.refundedMinor - netAllocatedMinor;
}

export function allocationVerdict(f: {
  settlement: SettlementFacts | null;
  fund: FundFacts | null;
  netAllocatedMinor: bigint;
  request: {
    currency: string;
    purposeRef: string;
    amountMinor: bigint;
    fundVersion: number;
  };
}): Verdict<{ headroomAfterMinor: bigint }> {
  if (!f.settlement || !f.settlement.authentic) {
    return deny(ErrorCode.FINANCE_SETTLEMENT_NOT_AUTHENTIC);
  }
  if (!f.fund || f.fund.status !== 'ACTIVE') {
    return deny(ErrorCode.FINANCE_FUND_MISMATCH);
  }
  const { request, settlement, fund } = f;
  if (
    request.currency !== fund.currency ||
    request.currency !== settlement.currency ||
    request.purposeRef !== fund.purposeRef
  ) {
    return deny(ErrorCode.FINANCE_FUND_MISMATCH);
  }
  if (request.fundVersion !== fund.version) {
    return deny(ErrorCode.ALUMNI_VERSION_STALE);
  }
  if (request.amountMinor <= 0n) return deny(ErrorCode.FINANCE_FUND_MISMATCH);
  const headroom = allocationHeadroom(settlement, f.netAllocatedMinor);
  // Never clamped: a request above headroom is refused whole.
  if (request.amountMinor > headroom) {
    return deny(ErrorCode.FINANCE_FUND_HEADROOM_EXCEEDED);
  }
  return {
    ok: true,
    value: { headroomAfterMinor: headroom - request.amountMinor },
  };
}

/** A correction is a signed delta linked to the original; it cannot overshoot. */
export function correctionVerdict(f: {
  original: {
    fundId: string;
    amountMinor: bigint;
    netOfCorrectionsMinor: bigint;
  } | null;
  deltaMinor: bigint;
  headroomMinor: bigint;
}): Verdict {
  if (!f.original) return deny(ErrorCode.RESOURCE_NOT_FOUND);
  if (f.deltaMinor === 0n) return deny(ErrorCode.FINANCE_FUND_MISMATCH);
  if (f.original.netOfCorrectionsMinor + f.deltaMinor < 0n) {
    return deny(ErrorCode.FINANCE_FUND_MISMATCH);
  }
  if (f.deltaMinor > f.headroomMinor) {
    return deny(ErrorCode.FINANCE_FUND_HEADROOM_EXCEEDED);
  }
  return allow;
}

export interface AllocationFact {
  id: string;
  fundId: string;
  amountMinor: bigint;
  correctsId: string | null;
}

/**
 * The single ledger projection that BOTH receipts and reports read, so the two
 * can never derive different states. Corrections are attributed to the fund of
 * the allocation they correct (the original restricted purpose stays visible).
 */
export function ledgerProjection(
  facts: readonly AllocationFact[],
): Map<string, bigint> {
  const fundOf = new Map(
    facts.filter((a) => !a.correctsId).map((a) => [a.id, a.fundId]),
  );
  const totals = new Map<string, bigint>();
  for (const fact of facts) {
    const fund = fact.correctsId ? fundOf.get(fact.correctsId) : fact.fundId;
    if (!fund) continue;
    totals.set(fund, (totals.get(fund) ?? 0n) + fact.amountMinor);
  }
  return totals;
}

// --------------------------------------------------- non-financial lifecycle

export function serviceAcceptVerdict(f: {
  actorCapabilities: ReadonlySet<AlumniOecCapability>;
  actorIsOfferingAlumnus: boolean;
  familyState: string;
  offerVersion: number;
  expectedOfferVersion: number;
  alreadyAccepted: boolean;
}): Verdict {
  if (!hasCapability(f.actorCapabilities, 'alumni.contribution.accept')) {
    return deny(ErrorCode.ALUMNI_CAPABILITY_MISSING);
  }
  // O-16-2: no self-acceptance; a conflicted step needs a second principal.
  if (f.actorIsOfferingAlumnus) {
    return deny(ErrorCode.ALUMNI_CONTRIBUTION_ACTOR_CONFLICTED);
  }
  if (
    f.familyState !== 'OFFERED' ||
    f.alreadyAccepted ||
    f.offerVersion !== f.expectedOfferVersion
  ) {
    return deny(ErrorCode.ALUMNI_VERSION_STALE);
  }
  return allow;
}

export function serviceScheduleVerdict(f: {
  actorCapabilities: ReadonlySet<AlumniOecCapability>;
  hasAcceptance: boolean;
  familyState: string;
}): Verdict {
  if (!hasCapability(f.actorCapabilities, 'alumni.contribution.schedule')) {
    return deny(ErrorCode.ALUMNI_CAPABILITY_MISSING);
  }
  if (!f.hasAcceptance || f.familyState !== 'OFFERED') {
    return deny(ErrorCode.ALUMNI_VERSION_STALE);
  }
  return allow;
}

export type ServiceEvidenceOutcome = 'PERFORMED' | 'MISSED' | 'UNPROVED';

export function serviceCompletionVerdict(f: {
  actorCapabilities: ReadonlySet<AlumniOecCapability>;
  actorIsOfferingAlumnus: boolean;
  familyState: string;
  outcome: ServiceEvidenceOutcome;
  evidenceRef: string | null;
}): Verdict<{ nextState: 'COMPLETED_EVIDENCED' | 'SCHEDULED' }> {
  if (!hasCapability(f.actorCapabilities, 'alumni.contribution.verify')) {
    return deny(ErrorCode.ALUMNI_CAPABILITY_MISSING);
  }
  if (f.actorIsOfferingAlumnus) {
    return deny(ErrorCode.ALUMNI_CONTRIBUTION_ACTOR_CONFLICTED);
  }
  if (f.familyState !== 'SCHEDULED')
    return deny(ErrorCode.ALUMNI_VERSION_STALE);
  if (!f.evidenceRef)
    return deny(ErrorCode.ALUMNI_CONTRIBUTION_EVIDENCE_REQUIRED);
  // Missed or unproved performance is retained and stays incomplete.
  return {
    ok: true,
    value: {
      nextState:
        f.outcome === 'PERFORMED' ? 'COMPLETED_EVIDENCED' : 'SCHEDULED',
    },
  };
}

/** Signal contribution_indeterminate_age: seconds since scheduling, else null. */
export function contributionIndeterminateAgeSeconds(
  familyState: string,
  scheduledAt: Date | null,
  now: Date,
): number | null {
  if (familyState !== 'SCHEDULED' || !scheduledAt) return null;
  return Math.max(
    0,
    Math.floor((now.getTime() - scheduledAt.getTime()) / 1000),
  );
}

// ------------------------------------------------------ event publication

export interface EventVersionFacts {
  version: number;
  state: string;
  audienceRuleVersionId: string | null;
  windowStart: Date | null;
  windowEnd: Date | null;
  capacity: number | null;
  providerSessionRef: string | null;
}

export function eventPublishVerdict(f: {
  actorCapabilities: ReadonlySet<AlumniOecCapability>;
  version: EventVersionFacts | null;
  requestedVersion: number;
  derivedAudienceSize: number | null;
  providerAdmitted: boolean;
}): Verdict {
  if (!hasCapability(f.actorCapabilities, 'alumni.event.publish')) {
    return deny(ErrorCode.ALUMNI_CAPABILITY_MISSING);
  }
  const v = f.version;
  if (!v) return deny(ErrorCode.RESOURCE_NOT_FOUND);
  if (v.version !== f.requestedVersion)
    return deny(ErrorCode.ALUMNI_VERSION_STALE);
  if (
    !v.audienceRuleVersionId ||
    f.derivedAudienceSize === null ||
    !v.windowStart ||
    !v.windowEnd ||
    v.windowEnd.getTime() <= v.windowStart.getTime() ||
    v.capacity === null ||
    v.capacity <= 0
  ) {
    return deny(ErrorCode.ALUMNI_EVENT_PUBLICATION_INVALID);
  }
  if (v.providerSessionRef && !f.providerAdmitted) {
    return deny(ErrorCode.ALUMNI_PROVIDER_UNADMITTED);
  }
  return allow;
}

/** Per-recipient consent is re-checked at dispatch, never at queue time. */
export function invitationDispatchVerdict(f: {
  recipientInDerivedAudience: boolean;
  communicationConsentCurrent: boolean;
}): Verdict {
  if (!f.recipientInDerivedAudience || !f.communicationConsentCurrent) {
    return deny(ErrorCode.ALUMNI_CONSENT_MISSING, 'alumni_invitation_denied');
  }
  return allow;
}

// --------------------------------------------- participation and attendance

export interface DerivedDisclosurePermissions {
  media: false;
  feedback: false;
  messaging: false;
}

/**
 * FR-009: registration, check-in and attendance facts derive NO disclosure
 * permission. Every disclosure needs its own capability and grant.
 */
export function permissionsFromParticipation(): DerivedDisclosurePermissions {
  return { media: false, feedback: false, messaging: false };
}

export function checkInVerdict(f: {
  operatorCapabilities: ReadonlySet<AlumniOecCapability>;
  eventMatches: boolean;
  versionMatches: boolean;
  participantRegistered: boolean;
}): Verdict {
  if (!hasCapability(f.operatorCapabilities, 'alumni.event.operate')) {
    return deny(ErrorCode.ALUMNI_CAPABILITY_MISSING);
  }
  if (!f.eventMatches || !f.participantRegistered) {
    return deny(ErrorCode.RESOURCE_NOT_FOUND);
  }
  if (!f.versionMatches) return deny(ErrorCode.ALUMNI_VERSION_STALE);
  return allow;
}

export type AttendanceOutcome = 'PRESENT' | 'ABSENT';

export function attendanceVerdict(f: {
  deciderCapabilities: ReadonlySet<AlumniOecCapability>;
  evidenceForParticipant: number;
  eventVersionMatches: boolean;
  currentDecisionVersion: number;
  expectedDecisionVersion: number;
  reason: string;
}): Verdict {
  if (!hasCapability(f.deciderCapabilities, 'alumni.event.attendance')) {
    return deny(ErrorCode.ALUMNI_CAPABILITY_MISSING);
  }
  if (!f.eventVersionMatches) return deny(ErrorCode.ALUMNI_VERSION_STALE);
  // Registration alone never marks present or no-show.
  if (f.evidenceForParticipant === 0) {
    return deny(ErrorCode.ALUMNI_EVENT_EVIDENCE_REQUIRED);
  }
  if (!f.reason.trim()) return deny(ErrorCode.ALUMNI_EVENT_EVIDENCE_REQUIRED);
  if (f.currentDecisionVersion !== f.expectedDecisionVersion) {
    return deny(ErrorCode.ALUMNI_VERSION_STALE);
  }
  return allow;
}

// ----------------------------------------------------- media, feedback, thanks

export function mediaPublishVerdict(f: {
  actorCapabilities: ReadonlySet<AlumniOecCapability>;
  actorIsDraftPublisher: boolean;
  draftAudience: string;
  requestedAudience: string;
  draftVersion: number;
  requestedVersion: number;
  subjectsWithoutCurrentConsent: number;
}): Verdict {
  if (!hasCapability(f.actorCapabilities, 'alumni.event.media.publish')) {
    return deny(ErrorCode.ALUMNI_CAPABILITY_MISSING, 'event_media_denied');
  }
  if (!f.actorIsDraftPublisher || f.draftAudience !== f.requestedAudience) {
    return deny(ErrorCode.ALUMNI_VERSION_STALE, 'event_media_denied');
  }
  if (f.draftVersion !== f.requestedVersion) {
    return deny(ErrorCode.ALUMNI_VERSION_STALE, 'event_media_denied');
  }
  if (f.subjectsWithoutCurrentConsent > 0) {
    return deny(ErrorCode.ALUMNI_CONSENT_MISSING, 'event_media_denied');
  }
  return allow;
}

export function feedbackVerdict(f: {
  grant: {
    eventId: string;
    participantId: string;
    purpose: string;
    withdrawnAt: Date | null;
  } | null;
  eventId: string;
  participantId: string;
  alreadyResponded: boolean;
}): Verdict {
  const g = f.grant;
  // Attendance never substitutes for the exact grant.
  if (
    !g ||
    g.eventId !== f.eventId ||
    g.participantId !== f.participantId ||
    g.purpose !== 'EVENT_FEEDBACK' ||
    g.withdrawnAt !== null
  ) {
    return deny(ErrorCode.ALUMNI_CONSENT_MISSING, 'purpose_grant_missing');
  }
  if (f.alreadyResponded) return deny(ErrorCode.ALUMNI_INTENT_REUSED);
  return allow;
}

export function thanksComposeVerdict(f: {
  authorCapabilities: ReadonlySet<AlumniOecCapability>;
  recipientEligible: boolean;
}): Verdict {
  if (!hasCapability(f.authorCapabilities, 'alumni.event.thanks.author')) {
    return deny(ErrorCode.ALUMNI_CAPABILITY_MISSING);
  }
  if (!f.recipientEligible) return deny(ErrorCode.ALUMNI_CONSENT_MISSING);
  return allow;
}

export function thanksDispatchVerdict(f: {
  dispatcherCapabilities: ReadonlySet<AlumniOecCapability>;
  dispatcherId: string;
  authorId: string;
  authorStillAuthorized: boolean;
  composedRecipientId: string;
  derivedRecipientId: string | null;
  composedPurposeApprovalId: string;
  currentPurposeApprovalId: string | null;
  consentCurrent: boolean;
}): Verdict {
  if (
    !hasCapability(f.dispatcherCapabilities, 'alumni.event.thanks.dispatch')
  ) {
    return deny(ErrorCode.ALUMNI_CAPABILITY_MISSING);
  }
  // Separation of duties (O-16-2): the author never dispatches its own text.
  if (f.dispatcherId === f.authorId) {
    return deny(ErrorCode.ALUMNI_EVENT_SEPARATION_REQUIRED);
  }
  if (
    !f.authorStillAuthorized ||
    f.derivedRecipientId !== f.composedRecipientId ||
    f.currentPurposeApprovalId !== f.composedPurposeApprovalId
  ) {
    return deny(ErrorCode.ALUMNI_VERSION_STALE);
  }
  if (!f.consentCurrent) return deny(ErrorCode.ALUMNI_CONSENT_MISSING);
  return allow;
}
