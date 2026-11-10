/**
 * Feature 63 (LMS analytics and recognition) policy helper.
 *
 * Pure functions only: no Prisma, no HTTP. Services and controllers call these
 * before a value is returned, a cue is created or a recognition is published.
 *
 *  - FR-002: no quality, rank, percentile, sentiment or risk-level field may be
 *    computed, stored or published (detector below).
 *  - FR-004: collection is limited to an allowlist; a denied field is counted
 *    (`analytics_field_denied`) and collection stops on policy withdrawal.
 *  - FR-005 / FR-006: a support cue starts SUGGESTED and moves only by a human
 *    review outcome; it never sets an at-risk or decision state.
 *  - FR-008 / FR-009: recognition publication needs an approved, current,
 *    accessible definition and current consent; ranking criteria are refused.
 */

export const ANALYTICS_FIELD_DENIED = 'analytics_field_denied';

/** Normalised (lower-case, letters only) names of fields no response may carry. */
const FORBIDDEN_ANALYTICS_KEYS: ReadonlySet<string> = new Set([
  'quality',
  'engagementquality',
  'rank',
  'ranking',
  'percentile',
  'percentilerank',
  'percentileofpeers',
  'sentiment',
  'riskscore',
  'risklevel',
  'atrisk',
  'ordinal',
]);

function normaliseKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z]/g, '');
}

/** Paths (names only, never values) of forbidden fields found anywhere in `value`. */
export function findForbiddenFields(value: unknown, prefix = ''): string[] {
  const hits: string[] = [];
  if (Array.isArray(value)) {
    value.forEach((item, index) =>
      hits.push(...findForbiddenFields(item, `${prefix}[${index}]`)),
    );
    return hits;
  }
  if (value !== null && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      const path = prefix ? `${prefix}.${key}` : key;
      if (FORBIDDEN_ANALYTICS_KEYS.has(normaliseKey(key))) hits.push(path);
      hits.push(...findForbiddenFields(child, path));
    }
  }
  return hits;
}

/** Allowed fields for one indicator value (FR-001 / FR-004). */
export const INDICATOR_VALUE_ALLOWLIST: readonly string[] = [
  'definitionId',
  'version',
  'value',
  'windowStart',
  'windowEnd',
  'completeness',
  'studentId',
];

export interface FieldAllowlistResult {
  kept: Record<string, unknown>;
  denied: string[];
  withdrawn: boolean;
}

/**
 * Keeps only allowlisted, non-forbidden fields. Anything else is returned in
 * `denied` (field names only) so the caller can increment
 * `analytics_field_denied`. When collection is withdrawn nothing is kept.
 */
export function applyFieldAllowlist(
  input: Record<string, unknown>,
  allowlist: readonly string[],
  collectionWithdrawn = false,
): FieldAllowlistResult {
  const kept: Record<string, unknown> = {};
  const denied: string[] = [];
  for (const [key, value] of Object.entries(input)) {
    const allowed =
      !collectionWithdrawn &&
      allowlist.includes(key) &&
      !FORBIDDEN_ANALYTICS_KEYS.has(normaliseKey(key));
    if (allowed) kept[key] = value;
    else denied.push(key);
  }
  return { kept, denied, withdrawn: collectionWithdrawn };
}

export const SUPPORT_CUE_STATES = [
  'SUGGESTED',
  'UNDER_REVIEW',
  'CONFIRMED_BY_HUMAN',
  'DISMISSED',
] as const;
export type SupportCueState = (typeof SUPPORT_CUE_STATES)[number];

export const REVIEW_OUTCOMES = ['CONFIRM', 'DISMISS', 'NEEDS_INFO'] as const;
export type ReviewOutcome = (typeof REVIEW_OUTCOMES)[number];

/** Every cue starts here. Nothing in the system may start a cue in another state. */
export const INITIAL_SUPPORT_CUE_STATE: SupportCueState = 'SUGGESTED';

export type SupportCueErrorCode =
  | 'SUPPORT_CUE_STATE_CONFLICT'
  | 'SUPPORT_CUE_REVIEWER_REQUIRED'
  | 'SUPPORT_CUE_SOURCE_FORBIDDEN'
  | 'SUPPORT_CUE_DRAFT_INVALID';

export class SupportCuePolicyError extends Error {
  constructor(
    readonly code: SupportCueErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'SupportCuePolicyError';
  }
}

/**
 * Human review transition. A cue reaches CONFIRMED_BY_HUMAN only through CONFIRM
 * and DISMISSED only through DISMISS; NEEDS_INFO keeps it UNDER_REVIEW. The
 * reviewer id must come from the verified principal, never from the client.
 */
