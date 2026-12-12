import {
  INCIDENT_CONTACT_MINIMUM_FIELDS,
  partyMayProject,
  PURPOSE_PROJECTIONS,
  RELATIONSHIP_PURPOSES,
  type RelationshipFacts,
  type RelationshipPurpose,
  type RelationshipState,
} from './learner-relationship.rules';
import {
  evaluatePayerObligationItems,
  projectSponsorshipProof,
  SPONSORSHIP_PROOF_FIELDS,
  type InvoiceFact,
  type PayerRelationshipFact,
} from './learner-relationship-payer-items.helper';
import {
  GUARDIAN_PATH_PROJECTION,
  learnerPathAllowed,
  narrowLearnersForPath,
  PAYER_PATH_PROJECTION,
  PICKUP_PATH_PROJECTION,
} from './learner-relationship-path-narrowing.helper';
import { applyRelationshipTransition } from './learner-relationship-transition.helper';
import { IDENTITY_RELATIONSHIPS_FLAG_ENV } from './learner-relationship-live-set.helper';

/**
 * Feature 21 row proofs for US-21.9 (payer/sponsor purposes independent of
 * guardian authority) and US-21.10 (pickup and emergency-contact purposes
 * grant only their own minimum projection). The real rules, the real payer
 * evaluation, the real path narrowing and the real transition helper decide;
 * only the Prisma reader is an in-memory double, and it deliberately ignores
 * every predicate so the in-memory re-checks are what is proven.
 */

const AT = new Date('2026-11-20T10:00:00.000Z');
const PAST = new Date('2026-01-01T00:00:00.000Z');
const TENANT = 't-1';
const ORG = 'org-1';
const LEARNER = 'learner-1';
const SIBLING = 'learner-2';
const USER = 'user-1';
const GUARDIAN_PARTY = 'guardian-row-1';
const ON = { [IDENTITY_RELATIONSHIPS_FLAG_ENV]: 'on' };

function rel(
  purpose: RelationshipPurpose,
  over: Partial<RelationshipFacts> = {},
): RelationshipFacts {
  return {
    learner_id: LEARNER,
    party_type: 'principal',
    party_id: USER,
    purpose,
    state: 'active',
    effective_from: PAST,
    effective_to: null,
    ...over,
  };
}

const principal = { party_type: 'principal' as const, party_id: USER };

/** A reader that returns every seeded row whatever the where clause says. */
function widenedReader(rows: Array<Record<string, unknown>>) {
  return {
    guardians: {
      findMany: jest.fn(() => Promise.resolve([{ id: GUARDIAN_PARTY }])),
    },
    organizations: {
      findMany: jest.fn(() => Promise.resolve([{ id: ORG }])),
    },
    learner_relationships: {
      findMany: jest.fn(() => Promise.resolve(rows)),
    },
  };
}

function row(
  purpose: RelationshipPurpose,
  over: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    tenant_id: TENANT,
    organization_id: ORG,
    learner_id: LEARNER,
    party_type: 'principal',
    party_id: USER,
    purpose,
    state: 'active',
    effective_from: PAST,
    effective_to: null,
    ...over,
  };
}

function payerFact(
  over: Partial<PayerRelationshipFact> = {},
): PayerRelationshipFact {
  return {
    organization_id: ORG,
    learner_id: LEARNER,
    party_type: 'principal',
    party_id: USER,
    purpose: 'payer',
    state: 'active',
    effective_from: PAST,
    effective_to: null,
    ...over,
  };
}

function invoice(id: string, over: Partial<InvoiceFact> = {}): InvoiceFact {
  return {
    id,
    invoice_number: `INV-${id}`,
    student_id: LEARNER,
    organization_id: ORG,
    currency: 'KES',
    total_amount: '1500.00',
    amount_paid: '0.00',
    balance: '1500.00',
    due_date: AT,
    status: 'issued',
    deleted_at: null,
    ...over,
  };
}

