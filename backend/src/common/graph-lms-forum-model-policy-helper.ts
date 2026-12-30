/**
 * BPB-LMS-FORUM-MODEL D2 - policy-input boundary (non-activating).
 *
 * Pure verdict functions for the forum model (feature 68, FR-001..FR-003,
 * US-68.1..3):
 *  - exact-one-anchor validity (a course offering XOR a class; offering
 *    anchors stay disabled until offerings carry a leaf school);
 *  - draft / non-active visibility, so a participant never discovers a draft
 *    or withdrawn forum and an id guess answers the uniform not-found;
 *  - a server-derived topic audience: client audience/author claims and the
 *    view/reply counters are never inputs to an access decision;
 *  - endorse and safeguarding-reveal as distinct capabilities that no role
 *    title implies; the reveal itself stays disabled (LB-07/LB-08).
 *
 * Deliberately has NO I/O: no Prisma, no Nest, no clock, no network, and no
 * import from the lms/ module. It enables no route and grants no authority:
 * every capability comes from the injected grant table, which is empty by
 * default (OWNER-GRANT-001 undecided). Call sites map refusals onto their
 * registered DomainException codes.
 *
 * Spec: features/feature-68-lms-forum-model.md.
 */
import { createHash } from 'crypto';
import {
  LMS_FORUM_CAPABILITY,
  roleHoldsForumCapability,
  type LmsForumCapability,
  type LmsForumCapabilityGrants,
} from './capabilities/lms-forum.capabilities';

// ------------------------------------------------------------------ verdicts

export type ForumModelRefusal =
  | 'ANCHOR_MISSING'
  | 'ANCHOR_AMBIGUOUS'
  | 'ANCHOR_NOT_ENABLED'
  | 'NOT_FOUND'
  | 'FORUM_NOT_ACTIVE'
  | 'CAPABILITY_REQUIRED'
  | 'ENDORSEMENT_STATE_INVALID'
  | 'SAFEGUARDING_REVEAL_DISABLED';

export type ForumVerdict<T> =
  | { ok: true; value: T }
  | { ok: false; refusal: ForumModelRefusal; capability?: LmsForumCapability };

export const ok = <T>(value: T): ForumVerdict<T> => ({ ok: true, value });
export const refuse = (
  refusal: ForumModelRefusal,
  capability?: LmsForumCapability,
): ForumVerdict<never> =>
  capability ? { ok: false, refusal, capability } : { ok: false, refusal };

// --------------------------------------------------------------- the anchor

export type ForumAnchor =
  { kind: 'class'; id: string } | { kind: 'course_offering'; id: string };

export interface ForumAnchorInput {
  course_offering_id?: string | null;
  class_id?: string | null;
}

/**
 * Structural anchor check (FR-001): exactly one of course offering or class.
 * No anchor and both anchors are structural refusals (400). An offering
 * anchor is structurally valid but NOT enabled: offerings have no leaf-school
 * link in the schema, so the school cannot be re-derived (O-68-OFFERING-SCHOOL).
 */
export function evaluateForumAnchor(
  input: ForumAnchorInput,
): ForumVerdict<ForumAnchor> {
  const offering = input.course_offering_id || null;
  const klass = input.class_id || null;
  if (offering && klass) return refuse('ANCHOR_AMBIGUOUS');
  if (!offering && !klass) return refuse('ANCHOR_MISSING');
  if (offering) return refuse('ANCHOR_NOT_ENABLED');
  return ok({ kind: 'class', id: klass as string });
}

/**
 * The school re-derived from the anchor must be the school the caller is
 * acting in; a missing anchor school is never a wildcard (ADR-006).
 */
export function anchorSchoolMatches(
  anchorOrganizationId: string | null | undefined,
  callerOrganizationIds: readonly string[],
  tenantWide: boolean,
): boolean {
  if (!anchorOrganizationId) return false;
  return tenantWide || callerOrganizationIds.includes(anchorOrganizationId);
}

// ---------------------------------------------------- lifecycle visibility

export const PRE_ACTIVE_FORUM_STATES = ['draft', 'reviewed'] as const;
export const WITHDRAWN_FORUM_STATES = [
  'suspended',
  'closed',
  'superseded',
] as const;

