import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { LearnerRelationshipsService } from './learner-relationships.service';
import {
  narrowLearnersForPath,
  PICKUP_PATH_PROJECTION,
} from './learner-relationship-path-narrowing.helper';
import {
  evaluatePayerObligationItems,
  projectSponsorshipProof,
  resolvePayerObligationItems,
  SPONSORSHIP_PROOF_FIELDS,
} from './learner-relationship-payer-items.helper';
import {
  IDENTITY_RELATIONSHIPS_FLAG_ENV,
  resolveLiveLearnerSet,
} from './learner-relationship-live-set.helper';
import { INCIDENT_CONTACT_MINIMUM_FIELDS } from './learner-relationship.rules';

/**
 * BP-GUARDIAN-LINK-001 / US-21.8, BP-PAYER-LINK-001 and BP-SPONSOR-LINK-001 /
 * US-21.9, BP-PICKUP-LINK-001 and BP-EMERGENCY-CONTACT-LINK-001 / US-21.10,
 * BP-CAND-0203 / FR-011, BP-GLOBAL-AC-003 / FR-001, BP-GLOBAL-AC-004 / FR-003.
 *
 * The real LearnerRelationshipsService writes into an in-memory store whose
 * $transaction rolls back on failure, and the real path-narrowing, live-set
 * and payer-item helpers read the same store. Only the database is a double.
 */
const ON = { [IDENTITY_RELATIONSHIPS_FLAG_ENV]: 'on' };
const T = '0a000000-0000-4000-8000-00000000000a';
const T_OTHER = '0b000000-0000-4000-8000-00000000000b';
const ORG1 = '11111111-1111-4111-8111-111111111111';
const ORG2 = '22222222-2222-4222-8222-222222222222';
const L_A = 'a1000000-0000-4000-8000-0000000000a1'; // sibling A in ORG1
const L_B = 'b2000000-0000-4000-8000-0000000000b2'; // sibling B in ORG2
const L_X = 'c3000000-0000-4000-8000-0000000000c3'; // learner of another tenant
const GUARDIAN = 'd4000000-0000-4000-8000-0000000000d4';
const USER = 'e5000000-0000-4000-8000-0000000000e5'; // principal of GUARDIAN
const PAYER = 'f6000000-0000-4000-8000-0000000000f6';
const ACTOR = '66666666-6666-4666-8666-666666666666';
const DAY = 86_400_000;

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function matches(row: Row, where: Where | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') return (cond as Where[]).some((w) => matches(row, w));
    if (key === 'AND') return (cond as Where[]).every((w) => matches(row, w));
    const value = row[key] ?? null;
    if (cond === null || typeof cond !== 'object' || cond instanceof Date) {
      return cond instanceof Date
        ? value instanceof Date && value.getTime() === cond.getTime()
        : value === cond;
    }
    const c = cond as Record<string, unknown>;
    const time = (v: unknown) => (v instanceof Date ? v.getTime() : NaN);
    if ('in' in c && !(c.in as unknown[]).includes(value)) return false;
    if ('lte' in c && !(time(value) <= time(c.lte))) return false;
    if ('gt' in c && !(time(value) > time(c.gt))) return false;
    return true;
  });
}

function table(rows: Row[], uniqueOpen = false) {
  return {
    rows,
    findFirst: async (a: { where?: Where; select?: Row }) => {
      const hit = rows.find((r) => matches(r, a.where));
      return hit ? { ...hit } : null;
    },
    findMany: async (a: { where?: Where; take?: number }) =>
      rows
        .filter((r) => matches(r, a.where))
        .slice(0, a.take ?? 1000)
        .map((r) => ({ ...r })),
    create: async (a: { data: Row }) => {
      const row: Row = {
        id: randomUUID(),
        created_at: new Date(),
        ...a.data,
      };
      if (
        uniqueOpen &&
        rows.some(
          (r) =>
            r.learner_id === row.learner_id &&
            r.party_id === row.party_id &&
            r.purpose === row.purpose &&
            ['active', 'narrowed', 'disputed'].includes(r.state as string),
        )
      ) {
        throw new Prisma.PrismaClientKnownRequestError('unique', {
          code: 'P2002',
          clientVersion: 'test',
        });
      }
      rows.push(row);
      return { ...row };
    },
    updateMany: async (a: { where?: Where; data: Row }) => {
      const hits = rows.filter((r) => matches(r, a.where));
      hits.forEach((r) => Object.assign(r, a.data));
      return { count: hits.length };
    },
  };
}

