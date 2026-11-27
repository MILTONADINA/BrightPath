import {
  INCIDENT_CONTACT_MINIMUM_FIELDS,
  isRelationshipLive,
  liveLearnersForPurpose,
  partyMayProject,
  PURPOSE_PROJECTIONS,
  RELATIONSHIP_PURPOSES,
  transitionTarget,
  type RelationshipFacts,
} from './learner-relationship.rules';

/**
 * FR-017 emergency contact, FR-018 guardian, FR-021 payer, FR-022 pickup,
 * FR-024 sponsor, US-21.9 and US-21.10: each purpose unlocks only its own
 * minimum projection, revokes independently and never merges with another.
 */
const AT = new Date('2026-11-10T08:00:00Z');
const PARTY = { party_type: 'guardian' as const, party_id: 'g-1' };

function rel(over: Partial<RelationshipFacts>): RelationshipFacts {
  return {
    learner_id: 'l-1',
    party_type: 'guardian',
    party_id: 'g-1',
    purpose: 'guardian',
    state: 'active',
    effective_from: new Date('2026-01-01T00:00:00Z'),
    effective_to: null,
    ...over,
  };
}

describe('purpose-bound relationship projections', () => {
  it('each purpose owns a disjoint projection set', () => {
    const seen = new Map<string, string>();
    expect(Array.from(RELATIONSHIP_PURPOSES).length).toBeGreaterThan(0);
    for (const purpose of RELATIONSHIP_PURPOSES) {
      for (const projection of PURPOSE_PROJECTIONS[purpose]) {
        expect(seen.has(projection)).toBe(false);
        seen.set(projection, purpose);
      }
    }
  });

  it('FR-017: an emergency contact gets only the minimum incident projection', () => {
    const rels = [rel({ purpose: 'emergency_contact' })];
    expect(
      partyMayProject(rels, PARTY, 'l-1', 'incident_contact_minimum', AT),
    ).toBe(true);
    for (const p of [
      'learner_summary',
      'delegated_obligations',
      'pickup_release',
    ] as const) {
      expect(partyMayProject(rels, PARTY, 'l-1', p, AT)).toBe(false);
    }
    expect(INCIDENT_CONTACT_MINIMUM_FIELDS).not.toContain('phone' as never);
  });

  it('FR-022 / US-21.10: a payer or guardian relationship never authorizes pickup', () => {
    const rels = [rel({ purpose: 'guardian' }), rel({ purpose: 'payer' })];
    expect(partyMayProject(rels, PARTY, 'l-1', 'pickup_release', AT)).toBe(
      false,
    );
    rels.push(rel({ purpose: 'pickup' }));
    expect(partyMayProject(rels, PARTY, 'l-1', 'pickup_release', AT)).toBe(
      true,
    );
  });

  it('BP-BLUEPRINT-0046: revoking pickup leaves payer scope intact', () => {
    const rels = [
      rel({ purpose: 'pickup', state: 'revoked' }),
      rel({ purpose: 'payer' }),
    ];
    expect(partyMayProject(rels, PARTY, 'l-1', 'pickup_release', AT)).toBe(
      false,
    );
    expect(
      partyMayProject(rels, PARTY, 'l-1', 'delegated_obligations', AT),
    ).toBe(true);
  });

  it('FR-021 / US-21.9: ending payer scope leaves guardian authority unchanged', () => {
    const rels = [
      rel({ purpose: 'payer', state: 'revoked' }),
      rel({ purpose: 'guardian' }),
    ];
    expect(
      partyMayProject(rels, PARTY, 'l-1', 'delegated_obligations', AT),
    ).toBe(false);
    expect(partyMayProject(rels, PARTY, 'l-1', 'learner_summary', AT)).toBe(
      true,
    );
  });

  it('FR-024: a sponsorship proof exposes no grade-like or obligation projection', () => {
    const rels = [rel({ purpose: 'sponsor' })];
    expect(PURPOSE_PROJECTIONS.sponsor).toEqual(['sponsorship_proof']);
    expect(partyMayProject(rels, PARTY, 'l-1', 'learner_summary', AT)).toBe(
      false,
    );
    expect(
      partyMayProject(rels, PARTY, 'l-1', 'delegated_obligations', AT),
    ).toBe(false);
  });

  it('FR-018: a disputed relationship is a hold that grants nothing', () => {
    expect(isRelationshipLive(rel({ state: 'disputed' }), AT)).toBe(false);
    expect(transitionTarget('disputed', 'narrow')).toBeNull();
    expect(transitionTarget('disputed', 'supersede')).toBe('superseded');
  });

  it('FR-018: effective-time boundaries are half-open', () => {
    const r = rel({ effective_to: AT });
    expect(isRelationshipLive(r, new Date(AT.getTime() - 1))).toBe(true);
    expect(isRelationshipLive(r, AT)).toBe(false);
    expect(
      isRelationshipLive(
        rel({ effective_from: new Date(AT.getTime() + 1) }),
        AT,
      ),
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0110: a forged child list keeps only live purpose learners', () => {
    const rels = [
      rel({ learner_id: 'l-1' }),
      rel({ learner_id: 'l-2', state: 'revoked' }),
      rel({ learner_id: 'l-3', purpose: 'payer' }),
      rel({ learner_id: 'l-4', party_id: 'someone-else' }),
    ];
    expect(liveLearnersForPurpose(rels, PARTY, 'guardian', AT)).toEqual([
      'l-1',
    ]);
  });

  it('a sibling learner relationship never answers for another learner', () => {
    const rels = [rel({ learner_id: 'sibling', purpose: 'pickup' })];
    expect(partyMayProject(rels, PARTY, 'l-1', 'pickup_release', AT)).toBe(
      false,
    );
  });

  it('communication unlocks nothing through this feature', () => {
    expect(PURPOSE_PROJECTIONS.communication).toEqual([]);
  });
});
