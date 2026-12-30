import {
  assertSponsorProjectsNoObligations,
  decimalString,
  evaluatePayerObligationItems,
  PAYER_ITEM_REFUSAL_REASONS,
  PAYER_ITEMS_MAX,
  projectSponsorshipProof,
  resolvePayerObligationItems,
  SPONSORSHIP_PROOF_FIELDS,
  type EnrolmentFact,
  type InvoiceFact,
  type PayerEvaluationInput,
  type PayerRelationshipFact,
} from './learner-relationship-payer-items.helper';
import { withPayerItemRefusals } from '../financial/financial-child-scope.helper';

/**
 * FR-021, FR-024, US-21.9 (BP-PAYER-LINK-AC-001, BP-BLUEPRINT-0253-R02-AC-001,
 * BP-SPONSOR-LINK-AC-001): a payer sees/settles only delegated obligations;
 * missing currency, duplicate payer linkage and stale enrolment each produce
 * a visible per-item refusal with no zero amount, first relationship or
 * all-students default; a sponsor never receives obligation items or grades.
 */
const AT = new Date('2026-11-10T08:00:00Z');
const T = 'tenant-1';
const ORG = 'org-a';
const ORG_B = 'org-b';
const ME = { party_type: 'principal' as const, party_id: 'user-payer' };
const OTHER = { party_type: 'principal' as const, party_id: 'user-other' };
const ON = { BP_FLAG_IDENTITY_RELATIONSHIPS: 'on' };
const OFF = {};

function rel(over: Partial<PayerRelationshipFact> = {}): PayerRelationshipFact {
  return {
    organization_id: ORG,
    learner_id: 'l-1',
    party_type: ME.party_type,
    party_id: ME.party_id,
    purpose: 'payer',
    state: 'active',
    effective_from: new Date('2026-01-01T00:00:00Z'),
    effective_to: null,
    ...over,
  };
}

function inv(over: Partial<InvoiceFact> = {}): InvoiceFact {
  return {
    id: 'inv-1',
    invoice_number: 'INV-1',
    student_id: 'l-1',
    organization_id: ORG,
    currency: 'KES',
    total_amount: '1500.00',
    amount_paid: '0.00',
    balance: '1500.00',
    due_date: new Date('2026-12-01'),
    status: 'issued',
    deleted_at: null,
    ...over,
  };
}

function enr(over: Partial<EnrolmentFact> = {}): EnrolmentFact {
  return {
    id: 'l-1',
    organization_id: ORG,
    current_status: 'active',
    withdrawal_date: null,
    deleted_at: null,
    ...over,
  };
}

function input(over: Partial<PayerEvaluationInput> = {}): PayerEvaluationInput {
  return {
    tenantOrganizationIds: [ORG, ORG_B],
    parties: [ME],
    relationships: [rel()],
    invoices: [inv()],
    enrolments: [enr()],
    at: AT,
    ...over,
  };
}

