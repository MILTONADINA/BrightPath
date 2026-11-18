import type { IdentityRequirementId } from './identity-requirement-gate';

/**
 * Feature 21 learner relationships (US-21.8, US-21.9, US-21.10, FR-011,
 * FR-017, FR-018, FR-021, FR-022, FR-024): pure rules, no I/O.
 *
 * A relationship is one (learner, party, purpose) record with an effective
 * interval, proof reference and a versioned state. Purposes never merge: a
 * guardian, payer or sponsor record grants nothing a pickup or
 * emergency-contact record grants, and the reverse (BLUEPRINT.md 2.3, 7.3).
 */

export const RELATIONSHIP_PURPOSES = [
  'guardian',
  'payer',
  'sponsor',
  'pickup',
  'emergency_contact',
  'communication',
] as const;
export type RelationshipPurpose = (typeof RELATIONSHIP_PURPOSES)[number];

/**
 * The requirement row that owns each purpose. `communication` is owned by the
 * communications features (spec "Resolved points"), so it has no row here and
 * can never be admitted through this feature.
 */
export const PURPOSE_REQUIREMENT: Readonly<
  Record<RelationshipPurpose, IdentityRequirementId | null>
> = Object.freeze({
  guardian: 'BP-GUARDIAN-LINK-001',
  payer: 'BP-PAYER-LINK-001',
  sponsor: 'BP-SPONSOR-LINK-001',
  pickup: 'BP-PICKUP-LINK-001',
  emergency_contact: 'BP-EMERGENCY-CONTACT-LINK-001',
  communication: null,
});

export const RELATIONSHIP_PARTY_TYPES = ['guardian', 'principal'] as const;
export type RelationshipPartyType = (typeof RELATIONSHIP_PARTY_TYPES)[number];

export const RELATIONSHIP_STATES = [
  'active',
  'narrowed',
  'disputed',
  'superseded',
  'revoked',
] as const;
export type RelationshipState = (typeof RELATIONSHIP_STATES)[number];

/** States that may still change; superseded and revoked are terminal. */
export const OPEN_RELATIONSHIP_STATES: readonly RelationshipState[] = [
  'active',
  'narrowed',
  'disputed',
];

export const RELATIONSHIP_TRANSITIONS = [
  'narrow',
  'dispute',
  'supersede',
  'revoke',
] as const;
export type RelationshipTransition = (typeof RELATIONSHIP_TRANSITIONS)[number];

/** Allowed edges (FR-011). Any edge not listed is refused. */
export const TRANSITION_EDGES: Readonly<
  Record<
    RelationshipTransition,
    { from: readonly RelationshipState[]; to: RelationshipState }
  >
> = Object.freeze({
  narrow: { from: ['active', 'narrowed'], to: 'narrowed' },
  dispute: { from: ['active', 'narrowed'], to: 'disputed' },
  // Supersede closes this record; the replacing terms are a new record.
  supersede: { from: ['active', 'narrowed', 'disputed'], to: 'superseded' },
  revoke: { from: ['active', 'narrowed', 'disputed'], to: 'revoked' },
});

export function transitionTarget(
  from: RelationshipState,
  transition: RelationshipTransition,
): RelationshipState | null {
  const edge = TRANSITION_EDGES[transition];
  return edge.from.includes(from) ? edge.to : null;
}

/** Audit event name per transition (spec "Audit events"). */
export const TRANSITION_AUDIT_ACTION: Readonly<
  Record<RelationshipTransition | 'establish', string>
> = Object.freeze({
  establish: 'relationship.created',
  narrow: 'relationship.narrowed',
  dispute: 'relationship.disputed',
  supersede: 'relationship.superseded',
  revoke: 'relationship.revoked',
});

/**
 * The only projection each purpose can ever unlock. Emergency contact gets the
 * minimum incident contact projection only (FR-017); pickup gets the release
 * check only (FR-022); payer sees delegated obligations only (FR-021);
 * sponsor sees the sponsorship proof only (FR-024). The guardian projection
 * set is further gated by consent and custody evidence that LB-08 has not
 * defined yet, so a guardian relationship unlocks only the learner summary
 * in this build.
 */