function store() {
  const data = {
    students: [
      { id: L_A, tenant_id: T, organization_id: ORG1, deleted_at: null },
      { id: L_B, tenant_id: T, organization_id: ORG2, deleted_at: null },
      { id: L_X, tenant_id: T_OTHER, organization_id: ORG1, deleted_at: null },
    ] as Row[],
    guardians: [{ id: GUARDIAN, tenant_id: T, user_id: USER }] as Row[],
    profiles: [
      { id: PAYER, tenant_id: T },
      { id: USER, tenant_id: T },
    ] as Row[],
    organizations: [
      { id: ORG1, tenant_id: T },
      { id: ORG2, tenant_id: T },
    ] as Row[],
    learner_relationships: [] as Row[],
    learner_relationship_versions: [] as Row[],
    learner_relationship_outbox: [] as Row[],
    audit_logs: [] as Row[],
    invoices: [] as Row[],
  };
  let failOn: string | null = null;
  function api(d: typeof data) {
    return {
      students: table(d.students),
      guardians: table(d.guardians),
      profiles: table(d.profiles),
      organizations: table(d.organizations),
      learner_relationships: table(d.learner_relationships, true),
      learner_relationship_versions: table(d.learner_relationship_versions),
      learner_relationship_outbox: table(d.learner_relationship_outbox),
      invoices: table(d.invoices),
      ...auditFactsFake(),
      audit_logs: {
        ...table(d.audit_logs),
        create: async (a: { data: Row }) => {
          if (failOn && a.data.action === failOn) {
            throw new Error('audit write failed');
          }
          d.audit_logs.push({ ...a.data });
          return a.data;
        },
      },
    };
  }
  const prisma = {
    ...api(data),
    // Commit only when the callback resolves; otherwise restore the snapshot.
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      const before = structuredClone(data);
      try {
        return await fn(api(data));
      } catch (error) {
        for (const key of Object.keys(data) as Array<keyof typeof data>) {
          data[key].splice(0, data[key].length, ...before[key]);
        }
        throw error;
      }
    },
  };
  return {
    data,
    prisma,
    failAuditOn: (action: string | null) => {
      failOn = action;
    },
  };
}

type Store = ReturnType<typeof store>;
const ctx = (organizationIds: string[] = [ORG1, ORG2], tenantId = T) => ({
  tenantId,
  actorUserId: ACTOR,
  scope: { tenantWide: false, organizationIds },
});
const service = (s: Store) =>
  new LearnerRelationshipsService(s.prisma as never);
const reader = (s: Store) => s.prisma as never;
const past = () => new Date(Date.now() - 30 * DAY).toISOString();

async function establish(
  s: Store,
  learner: string,
  purpose: string,
  party: { type: 'guardian' | 'principal'; id: string },
  over: Record<string, unknown> = {},
) {
  return service(s).establish(ctx(), {
    intent_id: randomUUID(),
    learner_id: learner,
    party_type: party.type,
    party_id: party.id,
    purpose,
    effective_from: past(),
    proof_ref: 'proof:doc-1',
    ...over,
  } as never);
}
const asGuardian = { type: 'guardian' as const, id: GUARDIAN };
const asPayer = { type: 'principal' as const, id: PAYER };

const revoke = (s: Store, rel: { id: string; version: number }) =>
  service(s).transition(ctx(), rel.id, {
    intent_id: randomUUID(),
    transition: 'revoke',
    expected_version: rel.version,
  } as never);

const kept = (
  s: Store,
  user: string,
  candidates: string[],
  projection: Parameters<typeof narrowLearnersForPath>[5],
  at?: Date,
) =>
  narrowLearnersForPath(
    reader(s),
    T,
    [ORG1, ORG2],
    user,
    candidates,
    projection,
    {
      env: ON,
      at,
    },
  );

