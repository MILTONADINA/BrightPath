/**
 * Feature 45 (features/feature-45-alumni-directory-mentorship.md) pure policy.
 *
 * Every decision the directory, mentorship, measures and story services make is
 * computed here, without I/O, so the inference-oracle and safeguarding rules are
 * provable in isolation (PRODUCT-D2 anchors). Values the owner/counsel supply
 * (minimum cohort, differencing budget) are parameters, never constants chosen
 * here, except the decided LB-08-SUPPRESSION provisional floors exported below.
 */

export const DIRECTORY_FIELDS = [
  'NAME',
  'GRADUATION_YEAR',
  'PROGRAMME',
  'INDUSTRY',
  'EMPLOYER',
  'LOCATION_COUNTRY',
  'MENTORSHIP_AVAILABILITY',
] as const;
export type DirectoryField = (typeof DIRECTORY_FIELDS)[number];

/** Fields a caller may filter on (contact points are never filterable, FR-002). */
export const DIRECTORY_FILTER_FIELDS: readonly DirectoryField[] = [
  'GRADUATION_YEAR',
  'PROGRAMME',
  'INDUSTRY',
  'EMPLOYER',
  'LOCATION_COUNTRY',
  'MENTORSHIP_AVAILABILITY',
];

export const DIRECTORY_PURPOSES = [
  'DIRECTORY',
  'MENTORSHIP',
  'RECRUITMENT',
  'RESEARCH',
  'FUNDRAISING',
] as const;
export type DirectoryPurpose = (typeof DIRECTORY_PURPOSES)[number];

/** Audience is derived on the server; release 1 has staff callers only (LB-04). */
export type DirectoryAudience = 'STAFF' | 'SAME_SCHOOL_ALUMNI' | 'MENTORS';

/** LB-08-SUPPRESSION provisional floor (counsel may raise, never lower). */
export const LB08_DIRECTORY_MIN_COHORT_FLOOR = 10;
/** LB-08-SUPPRESSION provisional differencing budget per principal per day. */
export const LB08_DIFFERENCING_BUDGET_PER_DAY = 50;
/** O-45 (d) / LB-08-SUPPRESSION withdrawal propagation bound in seconds. */
export const LB08_WITHDRAWAL_PROPAGATION_BOUND_SECONDS = 60;

export interface FieldGrant {
  field: DirectoryField;
  audience: DirectoryAudience;
  purpose: DirectoryPurpose;
  windowStart: Date;
  windowEnd: Date | null;
  revokedAt: Date | null;
}

/** Fields currently published to exactly this audience and purpose (FR-001/FR-003). */
export function activeGrantedFields(
  grants: readonly FieldGrant[],
  audience: DirectoryAudience,
  purpose: DirectoryPurpose,
  at: Date,
): Set<DirectoryField> {
  const out = new Set<DirectoryField>();
  for (const g of grants) {
    if (g.audience !== audience || g.purpose !== purpose) continue;
    if (g.revokedAt && g.revokedAt <= at) continue;
    if (g.windowStart > at) continue;
    if (g.windowEnd && g.windowEnd <= at) continue;
    out.add(g.field);
  }
  return out;
}

export type DirectoryValues = Partial<Record<DirectoryField, string | null>>;
export type DirectoryFilters = Partial<Record<DirectoryField, string[]>>;

/**
 * A filter on a field without a grant never matches (FR-001). Values compare
 * case-insensitively and exactly; no substring match can probe a value.
 */
export function matchesDirectoryFilters(
  values: DirectoryValues,
  granted: ReadonlySet<DirectoryField>,
  filters: DirectoryFilters,
): boolean {
  for (const [field, wanted] of Object.entries(filters) as [
    DirectoryField,
    string[] | undefined,
  ][]) {
    if (!wanted || wanted.length === 0) continue;
    if (!granted.has(field)) return false;
    const actual = values[field];
    if (actual === null || actual === undefined) return false;
    const norm = actual.trim().toLowerCase();
    if (!wanted.some((w) => w.trim().toLowerCase() === norm)) return false;
  }
  return true;
}

/** Only published fields leave the server; a person with none is absent. */
export function projectPublishedFields(
  values: DirectoryValues,
  granted: ReadonlySet<DirectoryField>,
): DirectoryValues | null {
  if (granted.size === 0) return null;
  const out: DirectoryValues = {};
  for (const f of granted) out[f] = values[f] ?? null;
  return out;
}

export interface DisclosurePolicy {
  minCohort: number;
  mode: 'DENY';
}

export interface DisclosureDecision {
  disclosed: boolean;
  /** Count as reported; null whenever the result set is not disclosed. */
  count: number | null;
}

/**
 * FR-004 deny mode: a match set below the minimum cohort (including zero) is
 * reported exactly like a no-match: no rows, no count. No policy means deny
 * (fail closed). A policy value below the LB-08 floor is raised to the floor.
 */
