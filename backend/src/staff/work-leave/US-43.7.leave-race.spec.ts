import { Prisma } from '@prisma/client';
import { decideLeave } from './work-leave-leave-decision.helper';
import { ledgerBalance } from '../../common/graph-work-and-leave-policy-helper';
import { actor, fakeDeps, ORG, STAFF_ID, SUBJECT_USER, TENANT, uuid } from './work-leave-fixture.spec-helper';

/**
 * Race model: the advisory lock serializes decisions, so each decision reads
 * the ledger SUM after the previous one committed. 50 parallel approvals
 * against one remaining day leave exactly one approval and a balance of 0.
 */
describe('US-43.7 leave decisions keep one state, one balance and confidentiality', () => {
  it('50 parallel approvals against one remaining day approve exactly one', async () => {
    const f = fakeDeps({ ports: { conflicts: { isConflicted: async () => false } } });
    const ledger: { days: Prisma.Decimal }[] = [{ days: new Prisma.Decimal(1) }];
    let lock = Promise.resolve();
    f.prisma.$transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => {
      const run = lock.then(() => fn(f.prisma));
      lock = run.then(() => undefined, () => undefined);
      return run;
    });
    f.prisma.leave_balance_ledger.aggregate.mockImplementation(async () => ({ _sum: { days: ledgerBalance(ledger) } }));
    f.prisma.leave_balance_ledger.create.mockImplementation(async ({ data }: { data: { days: Prisma.Decimal } }) => {
      ledger.push({ days: data.days });
      return data;
    });
    f.prisma.leave_requests.findFirst.mockImplementation(async (a: { where: { id: string } }) => ({
      id: a.where.id, tenant_id: TENANT, organization_id: ORG, staff_id: STAFF_ID, requester_user_id: SUBJECT_USER, policy_version_id: uuid(50),
      leave_type_code: 'ANNUAL', category: 'ANNUAL', days: new Prisma.Decimal(1), state: 'REQUESTED', version: 1,
    }));
    const results = await Promise.allSettled(
      Array.from({ length: 50 }, (_, i) => decideLeave(f.deps, actor, uuid(1000 + i), { intent_id: uuid(2000 + i), expected_version: 1, outcome: 'APPROVED', reason: 'ok' })),
    );
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(ledgerBalance(ledger).toFixed(2)).toBe('0.00');
  });

  it('the requester cannot decide their own request', async () => {
    const f = fakeDeps({ ports: { conflicts: { isConflicted: async () => false } } });
    f.prisma.leave_requests.findFirst.mockResolvedValue({ id: uuid(9), organization_id: ORG, staff_id: STAFF_ID, requester_user_id: actor.actorUserId, days: new Prisma.Decimal(1), state: 'REQUESTED', version: 1, leave_type_code: 'ANNUAL' });
    await expect(decideLeave(f.deps, actor, uuid(9), { intent_id: uuid(2), expected_version: 1, outcome: 'APPROVED', reason: 'x' })).rejects.toMatchObject({ code: 'WORK_LEAVE.SEPARATION_OF_DUTIES' });
  });
});
