/**
 * BP-UX-JOURNEY-PACKAGE-001 (feature 41 FR-001, FR-002).
 *
 * Pure verdict: may this journey package authorize UI implementation? A
 * package missing actor context, a wireflow, a degraded/error/indeterminate
 * state or a measurable success/recovery criterion is refused and every
 * missing element is named. A generated wireframe or a prototype is never a
 * package and never counts as evidence. Material decisions are approved by the
 * accountable product owner and the applicable legal, privacy, security and
 * accessibility owners; UX and engineering keep traceability but never
 * self-approve product authority (BLUEPRINT.md 13.10).
 *
 * No I/O, no clock: callers pass the facts.
 */

/** UX_SPEC section 3 state families every package must design. */
export const JOURNEY_REQUIRED_STATE_FAMILIES = [
  'normal',
  'adverse',
  'offline',
  'provider',
  'recovery',
] as const;
export type JourneyStateFamily =
  (typeof JOURNEY_REQUIRED_STATE_FAMILIES)[number];

/** The FR-001 named states a package must show explicitly. */
export const JOURNEY_REQUIRED_STATES = [
  'degraded',
  'error',
  'indeterminate',
] as const;

export type JourneyEvidenceKind =
  | 'research_evidence'
  | 'designed_wireframe'
  | 'usability_test'
  | 'production_signal'
  | 'support_evidence'
  | 'generated_wireframe'
  | 'prototype';

/** Evidence kinds that never count toward a package (FR-002). */
export const NON_PACKAGE_EVIDENCE_KINDS: readonly JourneyEvidenceKind[] = [
  'generated_wireframe',
  'prototype',
];

export type JourneyApproverRole =
  | 'product_owner'
  | 'legal'
  | 'privacy'
  | 'security'
  | 'accessibility'
  | 'ux'
  | 'engineering';

/** Roles that keep traceability but cannot approve product authority. */
export const SELF_APPROVAL_ROLES: readonly JourneyApproverRole[] = [
  'ux',
  'engineering',
];

export interface JourneyEvidenceRef {
  id: string;
  kind: JourneyEvidenceKind;
}

export interface JourneyWireframe {
  stateId: string;
  family: JourneyStateFamily;
  evidence: JourneyEvidenceRef;
}

export interface JourneyCriterion {
  id: string;
  kind: 'success' | 'recovery';
  /** A measurable criterion carries a metric and a threshold or target. */
  metric?: string;
  target?: string;
}

export interface JourneyApproval {
  role: JourneyApproverRole;
  approverId: string;
}

export interface JourneyPackage {
  journeyId: string;
  authorId: string;
  actorContext?: {
    actor?: string;
    profileId?: string;
    evidenceIds?: string[];
  };
  wireflowRef?: string;
  wireframes?: JourneyWireframe[];
  criteria?: JourneyCriterion[];
  accessibilityReviewRef?: string;
  localisationReviewRef?: string;
  productionSupportEvidenceRef?: string;
  /** Owner roles whose approval this package's material decisions need. */
  applicableOwnerRoles?: JourneyApproverRole[];
  approvals?: JourneyApproval[];
}

export interface JourneyPackageVerdict {
  authorizesUi: boolean;
  /** Stable, sorted names of every missing element. */
  missing: string[];
  /** The dependent UI task stays blocked and the design is reopened. */
  dependentUiTask: 'unblocked' | 'blocked';
}

function hasText(value: string | undefined | null): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

function countsAsPackageEvidence(evidence: JourneyEvidenceRef | undefined) {
  return (
    !!evidence &&
    hasText(evidence.id) &&
    !NON_PACKAGE_EVIDENCE_KINDS.includes(evidence.kind)
  );
}

function missingActorContext(pkg: JourneyPackage): string[] {
  const ctx = pkg.actorContext;
  const missing: string[] = [];
  if (!ctx || !hasText(ctx.actor)) missing.push('actor_context.actor');
  if (!ctx || !hasText(ctx.profileId)) missing.push('actor_context.profile');
  if (!ctx?.evidenceIds?.some((id) => hasText(id))) {
    missing.push('actor_context.evidence');
  }
  return missing;
}

function missingStates(pkg: JourneyPackage): string[] {
  const designed = (pkg.wireframes ?? []).filter((w) =>
    countsAsPackageEvidence(w.evidence),
  );
  const missing: string[] = [];
  if (designed.length === 0) missing.push('wireframes');
  for (const family of JOURNEY_REQUIRED_STATE_FAMILIES) {
    if (!designed.some((w) => w.family === family)) {
      missing.push(`state_family.${family}`);
    }
  }
  for (const state of JOURNEY_REQUIRED_STATES) {
    if (!designed.some((w) => w.stateId === state)) {
      missing.push(`state.${state}`);
    }
  }
  return missing;
}

function missingCriteria(pkg: JourneyPackage): string[] {
  const measurable = (pkg.criteria ?? []).filter(
    (c) => hasText(c.metric) && hasText(c.target),
  );
  const missing: string[] = [];
  if (!measurable.some((c) => c.kind === 'success')) {
    missing.push('criterion.success');
  }
  if (!measurable.some((c) => c.kind === 'recovery')) {
    missing.push('criterion.recovery');
  }
  return missing;
}

function missingReviews(pkg: JourneyPackage): string[] {
  const missing: string[] = [];
  if (!hasText(pkg.wireflowRef)) missing.push('wireflow');
  if (!hasText(pkg.accessibilityReviewRef)) {
    missing.push('review.accessibility');
  }
  if (!hasText(pkg.localisationReviewRef)) missing.push('review.localisation');
  if (!hasText(pkg.productionSupportEvidenceRef)) {
    missing.push('evidence.production_support');
  }
  return missing;
}

/** FR-002: only accountable owners approve; nobody approves their own package. */
export function effectiveApprovals(pkg: JourneyPackage): JourneyApproval[] {
  return (pkg.approvals ?? []).filter(
    (a) =>
      hasText(a.approverId) &&
      a.approverId !== pkg.authorId &&
      !SELF_APPROVAL_ROLES.includes(a.role),
  );
}

function missingApprovals(pkg: JourneyPackage): string[] {
  const approvals = effectiveApprovals(pkg);
  const required = new Set<JourneyApproverRole>([
    'product_owner',
    ...(pkg.applicableOwnerRoles ?? []).filter(
      (r) => !SELF_APPROVAL_ROLES.includes(r),
    ),
  ]);
  return [...required]
    .filter((role) => !approvals.some((a) => a.role === role))
    .map((role) => `approval.${role}`);
}

/** FR-001 + FR-002 verdict. */
export function evaluateJourneyPackage(
  pkg: JourneyPackage,
): JourneyPackageVerdict {
  const missing = [
    ...missingActorContext(pkg),
    ...missingStates(pkg),
    ...missingCriteria(pkg),
    ...missingReviews(pkg),
    ...missingApprovals(pkg),
  ].sort();
  const authorizesUi = missing.length === 0;
  return {
    authorizesUi,
    missing,
    dependentUiTask: authorizesUi ? 'unblocked' : 'blocked',
  };
}