const enrolled = {
  id: LEARNER,
  organization_id: ORG,
  current_status: 'active',
  withdrawal_date: null,
  deleted_at: null,
};

describe('US-21.9 payer and sponsor purposes stay independent of guardian authority', () => {
  it('US-21.9: a payer who is not a guardian sees only delegated obligations, and a payer asking for pickup, learner summary or incident data is denied', () => {
    const facts = [rel('payer')];
    expect(
      partyMayProject(facts, principal, LEARNER, 'delegated_obligations', AT),
    ).toBe(true);
    for (const denied of [
      'pickup_release',
      'learner_summary',
      'incident_contact_minimum',
      'sponsorship_proof',
    ] as const) {
      expect(partyMayProject(facts, principal, LEARNER, denied, AT)).toBe(
        false,
      );
    }
    // The payer delegation never reaches a sibling learner.
    expect(
      partyMayProject(facts, principal, SIBLING, 'delegated_obligations', AT),
    ).toBe(false);
    expect(PURPOSE_PROJECTIONS.payer).toEqual(['delegated_obligations']);
  });

  it('US-21.9: ending the payer purpose leaves guardian authority unchanged, and the guardian purpose never stands in for a payer read', async () => {
    const endedPayer = rel('payer', { state: 'revoked', effective_to: AT });
    const facts = [rel('guardian'), endedPayer];
    expect(
      partyMayProject(facts, principal, LEARNER, 'learner_summary', AT),
    ).toBe(true);
    expect(
      partyMayProject(facts, principal, LEARNER, 'delegated_obligations', AT),
    ).toBe(false);

    const reader = widenedReader([
      row('guardian'),
      row('payer', { state: 'revoked', effective_to: AT }),
    ]);
    const opts = { env: ON, at: AT };
    expect(
      await narrowLearnersForPath(
        reader as never,
        TENANT,
        [ORG],
        USER,
        [LEARNER],
        GUARDIAN_PATH_PROJECTION,
        opts,
      ),
    ).toEqual([LEARNER]);
    expect(
      await narrowLearnersForPath(
        reader as never,
        TENANT,
        [ORG],
        USER,
        [LEARNER],
        PAYER_PATH_PROJECTION,
        opts,
      ),
    ).toEqual([]);
  });

  it('US-21.9: revoking a payer relationship writes only relationship facts, so no invoice, payment or guardian record is touched', async () => {
    const touched: string[] = [];
    const current = {
      id: 'rel-payer',
      organization_id: ORG,
      learner_id: LEARNER,
      party_type: 'principal',
      party_id: USER,
      purpose: 'payer',
      state: 'active',
      effective_from: PAST,
      effective_to: null,
      version: 4,
      created_at: PAST,
    };
    const tx = new Proxy(
      {},
      {
        get: (_t, model: string) =>
          // The chained audit fact's per-tenant lock (feature 15 FR-003).
          model === '$executeRaw'
            ? () => Promise.resolve(0)
            : new Proxy(
                {},
                {
                  get: (_m, op: string) => (args: unknown) => {
                    touched.push(`${model}.${op}`);
                    if (model === 'learner_relationships' && op === 'findFirst')
                      return Promise.resolve(current);
                    if (model === 'audit_facts' && op === 'findFirst')
                      return Promise.resolve(null);
                    if (op === 'updateMany')
                      return Promise.resolve({ count: 1 });
                    return Promise.resolve(args);
                  },
                },
              ),
      },
    );
    await applyRelationshipTransition(
      tx as never,
      {
        tenantId: TENANT,
        actorUserId: 'admin-1',
        scope: { tenantWide: false, organizationIds: [ORG] },
      },
      'rel-payer',
      {
        transition: 'revoke',
        expected_version: 4,
        intent_id: '11111111-1111-4111-8111-111111111111',
      } as never,
      'digest-1',
    );
    expect(touched).toEqual([
      'learner_relationships.findFirst',
      'learner_relationships.updateMany',
      'learner_relationship_versions.create',
      'audit_logs.create',
      'audit_facts.findFirst',
      'audit_facts.create',
      'learner_relationship_outbox.create',
    ]);
    // Refusal: a stale version is refused before any write.
    touched.length = 0;
    await expect(
      applyRelationshipTransition(
        tx as never,
        {
          tenantId: TENANT,
          actorUserId: 'admin-1',
          scope: { tenantWide: false, organizationIds: [ORG] },
        },
        'rel-payer',
        {
          transition: 'revoke',
          expected_version: 3,
          intent_id: '11111111-1111-4111-8111-111111111111',
        } as never,
        'digest-1',
      ),
    ).rejects.toBeDefined();
    expect(touched).toEqual(['learner_relationships.findFirst']);
  });

  it('US-21.9: a missing currency and a duplicate payer link each yield a visible per-item refusal while the delegated item is shown', () => {
    const view = evaluatePayerObligationItems({
      tenantOrganizationIds: [ORG],
      parties: [principal],
      relationships: [
        payerFact(),
        // A second live payer for another learner makes that learner ambiguous.
        payerFact({ learner_id: SIBLING }),
        payerFact({ learner_id: SIBLING, party_id: 'other-payer' }),
        // A guardian purpose row never delegates an obligation.
        payerFact({ learner_id: 'learner-3', purpose: 'guardian' }),
      ],
      invoices: [
        invoice('ok'),
        invoice('no-currency', { currency: null }),
        invoice('dup', { student_id: SIBLING }),
        invoice('guardian-only', { student_id: 'learner-3' }),
      ],
      enrolments: [
        enrolled,
        { ...enrolled, id: SIBLING },
        { ...enrolled, id: 'learner-3' },
      ],
      requestedInvoiceIds: ['ok', 'no-currency', 'dup', 'guardian-only'],
      at: AT,
    });
    expect(view.items.map((i) => i.invoice_id)).toEqual(['ok']);
    expect(view.items[0]).toMatchObject({
      currency: 'KES',
      total_amount: '1500.00',
    });
    expect(view.refusals).toEqual([
      { invoice_id: 'no-currency', reason: 'currency_missing' },
      { invoice_id: 'dup', reason: 'duplicate_payer_linkage' },
      { invoice_id: 'guardian-only', reason: 'not_delegated' },
    ]);
  });

  it('US-21.9: a sponsorship proof exposes only its proof fields, never grades or family circumstances, and an ended or non-sponsor row proves nothing', () => {
    const base = {
      id: 'rel-sponsor',
      learner_id: LEARNER,
      organization_id: ORG,
      party_type: 'principal',
      party_id: 'sponsor-1',
      purpose: 'sponsor',
      state: 'active',
      effective_from: PAST,
      effective_to: null,
      proof_ref: 'proof-ref-1',
      grades: ['A'],
      custody_restriction: 'family-circumstance',
    };
    const proof = projectSponsorshipProof(base, AT);
    expect(proof).not.toBeNull();
    expect(Object.keys(proof ?? {}).sort()).toEqual(
      [...SPONSORSHIP_PROOF_FIELDS].sort(),
    );
    expect(projectSponsorshipProof({ ...base, purpose: 'payer' }, AT)).toBe(
      null,
    );
    expect(
      projectSponsorshipProof(
        { ...base, state: 'revoked', effective_to: AT },
        AT,
      ),
    ).toBe(null);
    expect(PURPOSE_PROJECTIONS.sponsor).toEqual(['sponsorship_proof']);
  });
});