export function applyDisclosurePolicy(
  matchCount: number,
  policy: DisclosurePolicy | null,
): DisclosureDecision {
  if (!policy || policy.mode !== 'DENY')
    return { disclosed: false, count: null };
  const floor = Math.max(policy.minCohort, LB08_DIRECTORY_MIN_COHORT_FLOOR);
  if (matchCount < floor) return { disclosed: false, count: null };
  return { disclosed: true, count: matchCount };
}

/** Differencing budget: further narrowing denies once the distinct budget is spent. */
export function differencingBudgetAllows(
  distinctCombinationsToday: number,
  isNewCombination: boolean,
  budget: number = LB08_DIFFERENCING_BUDGET_PER_DAY,
): boolean {
  if (!isNewCombination) return true;
  return distinctCombinationsToday < budget;
}

/** Canonical, order-independent digest input for a filter combination. */
export function canonicalFilterKey(
  purpose: DirectoryPurpose,
  filters: DirectoryFilters,
): string {
  const parts = Object.keys(filters)
    .sort()
    .map((k) => {
      const v = (filters[k as DirectoryField] ?? [])
        .map((x) => x.trim().toLowerCase())
        .sort();
      return `${k}=${v.join('|')}`;
    });
  return `${purpose}::${parts.join('&')}`;
}

export type BoundaryKind =
  'LOOKUP' | 'SEARCH' | 'COUNT' | 'EXPORT' | 'CACHE' | 'QUEUED_COMMUNICATION';

export interface DiscoveryState {
  /** Grants as of the evaluation instant (already re-read; never cached). */
  grants: readonly FieldGrant[];
  /** Operator suspended discovery (compromise) or directory state not PUBLISHED. */
  discoverySuspended: boolean;
  /** The relationship needed for the purpose still holds. */
  relationshipActive: boolean;
}

/**
 * FR-003: every boundary (lookup, search, count, export, cache, queued
 * communication at dequeue) evaluates the same current state; there is no
 * boundary-specific relaxation.
 */
export function boundaryAllowsField(
  _boundary: BoundaryKind,
  state: DiscoveryState,
  field: DirectoryField,
  audience: DirectoryAudience,
  purpose: DirectoryPurpose,
  at: Date,
): boolean {
  if (state.discoverySuspended || !state.relationshipActive) return false;
  return activeGrantedFields(state.grants, audience, purpose, at).has(field);
}

/** A cached projection is usable only if it is younger than both the bound and the last withdrawal. */
export function cachedProjectionUsable(
  cachedAt: Date,
  lastRestrictionAt: Date | null,
  at: Date,
  boundSeconds: number = LB08_WITHDRAWAL_PROPAGATION_BOUND_SECONDS,
): boolean {
  if (lastRestrictionAt && cachedAt <= lastRestrictionAt) return false;
  return at.getTime() - cachedAt.getTime() < boundSeconds * 1000;
}

/** Milliseconds between a restriction and its enforcement at a boundary. */
export function withdrawalPropagationLagMs(
  restrictedAt: Date,
  enforcedAt: Date,
): number {
  return Math.max(0, enforcedAt.getTime() - restrictedAt.getTime());
}

export type ConflictResult = 'CLEAR' | 'FLAGGED';
export type SuitabilityResult = 'SUITABLE' | 'UNSUITABLE';
export type DisclosureResult = 'COMPLETE' | 'INCOMPLETE';
export type ConsentResult = 'CONFIRMED' | 'MISSING';
export type ReviewDecision = 'APPROVED' | 'REJECTED';

export interface MentorshipReviewInput {
  reviewerId: string;
  mentorUserId: string;
  menteeUserId: string;
  conflict: ConflictResult;
  suitability: SuitabilityResult;
  disclosure: DisclosureResult;
  consent: ConsentResult;
  requested: ReviewDecision;
}

export type ReviewVerdict =
  | { ok: true; decision: ReviewDecision }
  | { ok: false; reason: 'SELF_REVIEW' | 'SAFEGUARDING_BLOCK' };

/**
 * FR-005: only a human reviewer distinct from mentor and mentee may approve,
 * and only when conflict, suitability, disclosure and consent all pass. A
 * rejection is always recordable (it creates nothing).
 */
export function evaluateMentorshipReview(
  r: MentorshipReviewInput,
): ReviewVerdict {
  if (r.reviewerId === r.mentorUserId || r.reviewerId === r.menteeUserId) {
    return { ok: false, reason: 'SELF_REVIEW' };
  }
  if (r.requested === 'REJECTED') return { ok: true, decision: 'REJECTED' };
  const pass =
    r.conflict === 'CLEAR' &&
    r.suitability === 'SUITABLE' &&
    r.disclosure === 'COMPLETE' &&
    r.consent === 'CONFIRMED';
  return pass
    ? { ok: true, decision: 'APPROVED' }
    : { ok: false, reason: 'SAFEGUARDING_BLOCK' };
}

