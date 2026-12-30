import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { FinancePlanAgreementsService } from './finance-plan-agreements.service';

const P = {
  tenantId: 't1',
  organizationId: 's1',
  actorId: 'staff-1',
  operationId: 'op',
};
const PAYER_USER = 'payer-user';
const inst = [
  { due_on: '2026-02-01', amount: '60.00' },
  { due_on: '2026-03-01', amount: '40.00' },
];
const propose = (over: Record<string, unknown> = {}) => ({
  intent_id: 'i-1',
  student_id: 'stu-1',
  payer_ref: 'g-1',
  currency: 'USD',
  installments: inst,
  ...over,
});

type Row = Record<string, any>;
function match(row: Row, where: Row) {
  return Object.entries(where).every(
    ([k, v]) => v === undefined || row[k] === v,
  );
}
function fake(opts: { studentOk?: boolean; linked?: boolean } = {}) {
  const agreements: Row[] = [];
  const events: Row[] = [];
  const audits: Row[] = [];
  let n = 0;
  const db: any = {
    students: {
      findFirst: jest.fn(async ({ where }: any) =>
        opts.studentOk === false ||
        where.tenant_id !== 't1' ||
        where.organization_id !== 's1'
          ? null
          : { id: where.id },
      ),
    },
    student_guardians: {
      findFirst: jest.fn(async () =>
        opts.linked === false ? null : { id: 'link' },
      ),
    },
    guardians: {
      findFirst: jest.fn(async ({ where }: any) =>
        where.tenant_id === 't1' ? { user_id: PAYER_USER } : null,
      ),
    },
    finance_plan_agreements: {
      findFirst: jest.fn(
        async ({ where }: any) =>
          agreements.find((r) => match(r, where)) ?? null,
      ),
      create: jest.fn(async ({ data }: any) => {
        const row = { id: `plan-${++n}`, ...data };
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
        if (
          data.intent_id &&
          events.some(
            (e) =>
              e.intent_id === data.intent_id &&
              e.organization_id === data.organization_id,
          )
        ) {
          throw new Prisma.PrismaClientKnownRequestError('dup', {
            code: 'P2002',
            clientVersion: 'x',
          });
        }
        const row = { id: `ev-${events.length + 1}`, ...data };
        events.push(row);
        return row;
      }),
    },
    audit_logs: {
      create: jest.fn(async ({ data }: any) => {
        audits.push(data);
        return data;
      }),
    },
  };
  db.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(db));
  return {
    db,
    svc: new FinancePlanAgreementsService(db),
    agreements,
    events,
    audits,
  };
}
const payer = { ...P, actorId: PAYER_USER };

