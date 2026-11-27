import { FinancePlanAgreementsService } from '../finance-plan-agreements.service';
import { FinancePoliciesService } from '../finance-policies.service';
import { prismaMock, principal, INTENT, TENANT, SCHOOL } from './row-fixtures';
import { derivePlanState } from '../finance-plan-state.helper';
import {
  educationAccessAffectedByPaymentState,
  collectionActionPermitted,
} from '../finance-controls.contract';

describe('US-18.6 debt actions and plans are separate governed operations with education safeguards', () => {
  it('missed installments keep the plan in review and never touch access', () => {
    expect(
      derivePlanState([
        'proposed',
        'accepted',
        'missed_installment',
        'missed_installment',
      ]),
    ).toBe('review');
    expect(educationAccessAffectedByPaymentState('review')).toBe(false);
  });

  it('no reminder, penalty or collection can act without an approved policy', () => {
    expect(collectionActionPermitted(undefined)).toBe(false);
  });
});

const PAYER_USER = 'payer-user';
const INST = [
  { due_on: '2026-12-01', amount: '60.00' },
  { due_on: '2027-01-01', amount: '40.00' },
];

function planDb() {
  const agreements: Array<Record<string, any>> = [];
  const events: Array<Record<string, any>> = [];
  const match = (r: Record<string, any>, w: Record<string, any>) =>
    Object.entries(w).every(([k, v]) => v === undefined || r[k] === v);
  const db: any = {
    students: { findFirst: jest.fn(async () => ({ id: 'stu' })) },
    student_guardians: { findFirst: jest.fn(async () => ({ id: 'l' })) },
    guardians: { findFirst: jest.fn(async () => ({ user_id: PAYER_USER })) },
    finance_plan_agreements: {
      findFirst: jest.fn(
        async ({ where }: any) =>
          agreements.find((r) => match(r, where)) ?? null,
      ),
      create: jest.fn(async ({ data }: any) => {
        const row = { id: `plan-${agreements.length + 1}`, ...data };
        agreements.push(row);
        return row;
      }),
    },
    finance_plan_events: {
      findFirst: jest.fn(
        async ({ where }: any) => events.find((r) => match(r, where)) ?? null,
      ),
      findMany: jest.fn(async ({ where }: any) =>
        events.filter((r) => match(r, where)),
      ),
      create: jest.fn(async ({ data }: any) => {
        const row = { id: `ev-${events.length + 1}`, ...data };
        events.push(row);
        return row;
      }),
    },
    audit_logs: { create: jest.fn(async ({ data }: any) => data) },
  };
  db.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(db));
  return { db, agreements, events, svc: new FinancePlanAgreementsService(db) };
}

describe('US-18.6 service-level proofs', () => {
  it('BP-FINANCE-PAYMENT-PLAN-001 US-18.6 NOT_PROVEN (fixer reported unproven): a proposal or silence never creates agreement, a missed installment opens review not termination, and renegotiation preserves prior terms', async () => {
    const { svc, agreements, events } = planDb();
    const staff = principal({ actorId: 'staff-1' });
    const proposed = await svc.propose(staff, {
      intent_id: 'a1111111-1111-4111-8111-111111111111',
      student_id: 'stu',
      payer_ref: 'g-1',
      currency: 'USD',
      installments: INST,
    } as never);
    // A proposal alone: state is proposed, no accepted event exists.
    expect(proposed.state).toBe('proposed');
    expect(events.map((e) => e.event)).toEqual(['proposed']);
    // Silence has no edge: a missed installment on an unaccepted plan is refused.
    await expect(
      svc.missed(staff, proposed.id, {
        intent_id: 'a2222222-2222-4222-8222-222222222222',
        due_on: '2026-12-01',
      } as never),
    ).rejects.toMatchObject({ status: 409 });
    // Staff cannot accept for the payer.
    await expect(
      svc.accept(staff, proposed.id, {
        intent_id: 'a3333333-3333-4333-8333-333333333333',
      }),
    ).rejects.toMatchObject({ status: 403 });
    expect(events.map((e) => e.event)).toEqual(['proposed']);
    // Only the payer's own act creates agreement.
    const agreed = await svc.accept(
      principal({ actorId: PAYER_USER }),
      proposed.id,
      { intent_id: 'a4444444-4444-4444-8444-444444444444' },
    );
    expect(agreed.state).toBe('agreed');
    const review = await svc.missed(staff, proposed.id, {
      intent_id: 'a5555555-5555-4555-8555-555555555555',
      due_on: '2026-12-01',
    } as never);
    expect(review.state).toBe('review');
    const before = { ...agreements[0] };
    const renegotiated = await svc.renegotiate(staff, proposed.id, {
      intent_id: 'a6666666-6666-4666-8666-666666666666',
      installments: [{ due_on: '2027-02-01', amount: '100.00' }],
    } as never);
    expect(renegotiated.state).toBe('superseded');
    // Prior terms are untouched; the successor is a fresh proposal needing its own acceptance.
    expect(agreements[0]).toEqual(before);
    expect(agreements[1]).toMatchObject({
      supersedes_id: proposed.id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    expect(
      events
        .filter((e) => e.agreement_id === agreements[1].id)
        .map((e) => e.event),
    ).toEqual(['proposed']);
    // The event log only ever contains plan-lifecycle events; none can restrict access.
    expect(new Set(events.map((e) => e.event))).toEqual(
      new Set(['proposed', 'accepted', 'missed_installment', 'renegotiated']),
    );
  });

  it('BP-FINANCE-DEBT-ACTION-001 US-18.6 NOT_PROVEN (fixer reported unproven): a prepared collection policy is a scoped draft that authorises no action, and no payment state affects education access', async () => {
    const prisma = prismaMock();
    prisma.finance_collection_policies.findFirst.mockResolvedValue(null);
    prisma.finance_collection_policies.create.mockResolvedValue({
      id: 'p1',
      action_kind: 'penalty',
      version: 1,
      request_digest: 'x',
    });
    const dto = {
      intent_id: INTENT,
      action_kind: 'penalty' as const,
      basis_ref: 'b',
      notice_ref: 'n',
      hardship_ref: 'h',
      dispute_ref: 'd',
      cost_ref: 'c',
    };
    const res = await new FinancePoliciesService(
      prisma as never,
    ).prepareCollection(principal(), dto);
    expect(res.state).toBe('draft');
    const created =
      prisma.finance_collection_policies.create.mock.calls[0][0].data;
    expect(created).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      action_kind: 'penalty',
      version: 1,
    });
    // Complete evidence on a prepared policy still permits nothing (no activation exists).
    expect(collectionActionPermitted({ approved: true, ...dto })).toBe(false);
    for (const state of ['overdue', 'late', 'unpaid', 'defaulted', 'review']) {
      expect(educationAccessAffectedByPaymentState(state)).toBe(false);
    }
  });
});