describe('BP-GUARDIAN-LINK-001 US-21.8 guardian relationships per learner and purpose', () => {
  it('BP-GUARDIAN-LINK-001 US-21.8: revoking one sibling gates only that learner and a forged child list can only narrow', async () => {
    const s = store();
    const a = await establish(s, L_A, 'guardian', asGuardian);
    await establish(s, L_B, 'guardian', asGuardian);
    const forged = [L_A, L_B, L_X, randomUUID()];
    expect(await kept(s, USER, forged, 'learner_summary')).toEqual([L_A, L_B]);

    await revoke(s, a);
    expect(await kept(s, USER, forged, 'learner_summary')).toEqual([L_B]);
    // History is kept: the revoked row and its versions still exist.
    const row = s.data.learner_relationships.find((r) => r.id === a.id);
    expect(row).toMatchObject({ state: 'revoked', version: 2 });
    expect(
      s.data.learner_relationship_versions
        .filter((v) => v.relationship_id === a.id)
        .map((v) => v.transition),
    ).toEqual(['establish', 'revoke']);
  });

  it('BP-GUARDIAN-LINK-001 US-21.8: a custody dispute holds that learner only and keeps the disputed record as history', async () => {
    const s = store();
    await establish(s, L_A, 'guardian', asGuardian);
    const b = await establish(s, L_B, 'guardian', asGuardian);
    await service(s).transition(ctx(), b.id, {
      intent_id: randomUUID(),
      transition: 'dispute',
      expected_version: b.version,
      evidence_ref: 'custody:case-9',
    } as never);
    expect(await kept(s, USER, [L_A, L_B], 'learner_summary')).toEqual([L_A]);
    expect(
      s.data.learner_relationships.find((r) => r.id === b.id),
    ).toMatchObject({ state: 'disputed' });
    // A disputed record is a hold, not a revocation: it cannot be narrowed.
    await expect(
      service(s).transition(ctx(), b.id, {
        intent_id: randomUUID(),
        transition: 'narrow',
        expected_version: 2,
        effective_to: new Date(Date.now() + DAY).toISOString(),
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.RELATIONSHIP_INVALID });
  });

  it('BP-GUARDIAN-LINK-001 US-21.8: effective time bounds each projection, narrowing only shortens and the learner stays in its own school', async () => {
    const s = store();
    const future = new Date(Date.now() + 10 * DAY);
    await establish(s, L_A, 'guardian', asGuardian, {
      effective_from: future.toISOString(),
    });
    expect(await kept(s, USER, [L_A], 'learner_summary')).toEqual([]);
    expect(
      await kept(
        s,
        USER,
        [L_A],
        'learner_summary',
        new Date(future.getTime() + 1),
      ),
    ).toEqual([L_A]);

    const b = await establish(s, L_B, 'guardian', asGuardian);
    const end = new Date(Date.now() + 5 * DAY);
    const narrowed = await service(s).transition(ctx(), b.id, {
      intent_id: randomUUID(),
      transition: 'narrow',
      expected_version: b.version,
      effective_to: end.toISOString(),
    } as never);
    expect(narrowed).toMatchObject({ state: 'narrowed', version: 2 });
    expect(await kept(s, USER, [L_B], 'learner_summary')).toEqual([L_B]);
    expect(
      await kept(
        s,
        USER,
        [L_B],
        'learner_summary',
        new Date(end.getTime() + 1),
      ),
    ).toEqual([]);
    // Lengthening is refused and changes nothing.
    await expect(
      service(s).transition(ctx(), b.id, {
        intent_id: randomUUID(),
        transition: 'narrow',
        expected_version: 2,
        effective_to: new Date(end.getTime() + DAY).toISOString(),
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.RELATIONSHIP_INVALID });
    // A caller scoped to ORG1 cannot establish for the sibling-school learner.
    await expect(
      service(s).establish(ctx([ORG1]), {
        intent_id: randomUUID(),
        learner_id: L_B,
        party_type: 'guardian',
        party_id: GUARDIAN,
        purpose: 'guardian',
        effective_from: past(),
        proof_ref: 'proof:doc-2',
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.RELATIONSHIP_NOT_FOUND });
  });
});

describe('BP-PAYER-LINK-001 US-21.9 payer purpose independent of guardian authority', () => {
  const invoice = (
    id: string,
    learner: string,
    org: string,
    over: Row = {},
  ) => ({
    id,
    invoice_number: id,
    student_id: learner,
    organization_id: org,
    tenant_id: T,
    currency: 'KES',
    total_amount: '100.00',
    amount_paid: '0.00',
    balance: '100.00',
    due_date: null,
    status: 'sent',
    deleted_at: null,
    ...over,
  });
  const items = (s: Store, ids: string[]) =>
    resolvePayerObligationItems(
      reader(s),
      {
        tenantId: T,
        organizationIds: [ORG1, ORG2],
        parties: [{ party_type: 'principal', party_id: PAYER }],
        invoiceIds: ids,
      },
      ON,
    );

  it('BP-PAYER-LINK-001 US-21.9: the payer sees only delegated obligations and every other item is one identical refusal', async () => {
    const s = store();
    s.data.students.forEach((l) =>
      Object.assign(l, { current_status: 'active', withdrawal_date: null }),
    );
    await establish(s, L_A, 'payer', asPayer);
    s.data.invoices.push(
      invoice('inv-a', L_A, ORG1),
      invoice('inv-b', L_B, ORG2),
      invoice('inv-x', L_X, ORG1, { tenant_id: T_OTHER }),
    );
    const view = await items(s, ['inv-a', 'inv-b', 'inv-x', 'inv-missing']);
    expect(view?.items.map((i) => i.invoice_id)).toEqual(['inv-a']);
    expect(view?.items[0]).toMatchObject({
      currency: 'KES',
      total_amount: '100.00',
    });
    expect(view?.refusals).toEqual([
      { invoice_id: 'inv-b', reason: 'not_delegated' },
      { invoice_id: 'inv-x', reason: 'not_delegated' },
      { invoice_id: 'inv-missing', reason: 'not_delegated' },
    ]);
  });

  it('BP-PAYER-LINK-001 US-21.9: ending the payer link removes obligations only; guardian authority and settled history are unchanged', async () => {
    const s = store();
    s.data.students.forEach((l) =>
      Object.assign(l, { current_status: 'active', withdrawal_date: null }),
    );
    const guardianLink = await establish(s, L_A, 'guardian', asGuardian);
    const payerLink = await establish(s, L_A, 'payer', asGuardian);
    s.data.invoices.push(
      invoice('inv-a', L_A, ORG1, { amount_paid: '40.00', balance: '60.00' }),
    );
    const before = await resolvePayerObligationItems(
      reader(s),
      {
        tenantId: T,
        organizationIds: [ORG1],
        parties: [{ party_type: 'guardian', party_id: GUARDIAN }],
        invoiceIds: ['inv-a'],
      },
      ON,
    );
    expect(before?.items).toHaveLength(1);

    await revoke(s, payerLink);
    const after = await resolvePayerObligationItems(
      reader(s),
      {
        tenantId: T,
        organizationIds: [ORG1],
        parties: [{ party_type: 'guardian', party_id: GUARDIAN }],
        invoiceIds: ['inv-a'],
      },
      ON,
    );
    expect(after?.items).toEqual([]);
    expect(after?.refusals).toEqual([
      { invoice_id: 'inv-a', reason: 'not_delegated' },
    ]);
    // Guardian authority is untouched and the ended payer link stays as history.
    expect(await kept(s, USER, [L_A], 'learner_summary')).toEqual([L_A]);
    expect(
      s.data.learner_relationships.find((r) => r.id === guardianLink.id),
    ).toMatchObject({ state: 'active', version: 1 });
    expect(
      s.data.learner_relationship_versions
        .filter((v) => v.relationship_id === payerLink.id)
        .map((v) => v.transition),
    ).toEqual(['establish', 'revoke']);
  });

  it('BP-PAYER-LINK-001 US-21.9: a payer who is not a guardian gets no pickup, guardian or clinical projection', async () => {
    const s = store();
    await establish(s, L_A, 'payer', asPayer);
    for (const projection of [
      PICKUP_PATH_PROJECTION,
      'learner_summary',
      'incident_contact_minimum',
      'sponsorship_proof',
    ] as const) {
      expect(await kept(s, PAYER, [L_A], projection)).toEqual([]);
    }
    // Positive control: the one projection a payer owns is answered.
    expect(await kept(s, PAYER, [L_A], 'delegated_obligations')).toEqual([L_A]);
    // The payer purpose is held by a principal party, resolved by user id only.
    expect(
      await resolveLiveLearnerSet(reader(s), {
        tenantId: T,
        organizationIds: [ORG1],
        parties: [{ party_type: 'principal', party_id: PAYER }],
        purpose: 'payer',
        at: new Date(),
      }),
    ).toEqual([L_A]);
  });

  it('BP-PAYER-LINK-001 US-21.9 FR-001: a live payer link in a school outside the authorised schools never delegates the item', async () => {
    const s = store();
    s.data.students.forEach((l) =>
      Object.assign(l, { current_status: 'active', withdrawal_date: null }),
    );
    await establish(s, L_A, 'payer', asPayer);
    await establish(s, L_B, 'payer', asPayer); // live payer link in ORG2
    s.data.invoices.push(invoice('inv-b', L_B, ORG2));
    const find = jest.spyOn(s.prisma.learner_relationships, 'findMany');
    const view = await resolvePayerObligationItems(
      reader(s),
      {
        tenantId: T,
        organizationIds: [ORG1],
        parties: [{ party_type: 'principal', party_id: PAYER }],
        invoiceIds: ['inv-b'],
      },
      ON,
    );
    expect(view?.items).toEqual([]);
    expect(view?.refusals).toEqual([
      { invoice_id: 'inv-b', reason: 'not_delegated' },
    ]);
    // Every relationship read carries the authorised-school predicate itself.
    expect(find).toHaveBeenCalled();
    for (const [args] of find.mock.calls) {
      expect((args as { where: Where }).where.organization_id).toEqual({
        in: [ORG1],
      });
    }
    // Pure evaluation also refuses an out-of-scope school's live link.
    const pure = evaluatePayerObligationItems({
      tenantOrganizationIds: [ORG1],
      parties: [{ party_type: 'principal', party_id: PAYER }],
      relationships: s.data.learner_relationships.map((r) => ({
        organization_id: r.organization_id,
        learner_id: r.learner_id,
        party_type: r.party_type,
        party_id: r.party_id,
        purpose: r.purpose,
        state: r.state,
        effective_from: r.effective_from,
        effective_to: r.effective_to,
      })) as never,
      invoices: [invoice('inv-b', L_B, ORG2)] as never,
      enrolments: [] as never,
      requestedInvoiceIds: ['inv-b'],
      at: new Date(),
    });
    expect(pure.items).toEqual([]);
    expect(pure.refusals).toEqual([
      { invoice_id: 'inv-b', reason: 'not_delegated' },
    ]);
    find.mockRestore();
  });

  it('BP-PAYER-LINK-001 US-21.9: a missing currency, a duplicate payer linkage and a stale enrolment are each a visible per-item refusal', async () => {
    const s = store();
    s.data.students.forEach((l) =>
      Object.assign(l, { current_status: 'active', withdrawal_date: null }),
    );
    await establish(s, L_A, 'payer', asPayer);
    await establish(s, L_B, 'payer', asPayer);
    s.data.invoices.push(
      invoice('inv-nocurrency', L_A, ORG1, { currency: null }),
      invoice('inv-ok', L_B, ORG2),
    );
    const view = await items(s, ['inv-nocurrency', 'inv-ok']);
    expect(view?.items.map((i) => i.invoice_id)).toEqual(['inv-ok']);
    expect(view?.refusals).toEqual([
      { invoice_id: 'inv-nocurrency', reason: 'currency_missing' },
    ]);

    // A second live payer for the same learner refuses; none is chosen.
    s.data.profiles.push({ id: 'payer-2', tenant_id: T });
    await establish(s, L_B, 'payer', { type: 'principal', id: 'payer-2' });
    const dup = await items(s, ['inv-ok']);
    expect(dup?.items).toEqual([]);
    expect(dup?.refusals).toEqual([
      { invoice_id: 'inv-ok', reason: 'duplicate_payer_linkage' },
    ]);

    // Withdrawn learner: stale enrolment refuses, evaluated purely.
    const stale = evaluatePayerObligationItems({
      tenantOrganizationIds: [ORG2],
      parties: [{ party_type: 'principal', party_id: PAYER }],
      relationships: [
        {
          organization_id: ORG2,
          learner_id: L_B,
          party_type: 'principal',
          party_id: PAYER,
          purpose: 'payer',
          state: 'active',
          effective_from: new Date(Date.now() - DAY),
          effective_to: null,
        },
      ],
      invoices: [invoice('inv-ok', L_B, ORG2)] as never,
      enrolments: [
        {
          id: L_B,
          organization_id: ORG2,
          current_status: 'withdrawn',
          withdrawal_date: new Date(Date.now() - DAY),
          deleted_at: null,
        },
      ] as never,
      requestedInvoiceIds: ['inv-ok'],
      at: new Date(),
    });
    expect(stale.refusals).toEqual([
      { invoice_id: 'inv-ok', reason: 'enrolment_stale' },
    ]);

    // Active enrolment recorded in a different school than the invoice's.
    const elsewhere = evaluatePayerObligationItems({
      tenantOrganizationIds: [ORG1, ORG2],
      parties: [{ party_type: 'principal', party_id: PAYER }],
      relationships: [
        {
          organization_id: ORG2,
          learner_id: L_B,
          party_type: 'principal',
          party_id: PAYER,
          purpose: 'payer',
          state: 'active',
          effective_from: new Date(Date.now() - DAY),
          effective_to: null,
        },
      ],
      invoices: [invoice('inv-ok', L_B, ORG2)] as never,
      enrolments: [
        {
          id: L_B,
          organization_id: ORG1,
          current_status: 'active',
          withdrawal_date: null,
          deleted_at: null,
        },
      ] as never,
      requestedInvoiceIds: ['inv-ok'],
      at: new Date(),
    });
    expect(elsewhere.items).toEqual([]);
    expect(elsewhere.refusals).toEqual([
      { invoice_id: 'inv-ok', reason: 'enrolment_stale' },
    ]);
  });
});

describe('BP-SPONSOR-LINK-001 US-21.9 sponsor purpose independent of guardian and payer grants', () => {
  it('BP-SPONSOR-LINK-001 US-21.9: a sponsorship proof exposes only proof fields and a sponsor sees no grade, family or obligation item', async () => {
    const s = store();
    s.data.invoices.push({
      id: 'inv-a',
      invoice_number: 'inv-a',
      student_id: L_A,
      organization_id: ORG1,
      tenant_id: T,
      currency: 'KES',
      total_amount: '100.00',
      status: 'sent',
      deleted_at: null,
    });
    const sponsor = await establish(s, L_A, 'sponsor', asPayer);
    const row = s.data.learner_relationships.find((r) => r.id === sponsor.id)!;
    const proof = projectSponsorshipProof(
      {
        ...(row as never),
        // Extra columns a careless projection could leak.
        custody_restriction_ref: 'custody:case-1',
        consent_basis_ref: 'consent:1',
        grades: [90],
      } as never,
      new Date(),
    );
    expect(Object.keys(proof ?? {}).sort()).toEqual(
      [...SPONSORSHIP_PROOF_FIELDS].sort(),
    );
    expect(JSON.stringify(proof)).not.toMatch(/custody|consent|grade|invoice/);

    const view = await resolvePayerObligationItems(
      reader(s),
      {
        tenantId: T,
        organizationIds: [ORG1],
        parties: [{ party_type: 'principal', party_id: PAYER }],
        invoiceIds: ['inv-a'],
      },
      ON,
    );
    expect(view?.items).toEqual([]);
    expect(await kept(s, PAYER, [L_A], 'learner_summary')).toEqual([]);
    expect(await kept(s, PAYER, [L_A], 'sponsorship_proof')).toEqual([L_A]);
  });

  it('BP-SPONSOR-LINK-001 US-21.9: ending sponsorship leaves payer and guardian links intact and proves nothing afterwards', async () => {
    const s = store();
    const sponsor = await establish(s, L_A, 'sponsor', asPayer);
    await establish(s, L_A, 'payer', asPayer);
    await establish(s, L_A, 'guardian', asGuardian);
    await revoke(s, sponsor);
    const row = s.data.learner_relationships.find((r) => r.id === sponsor.id)!;
    expect(row.state).toBe('revoked');
    expect(projectSponsorshipProof(row as never, new Date())).toBeNull();
    expect(await kept(s, PAYER, [L_A], 'sponsorship_proof')).toEqual([]);
    expect(await kept(s, PAYER, [L_A], 'delegated_obligations')).toEqual([L_A]);
    expect(await kept(s, USER, [L_A], 'learner_summary')).toEqual([L_A]);
    // Provenance is kept as history, never deleted.
    expect(
      s.data.learner_relationship_versions
        .filter((v) => v.relationship_id === sponsor.id)
        .map((v) => v.transition),
    ).toEqual(['establish', 'revoke']);
  });
});

describe('BP-PICKUP-LINK-001 US-21.10 pickup grants only its own purpose', () => {
  it('BP-PICKUP-LINK-001 US-21.10: guardian and payer roles never authorize pickup; only a live pickup relationship does', async () => {
    const s = store();
    await establish(s, L_A, 'guardian', asGuardian);
    await establish(s, L_A, 'payer', asGuardian);
    expect(await kept(s, USER, [L_A], PICKUP_PATH_PROJECTION)).toEqual([]);
    await establish(s, L_A, 'pickup', asGuardian);
    expect(await kept(s, USER, [L_A], PICKUP_PATH_PROJECTION)).toEqual([L_A]);
    // Wrong learner: the same party holds pickup for A only.
    expect(await kept(s, USER, [L_B], PICKUP_PATH_PROJECTION)).toEqual([]);
  });

  it('BP-PICKUP-LINK-001 US-21.10: a disputed custody, an expired interval and a revocation each deny pickup while financial access is unchanged', async () => {
    const s = store();
    s.data.students.forEach((l) =>
      Object.assign(l, { current_status: 'active', withdrawal_date: null }),
    );
    s.data.invoices.push({
      id: 'inv-a',
      invoice_number: 'inv-a',
      student_id: L_A,
      organization_id: ORG1,
      tenant_id: T,
      currency: 'KES',
      total_amount: '10.00',
      status: 'sent',
      deleted_at: null,
    });
    await establish(s, L_A, 'payer', asGuardian);
    const pickup = await establish(s, L_A, 'pickup', asGuardian);
    const expired = await establish(s, L_B, 'pickup', asGuardian, {
      effective_from: new Date(Date.now() - 20 * DAY).toISOString(),
      effective_to: new Date(Date.now() - 10 * DAY).toISOString(),
    });
    void expired;
    expect(await kept(s, USER, [L_A], PICKUP_PATH_PROJECTION)).toEqual([L_A]);
    // Expired interval.
    expect(await kept(s, USER, [L_B], PICKUP_PATH_PROJECTION)).toEqual([]);
    // Disputed custody.
    const disputed = await service(s).transition(ctx(), pickup.id, {
      intent_id: randomUUID(),
      transition: 'dispute',
      expected_version: pickup.version,
    } as never);
    expect(await kept(s, USER, [L_A], PICKUP_PATH_PROJECTION)).toEqual([]);
    // Revocation (after a dispute) stays denied.
    await revoke(s, disputed);
    expect(await kept(s, USER, [L_A], PICKUP_PATH_PROJECTION)).toEqual([]);
    // Independent financial access is unchanged.
    const finance = await resolvePayerObligationItems(
      reader(s),
      {
        tenantId: T,
        organizationIds: [ORG1],
        parties: [{ party_type: 'guardian', party_id: GUARDIAN }],
        invoiceIds: ['inv-a'],
      },
      ON,
    );
    expect(finance?.items.map((i) => i.invoice_id)).toEqual(['inv-a']);
  });
});

describe('BP-EMERGENCY-CONTACT-LINK-001 US-21.10 emergency contact minimum projection', () => {
  it('BP-EMERGENCY-CONTACT-LINK-001 US-21.10: an emergency contact receives only the minimum incident projection and no grade, health, payer or pickup access', async () => {
    const s = store();
    await establish(s, L_A, 'emergency_contact', asGuardian);
    expect(await kept(s, USER, [L_A], 'incident_contact_minimum')).toEqual([
      L_A,
    ]);
    for (const projection of [
      'learner_summary',
      'delegated_obligations',
      PICKUP_PATH_PROJECTION,
      'sponsorship_proof',
    ] as const) {
      expect(await kept(s, USER, [L_A], projection)).toEqual([]);
    }
    // Wrong learner and sibling-school learner are never answered.
    expect(await kept(s, USER, [L_B, L_X], 'incident_contact_minimum')).toEqual(
      [],
    );
    expect([...INCIDENT_CONTACT_MINIMUM_FIELDS]).toEqual([
      'learner_id',
      'relationship_id',
      'purpose',
    ]);
  });

  it('BP-EMERGENCY-CONTACT-LINK-001 US-21.10: revoking emergency contact leaves pickup and payer untouched, and the reverse', async () => {
    const s = store();
    const emergency = await establish(s, L_A, 'emergency_contact', asGuardian);
    const pickup = await establish(s, L_A, 'pickup', asGuardian);
    await establish(s, L_A, 'payer', asGuardian);
    await revoke(s, emergency);
    expect(await kept(s, USER, [L_A], 'incident_contact_minimum')).toEqual([]);
    expect(await kept(s, USER, [L_A], PICKUP_PATH_PROJECTION)).toEqual([L_A]);
    expect(await kept(s, USER, [L_A], 'delegated_obligations')).toEqual([L_A]);
    await revoke(s, pickup);
    expect(await kept(s, USER, [L_A], PICKUP_PATH_PROJECTION)).toEqual([]);
    expect(await kept(s, USER, [L_A], 'delegated_obligations')).toEqual([L_A]);
  });
});

describe('BP-CAND-0203 FR-011 idempotent versioned transitions committed with audit and outbox', () => {
  it('BP-CAND-0203 FR-011: each transition appends one version, one audit fact and one outbox row, and a replayed intent adds nothing', async () => {
    const s = store();
    const rel = await establish(s, L_A, 'guardian', asGuardian);
    const intent = randomUUID();
    const body = {
      intent_id: intent,
      transition: 'dispute',
      expected_version: rel.version,
    } as never;
    const first = await service(s).transition(ctx(), rel.id, body);
    expect(first).toMatchObject({ state: 'disputed', version: 2 });
    const again = await service(s).transition(ctx(), rel.id, body);
    expect(again).toMatchObject({ state: 'disputed', version: 2 });
    const versions = s.data.learner_relationship_versions.filter(
      (v) => v.relationship_id === rel.id,
    );
    expect(versions.map((v) => v.version)).toEqual([1, 2]);
    expect(s.data.audit_logs.map((a) => a.action)).toEqual([
      'relationship.created',
      'relationship.disputed',
    ]);
    expect(s.data.learner_relationship_outbox).toHaveLength(2);
  });

  it('BP-CAND-0203 FR-011: an audit failure rolls the whole change back so no state change exists without provenance', async () => {
    const s = store();
    const rel = await establish(s, L_A, 'guardian', asGuardian);
    s.failAuditOn('relationship.revoked');
    await expect(revoke(s, rel)).rejects.toThrow('audit write failed');
    expect(
      s.data.learner_relationships.find((r) => r.id === rel.id),
    ).toMatchObject({ state: 'active', version: 1 });
    expect(s.data.learner_relationship_versions).toHaveLength(1);
    expect(s.data.learner_relationship_outbox).toHaveLength(1);
    // Positive counterpart: without the failure the same revoke commits.
    s.failAuditOn(null);
    await revoke(s, rel);
    expect(
      s.data.learner_relationships.find((r) => r.id === rel.id),
    ).toMatchObject({ state: 'revoked', version: 2 });
    expect(s.data.learner_relationship_outbox).toHaveLength(2);
  });

  it('BP-CAND-0203 FR-011: a stale expected version and a terminal state refuse every further transition', async () => {
    const s = store();
    const rel = await establish(s, L_A, 'guardian', asGuardian);
    await expect(
      service(s).transition(ctx(), rel.id, {
        intent_id: randomUUID(),
        transition: 'dispute',
        expected_version: 7,
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.RELATIONSHIP_CONFLICT });
    await revoke(s, rel);
    await expect(
      service(s).transition(ctx(), rel.id, {
        intent_id: randomUUID(),
        transition: 'dispute',
        expected_version: 2,
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.RELATIONSHIP_INVALID });
    expect(s.data.learner_relationship_versions).toHaveLength(2);
  });
});

describe('BP-GLOBAL-AC-003 FR-001 scope is derived from the server and every query is predicated', () => {
  it('BP-GLOBAL-AC-003 FR-001: a foreign-tenant, sibling-school or missing relationship and learner are one uniform not-found with no effect and one redacted denial fact each', async () => {
    const s = store();
    const rel = await establish(s, L_B, 'guardian', asGuardian);
    const effects = () =>
      s.data.learner_relationship_versions.length +
      s.data.learner_relationship_outbox.length +
      s.data.learner_relationships.length;
    const effectsBefore = effects();
    const auditBefore = s.data.audit_logs.length;
    const attempts: Array<() => Promise<unknown>> = [
      // Caller scoped to ORG1 reads and changes a record of sibling school ORG2.
      () => service(s).read(ctx([ORG1]), rel.id),
      () =>
        service(s).transition(ctx([ORG1]), rel.id, {
          intent_id: randomUUID(),
          transition: 'dispute',
          expected_version: 1,
        } as never),
      // Another tenant's caller with a valid-looking id.
      () => service(s).read(ctx([ORG1, ORG2], T_OTHER), rel.id),
      () => service(s).list(ctx([ORG1]), L_B, {} as never),
      () => service(s).list(ctx([ORG1, ORG2]), L_X, {} as never),
      () => service(s).read(ctx(), randomUUID()),
    ];
    for (const attempt of attempts) {
      await expect(attempt()).rejects.toMatchObject({
        code: ErrorCode.RELATIONSHIP_NOT_FOUND,
        message: 'Relationship or learner not found.',
      });
    }
    expect(effects()).toBe(effectsBefore);
    const denials = s.data.audit_logs.slice(auditBefore);
    expect(denials).toHaveLength(attempts.length);
    for (const fact of denials) {
      expect(fact).toMatchObject({
        action: 'identity.access.denied',
        status: 'denied',
        user_id: null,
        school_id: null,
        resource_id: null,
        changes: { reason_class: 'out_of_scope' },
      });
    }
    // The fact names only the caller's own session tenant, never an id asked for.
    expect(denials.map((f) => f.tenant_id).sort()).toEqual(
      [T, T, T, T, T, T_OTHER].sort(),
    );
    const text = JSON.stringify(denials);
    for (const secret of [rel.id, L_B, L_X, ORG1, ORG2, ACTOR]) {
      expect(text).not.toContain(secret);
    }
    // Positive counterpart: the in-scope caller reads the same record and
    // leaves no denial fact.
    await expect(service(s).read(ctx(), rel.id)).resolves.toMatchObject({
      id: rel.id,
    });
    await expect(
      service(s).list(ctx(), L_B, {} as never),
    ).resolves.toMatchObject({ complete: true, items: [{ id: rel.id }] });
    expect(s.data.audit_logs.slice(auditBefore)).toHaveLength(attempts.length);
  });

  it('BP-GLOBAL-AC-003 FR-001: a failing denial-log write never turns the uniform denial into a success or a different error', async () => {
    const s = store();
    s.failAuditOn('identity.access.denied');
    await expect(service(s).read(ctx(), randomUUID())).rejects.toMatchObject({
      code: ErrorCode.RELATIONSHIP_NOT_FOUND,
    });
  });

  it('BP-GLOBAL-AC-003 FR-001: the live set ignores a widened school list, a foreign tenant and an unknown party', async () => {
    const s = store();
    await establish(s, L_A, 'guardian', asGuardian);
    await establish(s, L_B, 'guardian', asGuardian);
    const live = (organizationIds: string[], tenantId = T) =>
      resolveLiveLearnerSet(reader(s), {
        tenantId,
        organizationIds,
        parties: [{ party_type: 'guardian', party_id: GUARDIAN }],
        purpose: 'guardian',
        at: new Date(),
      });
    expect(await live([ORG1])).toEqual([L_A]);
    expect(await live([ORG1, ORG2])).toEqual([L_A, L_B]);
    expect(await live([ORG1, ORG2], T_OTHER)).toEqual([]);
    expect(await live([])).toEqual([]);
  });

  it('BP-GLOBAL-AC-003 FR-001: the live set answers only the asked purpose, never another purpose of the same party and learner', async () => {
    const s = store();
    const asSponsor = { type: 'principal' as const, id: PAYER };
    await establish(s, L_A, 'guardian', asGuardian);
    await establish(s, L_A, 'sponsor', asSponsor);
    await establish(s, L_B, 'payer', asPayer);
    const live = (
      purpose: 'payer' | 'guardian' | 'sponsor',
      party: { type: 'guardian' | 'principal'; id: string },
    ) =>
      resolveLiveLearnerSet(reader(s), {
        tenantId: T,
        organizationIds: [ORG1, ORG2],
        parties: [{ party_type: party.type, party_id: party.id }],
        purpose,
        at: new Date(),
      });
    // Guardian and sponsor rows exist for L_A but do not answer 'payer'.
    expect(await live('payer', asGuardian)).toEqual([]);
    expect(await live('payer', asSponsor)).toEqual([L_B]);
    expect(await live('guardian', asGuardian)).toEqual([L_A]);
    // A payer row for the same party does not answer guardian or sponsor.
    expect(await live('guardian', asPayer)).toEqual([]);
    expect(await live('sponsor', asPayer)).toEqual([L_A]);
    expect(await live('sponsor', asGuardian)).toEqual([]);
  });
});

describe('BP-GLOBAL-AC-004 FR-003 durable idempotency bound to operation, actor and content', () => {
  it('BP-GLOBAL-AC-004 FR-003: the same intent and content reproduces the first effect and different content is a conflict that changes nothing', async () => {
    const s = store();
    const intent = randomUUID();
    const body = {
      intent_id: intent,
      learner_id: L_A,
      party_type: 'guardian',
      party_id: GUARDIAN,
      purpose: 'guardian',
      effective_from: past(),
      proof_ref: 'proof:doc-1',
    } as never;
    const first = await service(s).establish(ctx(), body);
    const retry = await service(s).establish(ctx(), body);
    expect(retry.id).toBe(first.id);
    expect(s.data.learner_relationships).toHaveLength(1);
    expect(s.data.learner_relationship_versions).toHaveLength(1);
    await expect(
      service(s).establish(ctx(), {
        ...(body as object),
        purpose: 'pickup',
      } as never),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    expect(s.data.learner_relationships).toHaveLength(1);
  });

  it('BP-GLOBAL-AC-004 FR-003: a second open record for the same learner, party and purpose is a conflict, not a duplicate effect', async () => {
    const s = store();
    await establish(s, L_A, 'guardian', asGuardian);
    await expect(
      establish(s, L_A, 'guardian', asGuardian),
    ).rejects.toMatchObject({ code: ErrorCode.RELATIONSHIP_CONFLICT });
    expect(s.data.learner_relationships).toHaveLength(1);
    expect(s.data.learner_relationship_outbox).toHaveLength(1);
  });
});