describe('US-21.10 pickup and emergency-contact purposes grant only their own minimum purpose', () => {
  it('US-21.10: a guardian or payer relationship cannot itself authorize pickup; only a live pickup relationship for the same learner does', async () => {
    const opts = { env: ON, at: AT };
    const noPickup = widenedReader([row('guardian'), row('payer')]);
    expect(
      await learnerPathAllowed(
        noPickup as never,
        TENANT,
        [ORG],
        USER,
        LEARNER,
        PICKUP_PATH_PROJECTION,
        opts,
      ),
    ).toBe(false);
    const withPickup = widenedReader([
      row('guardian'),
      row('payer'),
      row('pickup'),
    ]);
    expect(
      await learnerPathAllowed(
        withPickup as never,
        TENANT,
        [ORG],
        USER,
        LEARNER,
        PICKUP_PATH_PROJECTION,
        opts,
      ),
    ).toBe(true);
    // Wrong learner: the pickup row is for the sibling only.
    expect(
      await learnerPathAllowed(
        widenedReader([row('pickup', { learner_id: SIBLING })]) as never,
        TENANT,
        [ORG],
        USER,
        LEARNER,
        PICKUP_PATH_PROJECTION,
        opts,
      ),
    ).toBe(false);
  });

  it('US-21.10: a disputed, expired or revoked pickup relationship denies pickup while the independent payer access stays unchanged', async () => {
    const opts = { env: ON, at: AT };
    const variants: Array<Record<string, unknown>> = [
      { state: 'disputed' satisfies RelationshipState },
      { effective_to: new Date(AT.getTime() - 1000) },
      { state: 'revoked' satisfies RelationshipState, effective_to: AT },
      { effective_from: new Date(AT.getTime() + 60_000) },
    ];
    for (const variant of variants) {
      const reader = widenedReader([row('payer'), row('pickup', variant)]);
      expect(
        await learnerPathAllowed(
          reader as never,
          TENANT,
          [ORG],
          USER,
          LEARNER,
          PICKUP_PATH_PROJECTION,
          opts,
        ),
      ).toBe(false);
      expect(
        await learnerPathAllowed(
          reader as never,
          TENANT,
          [ORG],
          USER,
          LEARNER,
          PAYER_PATH_PROJECTION,
          opts,
        ),
      ).toBe(true);
    }
  });

  it('US-21.10: an emergency contact projects only the minimum incident contact fields and no grade, health, payer or pickup data', async () => {
    expect(PURPOSE_PROJECTIONS.emergency_contact).toEqual([
      'incident_contact_minimum',
    ]);
    expect([...INCIDENT_CONTACT_MINIMUM_FIELDS]).toEqual([
      'learner_id',
      'relationship_id',
      'purpose',
    ]);
    const facts = [rel('emergency_contact')];
    expect(
      partyMayProject(
        facts,
        principal,
        LEARNER,
        'incident_contact_minimum',
        AT,
      ),
    ).toBe(true);
    for (const denied of [
      'learner_summary',
      'delegated_obligations',
      'pickup_release',
      'sponsorship_proof',
    ] as const) {
      expect(partyMayProject(facts, principal, LEARNER, denied, AT)).toBe(
        false,
      );
    }
    // No other purpose owns the incident projection.
    for (const purpose of RELATIONSHIP_PURPOSES) {
      if (purpose === 'emergency_contact') continue;
      expect(PURPOSE_PROJECTIONS[purpose]).not.toContain(
        'incident_contact_minimum',
      );
    }
    const opts = { env: ON, at: AT };
    const reader = widenedReader([row('emergency_contact')]);
    for (const projection of [
      GUARDIAN_PATH_PROJECTION,
      PAYER_PATH_PROJECTION,
      PICKUP_PATH_PROJECTION,
    ]) {
      expect(
        await narrowLearnersForPath(
          reader as never,
          TENANT,
          [ORG],
          USER,
          [LEARNER],
          projection,
          opts,
        ),
      ).toEqual([]);
    }
  });

  it('US-21.10: revoking the emergency contact removes the incident projection independently of a live pickup relationship', () => {
    const facts = [
      rel('emergency_contact', { state: 'revoked', effective_to: AT }),
      rel('pickup'),
    ];
    expect(
      partyMayProject(
        facts,
        principal,
        LEARNER,
        'incident_contact_minimum',
        AT,
      ),
    ).toBe(false);
    expect(
      partyMayProject(facts, principal, LEARNER, 'pickup_release', AT),
    ).toBe(true);
  });
});
