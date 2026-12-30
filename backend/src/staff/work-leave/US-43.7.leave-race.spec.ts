import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { LeaveController } from '../leave/leave.controller';
import type { WorkLeaveDepsProvider } from './work-leave-deps.provider';
import { decideLeave } from './work-leave-leave-decision.helper';
import { ledgerBalance } from '../../common/graph-work-and-leave-policy-helper';
import {
  actor,
  fakeDeps,
  ORG,
  STAFF_ID,
  SUBJECT_USER,
  TENANT,
  uuid,
} from './work-leave-fixture.spec-helper';

/**
 * Race model: the advisory lock serializes decisions, so each decision reads
 * the ledger SUM after the previous one committed. 50 parallel approvals
 * against one remaining day leave exactly one approval and a balance of 0.
 */
describe('US-43.7 leave decisions keep one state, one balance and confidentiality', () => {
  it('50 parallel approvals against one remaining day approve exactly one', async () => {
    const f = fakeDeps({
      ports: { conflicts: { isConflicted: async () => false } },
    });
    const ledger: { days: Prisma.Decimal }[] = [
      { days: new Prisma.Decimal(1) },
    ];
    let lock = Promise.resolve();
    f.prisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => Promise<unknown>) => {
        const run = lock.then(() => fn(f.prisma));
        lock = run.then(
          () => undefined,
          () => undefined,
        );
        return run;
      },
    );
    f.prisma.leave_balance_ledger.aggregate.mockImplementation(async () => ({
      _sum: { days: ledgerBalance(ledger) },
    }));
    f.prisma.leave_balance_ledger.create.mockImplementation(
      async ({ data }: { data: { days: Prisma.Decimal } }) => {
        ledger.push({ days: data.days });
        return data;
      },
    );
    f.prisma.leave_requests.findFirst.mockImplementation(
      async (a: { where: { id: string } }) => ({
        id: a.where.id,
        tenant_id: TENANT,
        organization_id: ORG,
        staff_id: STAFF_ID,
        requester_user_id: SUBJECT_USER,
        policy_version_id: uuid(50),
        leave_type_code: 'ANNUAL',
        category: 'ANNUAL',
        days: new Prisma.Decimal(1),
        state: 'REQUESTED',
        version: 1,
      }),
    );
    const results = await Promise.allSettled(
      Array.from({ length: 50 }, (_, i) =>
        decideLeave(f.deps, actor, uuid(1000 + i), {
          intent_id: uuid(2000 + i),
          expected_version: 1,
          outcome: 'APPROVED',
          reason: 'ok',
        }),
      ),
    );
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(ledgerBalance(ledger).toFixed(2)).toBe('0.00');
  });

  it('the requester cannot decide their own request', async () => {
    const f = fakeDeps({
      ports: { conflicts: { isConflicted: async () => false } },
    });
    f.prisma.leave_requests.findFirst.mockResolvedValue({
      id: uuid(9),
      organization_id: ORG,
      staff_id: STAFF_ID,
      requester_user_id: actor.actorUserId,
      days: new Prisma.Decimal(1),
      state: 'REQUESTED',
      version: 1,
      leave_type_code: 'ANNUAL',
    });
    await expect(
      decideLeave(f.deps, actor, uuid(9), {
        intent_id: uuid(2),
        expected_version: 1,
        outcome: 'APPROVED',
        reason: 'x',
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.SEPARATION_OF_DUTIES' });
  });

  it('through POST /staff/leave/requests/:id/decisions a cancel racing a partial approval leaves one state', async () => {
    const f = fakeDeps({
      ports: { conflicts: { isConflicted: async () => false } },
    });
    const row = {
      id: uuid(9),
      tenant_id: TENANT,
      organization_id: ORG,
      staff_id: STAFF_ID,
      requester_user_id: SUBJECT_USER,
      policy_version_id: uuid(50),
      leave_type_code: 'BEREAVEMENT',
      category: 'BEREAVEMENT',
      start_date: new Date('2026-04-06'),
      end_date: new Date('2026-04-07'),
      days: new Prisma.Decimal(2),
      reason: 'funeral',
      state: 'REQUESTED',
      version: 1,
      created_at: new Date(),
    };
    f.prisma.leave_requests.findFirst.mockResolvedValue(row);
    f.prisma.leave_balance_ledger.aggregate.mockResolvedValue({
      _sum: { days: new Prisma.Decimal(1) },
    });
    let version = 1;
    f.prisma.leave_requests.updateMany.mockImplementation(
      async (a: { where: { version: number } }) => {
        if (a.where.version !== version) return { count: 0 };
        version += 1;
        return { count: 1 };
      },
    );
    const ctl = new LeaveController({
      deps: f.deps,
    } as unknown as WorkLeaveDepsProvider);
    const managerReq = {
      user: { tenant_id: TENANT, sub: actor.actorUserId },
    } as unknown as Request;
    const ownerReq = {
      user: { tenant_id: TENANT, sub: SUBJECT_USER },
    } as unknown as Request;
    const [decision, cancel] = await Promise.allSettled([
      ctl.decide(
        uuid(9),
        {
          intent_id: uuid(2),
          expected_version: 1,
          outcome: 'PARTLY_APPROVED',
          approved_days: '1',
          reason: 'Payroll cutoff',
        },
        managerReq,
      ),
      ctl.cancel(
        uuid(9),
        { intent_id: uuid(3), expected_version: 1 },
        ownerReq,
      ),
    ]);
    expect(
      [decision.status, cancel.status].filter((s) => s === 'fulfilled'),
    ).toHaveLength(1);
    expect(version).toBe(2);
  });

  it('the managed list via GET /staff/leave/requests shows no bereavement reason or evidence', async () => {
    const f = fakeDeps();
    f.prisma.leave_requests.findMany.mockResolvedValue([
      {
        id: uuid(9),
        staff_id: STAFF_ID,
        category: 'BEREAVEMENT',
        leave_type_code: 'BEREAVEMENT',
        start_date: new Date('2026-04-06'),
        end_date: new Date('2026-04-07'),
        days: new Prisma.Decimal(2),
        reason: 'funeral of parent',
        state: 'REQUESTED',
        created_at: new Date(),
      },
    ]);
    const ctl = new LeaveController({
      deps: f.deps,
    } as unknown as WorkLeaveDepsProvider);
    const page = await ctl.findAll({ scope: 'managed' }, {
      user: { tenant_id: TENANT, sub: actor.actorUserId },
    } as unknown as Request);
    expect(JSON.stringify(page)).not.toMatch(
      /funeral|evidence|supporting_document_url/,
    );
  });
});