export const RELATIONSHIP_PROJECTIONS = [
  'learner_summary',
  'delegated_obligations',
  'sponsorship_proof',
  'pickup_release',
  'incident_contact_minimum',
] as const;
export type RelationshipProjection = (typeof RELATIONSHIP_PROJECTIONS)[number];

export const PURPOSE_PROJECTIONS: Readonly<
  Record<RelationshipPurpose, readonly RelationshipProjection[]>
> = Object.freeze({
  guardian: ['learner_summary'],
  payer: ['delegated_obligations'],
  sponsor: ['sponsorship_proof'],
  pickup: ['pickup_release'],
  emergency_contact: ['incident_contact_minimum'],
  communication: [],
});

/** The minimum fields of the incident contact projection (FR-017). */
export const INCIDENT_CONTACT_MINIMUM_FIELDS = [
  'learner_id',
  'relationship_id',
  'purpose',
] as const;

export interface RelationshipFacts {
  learner_id: string;
  party_type: RelationshipPartyType;
  party_id: string;
  purpose: RelationshipPurpose;
  state: RelationshipState;
  effective_from: Date;
  effective_to: Date | null;
}

/**
 * Live means: an open, non-disputed state and `at` inside the half-open
 * effective interval. A disputed relationship is a hold and grants nothing
 * until it is superseded by a new record (FR-018 custody dispute).
 */
export function isRelationshipLive(rel: RelationshipFacts, at: Date): boolean {
  if (rel.state !== 'active' && rel.state !== 'narrowed') return false;
  if (rel.effective_from.getTime() > at.getTime()) return false;
  if (rel.effective_to && rel.effective_to.getTime() <= at.getTime()) {
    return false;
  }
  return true;
}

/**
 * FR-012 evaluation: may `party` receive `projection` for `learnerId` at `at`?
 * Only a live relationship of a purpose that owns the projection answers yes.
 * Relationships for any other learner (a sibling) never count.
 */
export function partyMayProject(
  relationships: readonly RelationshipFacts[],
  party: { party_type: RelationshipPartyType; party_id: string },
  learnerId: string,
  projection: RelationshipProjection,
  at: Date,
): boolean {
  return relationships.some(
    (rel) =>
      rel.learner_id === learnerId &&
      rel.party_type === party.party_type &&
      rel.party_id === party.party_id &&
      PURPOSE_PROJECTIONS[rel.purpose].includes(projection) &&
      isRelationshipLive(rel, at),
  );
}

/**
 * FR-018 / BP-BLUEPRINT-0110: from a caller-supplied (possibly forged) learner
 * list, keep only learners the party currently holds `purpose` for.
 */
export function liveLearnersForPurpose(
  relationships: readonly RelationshipFacts[],
  party: { party_type: RelationshipPartyType; party_id: string },
  purpose: RelationshipPurpose,
  at: Date,
): string[] {
  const out = new Set<string>();
  for (const rel of relationships) {
    if (
      rel.purpose === purpose &&
      rel.party_type === party.party_type &&
      rel.party_id === party.party_id &&
      isRelationshipLive(rel, at)
    ) {
      out.add(rel.learner_id);
    }
  }
  return [...out].sort();
}

export type IntervalVerdict = 'ok' | 'invalid_interval';

/** A half-open interval must end strictly after it starts. */
export function validateInterval(from: Date, to: Date | null): IntervalVerdict {
  if (Number.isNaN(from.getTime())) return 'invalid_interval';
  if (to === null) return 'ok';
  if (Number.isNaN(to.getTime())) return 'invalid_interval';
  return to.getTime() > from.getTime() ? 'ok' : 'invalid_interval';
}

/**
 * Narrowing may only shorten the interval: a new end must be inside the
 * current interval and never later than the current end.
 */
export function narrowsInterval(
  current: { effective_from: Date; effective_to: Date | null },
  newEnd: Date,
): boolean {
  if (newEnd.getTime() <= current.effective_from.getTime()) return false;
  if (current.effective_to === null) return true;
  return newEnd.getTime() <= current.effective_to.getTime();
}