describe('FR-021 / US-21.9 payer per-item obligations', () => {
  it('the closed refusal vocabulary is exactly the four reasons', () => {
    expect([...PAYER_ITEM_REFUSAL_REASONS].sort()).toEqual([
      'currency_missing',
      'duplicate_payer_linkage',
      'enrolment_stale',
      'not_delegated',
    ]);
  });

  it('a delegated obligation is returned with its exact Decimal strings', () => {
    const view = evaluatePayerObligationItems(input());
    expect(view.refusals).toEqual([]);
    expect(view.items).toHaveLength(1);
    expect(view.items[0]).toMatchObject({
      invoice_id: 'inv-1',
      learner_id: 'l-1',
      currency: 'KES',
      total_amount: '1500.00',
      balance: '1500.00',
    });
  });

  it('currency_missing: a null, blank or malformed currency is refused, never defaulted', () => {
    for (const currency of [null, '', '  ', 'kes', 'KE', 'KESX']) {
      const view = evaluatePayerObligationItems(
        input({ invoices: [inv({ currency })] }),
      );
      expect(view.items).toEqual([]);
      expect(view.refusals).toEqual([
        { invoice_id: 'inv-1', reason: 'currency_missing' },
      ]);
    }
  });

  it('no zero amount is substituted for a missing total', () => {
    const view = evaluatePayerObligationItems(
      input({ invoices: [inv({ total_amount: null })] }),
    );
    expect(view.items).toEqual([]);
    expect(view.refusals[0].reason).toBe('currency_missing');
    expect(decimalString(null)).toBeNull();
    expect(decimalString(undefined)).toBeNull();
  });

  it('duplicate_payer_linkage: two live payers for one learner refuse; no first one is chosen', () => {
    const view = evaluatePayerObligationItems(
      input({
        relationships: [rel(), rel({ party_id: OTHER.party_id })],
      }),
    );
    expect(view.items).toEqual([]);
    expect(view.refusals).toEqual([
      { invoice_id: 'inv-1', reason: 'duplicate_payer_linkage' },
    ]);
  });

  it('duplicate_payer_linkage: the same principal holding two payer records also refuses', () => {
    const guardianParty = { party_type: 'guardian' as const, party_id: 'g-1' };
    const view = evaluatePayerObligationItems(
      input({
        parties: [guardianParty, ME],
        relationships: [
          rel(),
          rel({ party_type: 'guardian', party_id: 'g-1' }),
        ],
      }),
    );
    expect(view.refusals[0].reason).toBe('duplicate_payer_linkage');
  });

  it('an ended or disputed second payer is not a duplicate', () => {
    const view = evaluatePayerObligationItems(
      input({
        relationships: [
          rel(),
          rel({ party_id: OTHER.party_id, state: 'revoked' }),
          rel({ party_id: 'x', state: 'disputed' }),
          rel({ party_id: 'y', effective_to: new Date('2026-06-01') }),
        ],
      }),
    );
    expect(view.items).toHaveLength(1);
  });

  it('enrolment_stale: withdrawn, transferred, deleted or missing learner refuses', () => {
    const cases: Array<EnrolmentFact[]> = [
      [enr({ current_status: 'withdrawn' })],
      [enr({ withdrawal_date: new Date('2026-10-01') })],
      [enr({ organization_id: ORG_B })],
      [enr({ deleted_at: new Date('2026-10-01') })],
      [],
    ];
    for (const enrolments of cases) {
      const view = evaluatePayerObligationItems(input({ enrolments }));
      expect(view.items).toEqual([]);
      expect(view.refusals).toEqual([
        { invoice_id: 'inv-1', reason: 'enrolment_stale' },
      ]);
    }
  });

  it('not_delegated: no live payer relationship of this principal for (learner, school)', () => {
    const cases: Array<Partial<PayerEvaluationInput>> = [
      { relationships: [] },
      { relationships: [rel({ party_id: OTHER.party_id })] },
      { relationships: [rel({ learner_id: 'sibling' })] },
      { relationships: [rel({ organization_id: ORG_B })] },
      { relationships: [rel({ state: 'disputed' })] },
      { relationships: [rel({ effective_to: new Date('2026-06-01') })] },
      { relationships: [rel({ purpose: 'guardian' })] },
    ];
    for (const over of cases) {
      const view = evaluatePayerObligationItems(input(over));
      expect(view.items).toEqual([]);
      expect(view.refusals).toEqual([
        { invoice_id: 'inv-1', reason: 'not_delegated' },
      ]);
    }
  });

  it('an unknown, deleted or school-less invoice answers exactly like a foreign one', () => {
    for (const invoices of [
      [],
      [inv({ deleted_at: new Date('2026-10-01') })],
      [inv({ organization_id: null })],
      [inv({ organization_id: 'org-foreign' })],
    ]) {
      const view = evaluatePayerObligationItems(
        input({ invoices, requestedInvoiceIds: ['inv-1'] }),
      );
      expect(view).toEqual({
        items: [],
        refusals: [{ invoice_id: 'inv-1', reason: 'not_delegated' }],
      });
    }
  });

  it('each item gets its own verdict; one refusal never blocks or widens another', () => {
    const view = evaluatePayerObligationItems(
      input({
        relationships: [rel(), rel({ learner_id: 'l-2' })],
        invoices: [
          inv(),
          inv({ id: 'inv-2', currency: null }),
          inv({ id: 'inv-3', student_id: 'l-2' }),
          inv({ id: 'inv-4', student_id: 'l-9' }),
        ],
        enrolments: [enr()],
        requestedInvoiceIds: ['inv-1', 'inv-2', 'inv-3', 'inv-4'],
      }),
    );
    expect(view.items.map((i) => i.invoice_id)).toEqual(['inv-1']);
    expect(view.refusals).toEqual([
      { invoice_id: 'inv-2', reason: 'currency_missing' },
      { invoice_id: 'inv-3', reason: 'enrolment_stale' },
      { invoice_id: 'inv-4', reason: 'not_delegated' },
    ]);
  });

  it('currencies are never summed: each item keeps its own currency', () => {
    const view = evaluatePayerObligationItems(
      input({
        invoices: [
          inv(),
          inv({ id: 'inv-2', currency: 'UGX', total_amount: '9' }),
        ],
      }),
    );
    expect(view.items.map((i) => [i.currency, i.total_amount])).toEqual([
      ['KES', '1500.00'],
      ['UGX', '9'],
    ]);
    expect(Object.keys(view)).toEqual(['items', 'refusals']);
  });
});