describe('FinancePlanAgreementsService', () => {
  it('proposes terms inside the leaf, in minor units, and appends a proposed event with audit', async () => {
    const { svc, agreements, events, audits, db } = fake();
    const res = await svc.propose(P, propose() as never);
    expect(res).toMatchObject({
      state: 'proposed',
      total_minor: '10000',
      replayed: false,
      successor_id: null,
      supersedes_id: null,
    });
    expect(res.installments).toEqual(inst);
    expect(agreements[0]).toMatchObject({
      tenant_id: 't1',
      organization_id: 's1',
      proposed_by: 'staff-1',
      payer_ref: 'g-1',
    });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      event: 'proposed',
      actor_id: 'staff-1',
      intent_id: 'i-1',
      organization_id: 's1',
    });
    expect(audits[0]).toMatchObject({
      tenant_id: 't1',
      action: 'finance.plan.proposed',
    });
    expect(db.students.findFirst.mock.calls[0][0].where).toEqual({
      id: 'stu-1',
      tenant_id: 't1',
      organization_id: 's1',
    });
  });

  it('refuses a learner outside the leaf and a payer unrelated to the learner, writing nothing', async () => {
    const a = fake({ studentOk: false });
    await expect(a.svc.propose(P, propose() as never)).rejects.toMatchObject({
      code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    });
    expect(a.agreements).toHaveLength(0);
    const b = fake({ linked: false });
    await expect(b.svc.propose(P, propose() as never)).rejects.toMatchObject({
      code: ErrorCode.FINANCE_SCOPE_MISMATCH,
    });
    expect(b.agreements).toHaveLength(0);
    expect(b.events).toHaveLength(0);
  });

  it('replays an identical proposal without a second agreement and flags replayed', async () => {
    const { svc, agreements, events } = fake();
    await svc.propose(P, propose() as never);
    const again = await svc.propose(P, propose() as never);
    expect(again.replayed).toBe(true);
    expect(agreements).toHaveLength(1);
    expect(events).toHaveLength(1);
  });

  it('refuses the same intent with different content', async () => {
    const { svc } = fake();
    await svc.propose(P, propose() as never);
    await expect(
      svc.propose(
        P,
        propose({
          installments: [{ due_on: '2026-02-01', amount: '99.00' }],
        }) as never,
      ),
    ).rejects.toBeDefined();
  });

  it('only the payer own act accepts: staff and strangers are refused, the payer moves it to agreed', async () => {
    const { svc } = fake();
    const plan = await svc.propose(P, propose() as never);
    await expect(
      svc.accept(P, plan.id, { intent_id: 'i-2' } as never),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_SAME_ACTOR });
    const ok = await svc.accept(payer, plan.id, { intent_id: 'i-3' } as never);
    expect(ok.state).toBe('agreed');
    await expect(
      svc.accept(payer, plan.id, { intent_id: 'i-4' } as never),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_STATE_INVALID });
  });

  it('refuses acting on a plan in another school as not found', async () => {
    const { svc } = fake();
    const plan = await svc.propose(P, propose() as never);
    await expect(
      svc.accept({ ...payer, organizationId: 's2' }, plan.id, {
        intent_id: 'x',
      } as never),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    });
    await expect(
      svc.missed({ ...P, organizationId: 's2' }, plan.id, {
        intent_id: 'x',
        due_on: '2026-02-01',
      } as never),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    });
  });

  it('a missed installment on an agreed plan opens review with its detail; on a proposal it is refused', async () => {
    const { svc, events } = fake();
    const plan = await svc.propose(P, propose() as never);
    await expect(
      svc.missed(P, plan.id, {
        intent_id: 'm-0',
        due_on: '2026-02-01',
      } as never),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_STATE_INVALID,
    });
    await svc.accept(payer, plan.id, { intent_id: 'a-1' } as never);
    const res = await svc.missed(P, plan.id, {
      intent_id: 'm-1',
      due_on: '2026-02-01',
      note: 'late',
    } as never);
    expect(res.state).toBe('review');
    expect(events[events.length - 1].detail).toEqual({
      due_on: '2026-02-01',
      note: 'late',
    });
    await svc.missed(P, plan.id, {
      intent_id: 'm-2',
      due_on: '2026-03-01',
    } as never);
    expect(events[events.length - 1].detail).toEqual({
      due_on: '2026-03-01',
      note: null,
    });
  });

  it('renegotiation supersedes the old terms (never edited) and starts a successor proposal', async () => {
    const { svc, agreements, events } = fake();
    const plan = await svc.propose(P, propose() as never);
    await svc.accept(payer, plan.id, { intent_id: 'a-1' } as never);
    const res = await svc.renegotiate(P, plan.id, {
      intent_id: 'r-1',
      installments: [{ due_on: '2026-04-01', amount: '100.00' }],
    } as never);
    expect(res.state).toBe('superseded');
    expect(res.successor_id).toBe('plan-2');
    expect(agreements[0].total_minor).toBe(10000n);
    expect(agreements[1]).toMatchObject({
      supersedes_id: plan.id,
      student_id: 'stu-1',
      payer_ref: 'g-1',
      currency: 'USD',
    });
    expect(
      events.filter((e) => e.agreement_id === 'plan-2').map((e) => e.event),
    ).toEqual(['proposed']);
  });

  it('refuses renegotiating a plan that is only proposed or already superseded', async () => {
    const { svc } = fake();
    const plan = await svc.propose(P, propose() as never);
    const dto = { intent_id: 'r-1', installments: inst } as never;
    await expect(svc.renegotiate(P, plan.id, dto)).rejects.toMatchObject({
      code: ErrorCode.FINANCE_STATE_INVALID,
    });
    await svc.accept(payer, plan.id, { intent_id: 'a-1' } as never);
    await svc.renegotiate(P, plan.id, dto);
    await expect(
      svc.renegotiate(P, plan.id, {
        intent_id: 'r-2',
        installments: inst,
      } as never),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_STATE_INVALID,
    });
  });
});