export function nextCueStateOnReview(
  from: SupportCueState,
  outcome: ReviewOutcome,
  reviewerId: string | null,
): SupportCueState {
  if (from === 'CONFIRMED_BY_HUMAN' || from === 'DISMISSED') {
    throw new SupportCuePolicyError(
      'SUPPORT_CUE_STATE_CONFLICT',
      `support cue is ${from}; review is closed`,
    );
  }
  if (!reviewerId) {
    throw new SupportCuePolicyError(
      'SUPPORT_CUE_REVIEWER_REQUIRED',
      'a human reviewer is required for every review outcome',
    );
  }
  if (outcome === 'NEEDS_INFO') return 'UNDER_REVIEW';
  if (outcome === 'CONFIRM') return 'CONFIRMED_BY_HUMAN';
  return 'DISMISSED';
}

/** A learner contesting a confirmed cue's underlying value reopens the review. */
export function nextCueStateOnContest(from: SupportCueState): SupportCueState {
  if (from !== 'CONFIRMED_BY_HUMAN') {
    throw new SupportCuePolicyError(
      'SUPPORT_CUE_STATE_CONFLICT',
      `only a confirmed cue is reopened by a contest, not ${from}`,
    );
  }
  return 'UNDER_REVIEW';
}

/** Sources that must never feed a cue (feature 63: no health, disability or safeguarding input). */
const FORBIDDEN_CUE_SOURCES: ReadonlySet<string> = new Set([
  'health',
  'medical',
  'disability',
  'safeguarding',
  'sen',
]);

export interface SupportCueDraftInput {
  reasonCodes: readonly string[];
  sources: readonly string[];
  missingSources: readonly string[];
  limits: string;
}

export interface SupportCueDraft extends SupportCueDraftInput {
  state: typeof INITIAL_SUPPORT_CUE_STATE;
}

/**
 * Builds the only shape a support cue can be created with. The state is fixed
 * to SUGGESTED and the draft carries no at-risk, decision or notification field.
 */
export function buildSupportCueDraft(
  input: SupportCueDraftInput,
): SupportCueDraft {
  if (input.reasonCodes.length === 0 || input.limits.trim() === '') {
    throw new SupportCuePolicyError(
      'SUPPORT_CUE_DRAFT_INVALID',
      'a cue needs reason codes and a limits statement',
    );
  }
  const forbidden = input.sources.filter((source) =>
    FORBIDDEN_CUE_SOURCES.has(source.toLowerCase()),
  );
  if (forbidden.length > 0) {
    throw new SupportCuePolicyError(
      'SUPPORT_CUE_SOURCE_FORBIDDEN',
      'health, disability and safeguarding context may not feed a cue',
    );
  }
  return {
    reasonCodes: [...input.reasonCodes],
    sources: [...input.sources],
    missingSources: [...input.missingSources],
    limits: input.limits,
    state: INITIAL_SUPPORT_CUE_STATE,
  };
}

/** Criteria that rank, shame or create leaderboards are never publishable. */
export const RANKING_CRITERIA_KINDS: ReadonlySet<string> = new Set([
  'leaderboard',
  'rank',
  'ordinal',
  'streak',
  'points_rank',
]);

export interface RecognitionDefinitionFacts {
  approvedBy: string | null;
  altText: string;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  criteriaKind: string;
}

export type RecognitionDenialCode =
  'DEFINITION_NOT_APPROVED' | 'CONSENT_STALE' | 'RANKING_FORBIDDEN';

export type RecognitionPublicationDecision =
  { allowed: true } | { allowed: false; code: RecognitionDenialCode };

export interface RecognitionPublicationRequest {
  definition: RecognitionDefinitionFacts | null;
  awardingActorId: string;
  consentCurrent: boolean;
  now: Date;
}

/**
 * Publication rule (FR-008 / FR-009). Denies when there is no approved
 * definition, when the approver is the awarding actor (separation of duties),
 * when the alt text is blank, when the definition is outside its window, when
 * the criteria rank learners, or when consent for the audience is not current.
 * The legacy `is_public` flag is not an input and cannot publish anything.
 */
export function evaluateRecognitionPublication(
  request: RecognitionPublicationRequest,
): RecognitionPublicationDecision {
  const definition = request.definition;
  const unapproved =
    definition === null ||
    definition.approvedBy === null ||
    definition.approvedBy === request.awardingActorId ||
    definition.altText.trim() === '' ||
    request.now < definition.effectiveFrom ||
    (definition.effectiveTo !== null && definition.effectiveTo <= request.now);
  if (unapproved || definition === null) {
    return { allowed: false, code: 'DEFINITION_NOT_APPROVED' };
  }
  if (RANKING_CRITERIA_KINDS.has(definition.criteriaKind)) {
    return { allowed: false, code: 'RANKING_FORBIDDEN' };
  }
  if (!request.consentCurrent) {
    return { allowed: false, code: 'CONSENT_STALE' };
  }
  return { allowed: true };
}