describe('FR-024 sponsor isolation', () => {
  it('the sponsor purpose projects only the sponsorship proof', () => {
    expect(() => assertSponsorProjectsNoObligations()).not.toThrow();
  });

  it('a sponsor-only party never receives obligation items', () => {
    const view = evaluatePayerObligationItems(
      input({ relationships: [rel({ purpose: 'sponsor' })] }),
    );
    expect(view.items).toEqual([]);
    expect(view.refusals[0].reason).toBe('not_delegated');
  });

  it('a sponsor that also holds its own payer relationship sees only that delegation', () => {
    const view = evaluatePayerObligationItems(
      input({
        relationships: [rel({ purpose: 'sponsor' }), rel()],
        invoices: [inv(), inv({ id: 'inv-2', student_id: 'l-2' })],
      }),
    );
    expect(view.items.map((i) => i.invoice_id)).toEqual(['inv-1']);
    expect(view.refusals).toEqual([
      { invoice_id: 'inv-2', reason: 'not_delegated' },
    ]);
  });

  it('a sponsorship proof exposes no grade, family circumstance or obligation field', () => {
    for (const forbidden of [
      'grades',
      'consent_basis_ref',
      'custody_restriction_ref',
      'total_amount',
      'balance',
      'invoice_id',
    ]) {
      expect(SPONSORSHIP_PROOF_FIELDS).not.toContain(forbidden as never);
    }
    const proof = projectSponsorshipProof(
      {
        id: 'r-1',
        learner_id: 'l-1',
        organization_id: ORG,
        party_type: 'principal',
        party_id: 'sponsor-1',
        purpose: 'sponsor',
        state: 'active',
        effective_from: new Date('2026-01-01'),
        effective_to: null,
        proof_ref: 'proof-1',
        consent_basis_ref: 'family-hardship',
        custody_restriction_ref: 'court-order',
      } as never,
      AT,
    );
    expect(Object.keys(proof ?? {}).sort()).toEqual(
      [...SPONSORSHIP_PROOF_FIELDS].sort(),
    );
  });

  it('a payer row or an ended sponsorship projects no proof', () => {
    const base = {
      id: 'r-1',
      learner_id: 'l-1',
      organization_id: ORG,
      party_type: 'principal',
      party_id: 'p',
      state: 'active',
      effective_from: new Date('2026-01-01'),
      effective_to: null,
      proof_ref: 'proof-1',
    };
    expect(
      projectSponsorshipProof({ ...base, purpose: 'payer' }, AT),
    ).toBeNull();
    expect(
      projectSponsorshipProof(
        { ...base, purpose: 'sponsor', state: 'revoked' },
        AT,
      ),
    ).toBeNull();
  });
});