/** A relationship exists only from an APPROVED human review; never from a proposal. */
export function relationshipMayBeCreated(
  review: { decision: ReviewDecision; reviewerId: string } | null,
): boolean {
  return (
    review !== null && review.decision === 'APPROVED' && !!review.reviewerId
  );
}

/** Explainable proposal factors: an allowlist, and no ranking score (FR-005). */
export const PROPOSAL_FACTOR_KEYS = [
  'programme',
  'industry',
  'availability',
] as const;
export type ProposalFactorKey = (typeof PROPOSAL_FACTOR_KEYS)[number];

export function explainableFactors(
  offer: {
    programme?: string | null;
    industry?: string | null;
    availability?: string | null;
  },
  request: { programme?: string | null; industry?: string | null },
): Record<ProposalFactorKey, string> {
  const same = (a?: string | null, b?: string | null) =>
    a && b && a.trim().toLowerCase() === b.trim().toLowerCase()
      ? 'MATCH'
      : 'NO_MATCH';
  return {
    programme: same(offer.programme, request.programme),
    industry: same(offer.industry, request.industry),
    availability: offer.availability ? 'STATED' : 'NOT_STATED',
  };
}

export const MENTORSHIP_MEASURE_KINDS = [
  'CONNECTION',
  'MEETING',
  'FEEDBACK',
  'OUTCOME',
] as const;
export type MentorshipMeasureKind = (typeof MENTORSHIP_MEASURE_KINDS)[number];

export interface EventInventory {
  measureKinds: readonly MentorshipMeasureKind[];
  approvedAt: Date | null;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  killSwitch: boolean;
}

/** FR-007: collectable only under a current, approved, un-killed inventory. */
export function measureCollectable(
  inventory: EventInventory | null,
  kind: MentorshipMeasureKind,
  at: Date,
): boolean {
  if (!inventory || !inventory.approvedAt || inventory.killSwitch) return false;
  if (inventory.effectiveFrom > at) return false;
  if (inventory.effectiveTo && inventory.effectiveTo <= at) return false;
  return inventory.measureKinds.includes(kind);
}

export type MeasureReport =
  | { kind: MentorshipMeasureKind; status: 'NOT_COLLECTED' }
  | {
      kind: MentorshipMeasureKind;
      status: 'COLLECTED';
      observed: number;
      denominator: number;
      missing: number;
      completeness: number;
    };

/**
 * FR-007: missing observations stay missing; they never count as success. The
 * report carries exact observed/denominator/missing so completeness is explicit.
 */
export function reportMeasure(
  kind: MentorshipMeasureKind,
  inventory: EventInventory | null,
  observed: number,
  denominator: number,
  at: Date,
): MeasureReport {
  if (!measureCollectable(inventory, kind, at)) {
    return { kind, status: 'NOT_COLLECTED' };
  }
  const safeDen = Math.max(denominator, 0);
  const obs = Math.min(Math.max(observed, 0), safeDen);
  return {
    kind,
    status: 'COLLECTED',
    observed: obs,
    denominator: safeDen,
    missing: safeDen - obs,
    completeness: safeDen === 0 ? 0 : obs / safeDen,
  };
}

export interface StoryPublishInput {
  claimVerified: boolean;
  subjectAuthority: boolean;
  approvedFields: readonly string[];
  requestedFields: readonly string[];
  audience: string | null;
  expiresAt: Date | null;
  withdrawn: boolean;
  /** Recorded for the trace only: mentorship consent never authorizes publication. */
  mentorshipConsent?: boolean;
}

export type StoryVerdict =
  | { ok: true }
  | {
      ok: false;
      reason:
        | 'CLAIM_NOT_VERIFIED'
        | 'SUBJECT_AUTHORITY_MISSING'
        | 'FIELDS_NOT_APPROVED'
        | 'AUDIENCE_OR_EXPIRY_MISSING'
        | 'WITHDRAWN';
    };

/** FR-008: publication needs claim verification + subject authority, exact fields, audience and expiry. */
export function evaluateStoryPublication(
  s: StoryPublishInput,
  at: Date,
): StoryVerdict {
  if (s.withdrawn) return { ok: false, reason: 'WITHDRAWN' };
  if (!s.claimVerified) return { ok: false, reason: 'CLAIM_NOT_VERIFIED' };
  if (!s.subjectAuthority)
    return { ok: false, reason: 'SUBJECT_AUTHORITY_MISSING' };
  if (!s.audience || !s.expiresAt || s.expiresAt <= at) {
    return { ok: false, reason: 'AUDIENCE_OR_EXPIRY_MISSING' };
  }
  if (
    s.requestedFields.length === 0 ||
    s.requestedFields.some((f) => !s.approvedFields.includes(f))
  ) {
    return { ok: false, reason: 'FIELDS_NOT_APPROVED' };
  }
  return { ok: true };
}

/** A published story discloses only while unexpired and not withdrawn. */
export function storyDisclosable(
  pub: { expiresAt: Date; withdrawnAt: Date | null },
  at: Date,
): boolean {
  return !pub.withdrawnAt && pub.expiresAt > at;
}