export function isPreActiveForumState(state: string): boolean {
  return (PRE_ACTIVE_FORUM_STATES as readonly string[]).includes(state);
}

export function isWithdrawnForumState(state: string): boolean {
  return (WITHDRAWN_FORUM_STATES as readonly string[]).includes(state);
}

export interface ForumVisibilityInput {
  lifecycle_state: string;
  /** created_by === caller (server-side comparison, never a client claim). */
  isAuthor: boolean;
  /** Draft readers for THIS call site (capability checks done by the caller). */
  holdsDraftRead: boolean;
}

/**
 * Whether the forum record may be acknowledged to the caller at all. A
 * pre-active forum is visible only to its author and to draft readers;
 * everyone else gets the uniform not-found (never a 403 that confirms it).
 * Unknown states are refused (deny by default).
 */
export function forumRecordVisibility(
  input: ForumVisibilityInput,
): ForumVerdict<true> {
  if (
    input.lifecycle_state === 'active' ||
    isWithdrawnForumState(input.lifecycle_state)
  ) {
    return ok(true);
  }
  if (isPreActiveForumState(input.lifecycle_state)) {
    return input.isAuthor || input.holdsDraftRead
      ? ok(true)
      : refuse('NOT_FOUND');
  }
  return refuse('NOT_FOUND');
}

/**
 * Gate for contributing to or reading inside a forum (topics, replies,
 * moderation). Only an active forum is open; a pre-active forum is a
 * not-found to non-authors; anything else refuses FORUM_NOT_ACTIVE and its
 * content is never echoed.
 */
export function forumContributionGate(
  input: ForumVisibilityInput,
): ForumVerdict<true> {
  const visible = forumRecordVisibility(input);
  if (!visible.ok) return visible;
  return input.lifecycle_state === 'active'
    ? ok(true)
    : refuse('FORUM_NOT_ACTIVE');
}

/** Draft listing readers: the read-drafts or the review capability. */
export function holdsForumDraftRead(
  grants: LmsForumCapabilityGrants,
  effectiveRoles: readonly string[],
): boolean {
  return (
    roleHoldsForumCapability(
      grants,
      LMS_FORUM_CAPABILITY.READ_DRAFTS,
      effectiveRoles,
    ) ||
    roleHoldsForumCapability(
      grants,
      LMS_FORUM_CAPABILITY.REVIEW,
      effectiveRoles,
    )
  );
}

/** Server-derived lifecycle affordances returned with a listed forum. */
export function forumCapabilityFlags(
  grants: LmsForumCapabilityGrants,
  effectiveRoles: readonly string[],
) {
  const holds = (cap: LmsForumCapability) =>
    roleHoldsForumCapability(grants, cap, effectiveRoles);
  return {
    can_review: holds(LMS_FORUM_CAPABILITY.REVIEW),
    can_publish: holds(LMS_FORUM_CAPABILITY.PUBLISH),
    can_manage: holds(LMS_FORUM_CAPABILITY.MANAGE),
  };
}

// ---------------------------------------------------------- topic audience

/** Inputs a client may send that must never influence audience or access. */
export const IGNORED_CLIENT_AUDIENCE_KEYS = [
  'audience',
  'audience_id',
  'audience_relationship_version',
  'author_id',
  'created_by',
  'organization_id',
  'tenant_id',
  'view_count',
  'reply_count',
] as const;

export interface ServerAudienceInput {
  /** Roles effective for the caller in the forum's school, as derived now. */
  effectiveRoles: readonly string[];
  forum: {
    organization_id: string | null;
    class_id: string | null;
    course_offering_id: string | null;
  };
}

/**
 * Server-derived audience relationship version bound at creation: a digest of
 * the caller's school-effective roles and the forum anchor as observed now.
 * Provenance only; every later read recomputes the current relationship.
 */
export function audienceRelationshipVersion(
  input: ServerAudienceInput,
): string {
  const basis = JSON.stringify({
    roles: [...input.effectiveRoles].sort(),
    organization_id: input.forum.organization_id,
    class_id: input.forum.class_id,
    course_offering_id: input.forum.course_offering_id,
  });
  return `rel-sha256:${createHash('sha256').update(basis).digest('hex')}`;
}