describe('resolvePayerObligationItems read path', () => {
  function reader(rows: {
    own?: unknown[];
    all?: unknown[];
    invoices?: unknown[];
    students?: unknown[];
  }) {
    const relCalls: Array<Record<string, any>> = [];
    let relCall = 0;
    const r = {
      learner_relationships: {
        findMany: jest.fn(async (args: Record<string, any>) => {
          relCalls.push(args);
          relCall += 1;
          return relCall === 1 ? (rows.own ?? []) : (rows.all ?? []);
        }),
      },
      invoices: { findMany: jest.fn(async () => rows.invoices ?? []) },
      students: { findMany: jest.fn(async () => rows.students ?? []) },
    };
    return { r, relCalls };
  }
  const dbRel = (over: Record<string, unknown> = {}) => ({
    tenant_id: T,
    ...rel(),
    ...over,
  });

  it('flag OFF: returns null and reads nothing (legacy path unchanged)', async () => {
    const { r } = reader({});
    const out = await resolvePayerObligationItems(
      r as never,
      { tenantId: T, organizationIds: [ORG], parties: [ME] },
      OFF,
    );
    expect(out).toBeNull();
    expect(r.learner_relationships.findMany).not.toHaveBeenCalled();
    expect(r.invoices.findMany).not.toHaveBeenCalled();
    expect(
      await resolvePayerObligationItems(
        r as never,
        { tenantId: T, organizationIds: [ORG], parties: [ME] },
        { BP_FLAG_IDENTITY_RELATIONSHIPS: 'true' },
      ),
    ).toBeNull();
  });

  it('flag ON: every query carries tenant AND organization predicates', async () => {
    const { r, relCalls } = reader({
      own: [dbRel()],
      all: [dbRel()],
      invoices: [inv()],
      students: [enr()],
    });
    const out = await resolvePayerObligationItems(
      r as never,
      { tenantId: T, organizationIds: [ORG], parties: [ME], at: AT },
      ON,
    );
    expect(out?.items).toHaveLength(1);
    for (const call of relCalls) {
      expect(call.where.tenant_id).toBe(T);
      expect(call.where.organization_id).toEqual({ in: [ORG] });
      expect(call.where.purpose).toBe('payer');
    }
    const invWhere = (r.invoices.findMany.mock.calls[0] as any[])[0].where;
    expect(invWhere.tenant_id).toBe(T);
    expect(invWhere.organization_id).toEqual({ in: [ORG] });
    // One probe row past the page of PAYER_ITEMS_MAX tells a full page from a
    // longer list (FR-002 completeness).
    expect((r.invoices.findMany.mock.calls[0] as any[])[0].take).toBe(
      PAYER_ITEMS_MAX + 1,
    );
    const stWhere = (r.students.findMany.mock.calls[0] as any[])[0].where;
    expect(stWhere.tenant_id).toBe(T);
    expect(stWhere.organization_id).toEqual({ in: [ORG] });
  });

  it('no all-students default: a principal without payer rows gets no items', async () => {
    const { r } = reader({ own: [], invoices: [inv()] });
    const out = await resolvePayerObligationItems(
      r as never,
      {
        tenantId: T,
        organizationIds: [ORG],
        parties: [ME],
        invoiceIds: ['inv-1'],
        at: AT,
      },
      ON,
    );
    expect(out).toEqual({
      items: [],
      refusals: [{ invoice_id: 'inv-1', reason: 'not_delegated' }],
    });
    expect(r.invoices.findMany).not.toHaveBeenCalled();
  });

  it('no school or no party answers nothing, deny by default', async () => {
    const { r } = reader({});
    for (const q of [
      { tenantId: T, organizationIds: [], parties: [ME] },
      { tenantId: T, organizationIds: [ORG], parties: [] },
    ]) {
      expect(await resolvePayerObligationItems(r as never, q, ON)).toEqual({
        items: [],
        refusals: [],
      });
    }
    expect(r.learner_relationships.findMany).not.toHaveBeenCalled();
  });

  it('more than 100 named items is refused before any read', async () => {
    const { r } = reader({});
    const ids = Array.from({ length: PAYER_ITEMS_MAX + 1 }, (_, i) => `i-${i}`);
    await expect(
      resolvePayerObligationItems(
        r as never,
        { tenantId: T, organizationIds: [ORG], parties: [ME], invoiceIds: ids },
        ON,
      ),
    ).rejects.toMatchObject({ code: 'RELATIONSHIP.INVALID' });
    expect(r.learner_relationships.findMany).not.toHaveBeenCalled();
  });

  it('read-only: ending payer or sponsor cannot write guardian rows or payments here', async () => {
    const { r } = reader({
      own: [dbRel()],
      all: [dbRel()],
      invoices: [inv()],
      students: [enr()],
    });
    const writes = {
      guardians: { update: jest.fn(), delete: jest.fn() },
      student_guardians: { update: jest.fn(), delete: jest.fn() },
      payments: { update: jest.fn(), create: jest.fn(), delete: jest.fn() },
    };
    await resolvePayerObligationItems(
      { ...r, ...writes } as never,
      { tenantId: T, organizationIds: [ORG], parties: [ME], at: AT },
      ON,
    );
    expect(Object.values(writes).length).toBeGreaterThan(0);
    for (const model of Object.values(writes)) {
      for (const fn of Object.values(model)) expect(fn).not.toHaveBeenCalled();
    }
  });
});

describe('withPayerItemRefusals response wiring', () => {
  const page = { data: [{ id: 'inv-1' }, { id: 'inv-2' }], meta: { limit: 2 } };

  it('null view (flag OFF or staff) returns the legacy page unchanged', () => {
    expect(withPayerItemRefusals(page, null)).toBe(page);
  });

  it('carries refusals next to the allowed rows and drops refused rows', () => {
    const out = withPayerItemRefusals(page, {
      items: [{ invoice_id: 'inv-1' } as never],
      refusals: [{ invoice_id: 'inv-2', reason: 'enrolment_stale' }],
    });
    expect(out).toEqual({
      data: [{ id: 'inv-1' }],
      meta: { limit: 2 },
      payer_item_refusals: [{ invoice_id: 'inv-2', reason: 'enrolment_stale' }],
    });
  });
});