/** Drop every client-claimed audience/author/counter key from a request body. */
export function stripClientAudienceClaims<T extends Record<string, unknown>>(
  body: T,
): Omit<T, (typeof IGNORED_CLIENT_AUDIENCE_KEYS)[number]> {
  const out: Record<string, unknown> = { ...body };
  for (const key of IGNORED_CLIENT_AUDIENCE_KEYS) delete out[key];
  return out as Omit<T, (typeof IGNORED_CLIENT_AUDIENCE_KEYS)[number]>;
}

export interface TopicAccessInput {
  /** The caller holds a route role covering the topic's school now. */
  schoolCovered: boolean;
  /** The forum's contribution gate, already evaluated. */
  forumGate: ForumVerdict<true>;
  /** Explicit moderation state of the topic (or reply). */
  moderation_state: string | null | undefined;
}

/**
 * Topic access (FR-002): decided only by the current school relationship,
 * the forum gate and the explicit moderation state. The input type admits no
 * counter, claimed audience or author field, and any extra key is ignored.
 */
export function decideTopicAccess(input: TopicAccessInput): ForumVerdict<true> {
  if (!input.schoolCovered) return refuse('NOT_FOUND');
  if (!isContributionVisible(input.moderation_state))
    return refuse('NOT_FOUND');
  return input.forumGate;
}

/** Only an explicitly visible contribution is readable; unknown states deny. */
export function isContributionVisible(
  state: string | null | undefined,
): boolean {
  return state === 'visible';
}

/** Declared bound of the derived telemetry counters (US-68.2). */
export const FORUM_COUNTER_BOUND = 1_000_000;

/** Clamp a telemetry counter into [0, FORUM_COUNTER_BOUND]; never authority. */
export function clampForumCounter(value: unknown): number {
  const n =
    typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : 0;
  return Math.min(Math.max(n, 0), FORUM_COUNTER_BOUND);
}

// ------------------------------------------- distinct moderation capabilities

/**
 * A capability check that never consults a title or role rank: only the
 * injected grant table. With the default (empty) grants every call refuses.
 */
export function decideForumCapability(
  grants: LmsForumCapabilityGrants,
  capability: LmsForumCapability,
  effectiveRoles: readonly string[],
): ForumVerdict<true> {
  return roleHoldsForumCapability(grants, capability, effectiveRoles)
    ? ok(true)
    : refuse('CAPABILITY_REQUIRED', capability);
}

export type EndorseTransition = 'endorse' | 'revoke_endorsement';

export interface EndorsementInput {
  transition: EndorseTransition;
  endorsement_state: string;
  current_version: number;
  endorsed_version: number | null;
  requested_reply_version: number;
}

/**
 * Endorsement state rule (FR-003): endorse binds the exact current reply
 * version from `none`; revoke names the exact endorsed version from
 * `endorsed`. The capability check is separate (decideForumCapability with
 * REPLY_ENDORSE) and runs first at the call site.
 */
export function decideEndorsementState(
  input: EndorsementInput,
): ForumVerdict<{ from: 'none' | 'endorsed'; to: 'none' | 'endorsed' }> {
  const endorse = input.transition === 'endorse';
  const from = endorse ? 'none' : 'endorsed';
  const exact = endorse
    ? input.requested_reply_version === input.current_version
    : input.requested_reply_version === input.endorsed_version;
  if (input.endorsement_state !== from || !exact)
    return refuse('ENDORSEMENT_STATE_INVALID');
  return ok({ from, to: endorse ? 'endorsed' : 'none' });
}

/**
 * Safeguarding reveal (FR-003): needs the distinct safeguarding-read
 * capability (never endorse, never a title) AND, even then, stays disabled
 * until the reveal policy (audit fact, retention, reviewers) is approved
 * (LB-07/LB-08). This function therefore never returns ok.
 */
export function decideSafeguardingReveal(
  grants: LmsForumCapabilityGrants,
  effectiveRoles: readonly string[],
): ForumVerdict<never> {
  const cap = decideForumCapability(
    grants,
    LMS_FORUM_CAPABILITY.SAFEGUARDING_READ,
    effectiveRoles,
  );
  if (!cap.ok) return cap;
  return refuse(
    'SAFEGUARDING_REVEAL_DISABLED',
    LMS_FORUM_CAPABILITY.SAFEGUARDING_READ,
  );
}
