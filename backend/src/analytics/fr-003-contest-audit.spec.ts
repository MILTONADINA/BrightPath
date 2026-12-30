import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { ParticipationContestPrismaStore } from './participation-contest-prisma.store';
import { reviewContestState } from './participation-contest.helper';
import { ContestRow } from './participation-contests.service';

/**
 * FR-003 / features/feature-63 line 191 and 428: a contest and a review are
 * audited atomically. The audit row commits in the same transaction as the
 * contest or review it records. The store runs against a mocked Prisma client
 * whose $transaction hands the callback a transaction client.
 */
describe('FR-003 contest and review audit rows commit atomically', () => {
  const TENANT = '10000000-0000-4000-8000-000000000001';
  const SCHOOL = '70000000-0000-4000-8000-000000000001';
  const SCOPE = { tenantId: TENANT, organizationId: SCHOOL };
  const LEARNER = 'a0000000-0000-4000-8000-000000000001';
  const REVIEWER = '40000000-0000-4000-8000-000000000001';
  const VALUE = 'b0000000-0000-4000-8000-000000000001';
  const CONTEST_ID = 'e0000000-0000-4000-8000-000000000001';
  const CONTEST_INTENT = 'intent-contest-audit-01';
  const REASON = 'Private reason text that must not reach the audit payload';

  function makeContest(): ContestRow {
    return {
      id: CONTEST_ID,
      valueId: VALUE,
      studentId: LEARNER,
      raisedBy: LEARNER,
      reason: REASON,
      intentId: CONTEST_INTENT,
      state: 'OPEN',
      reviewedBy: null,
      outcome: null,
    };
  }

  function makePrisma(updatedCount = 1) {
    const tx = {
      participation_contests: {
        create: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: updatedCount }),
      },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      $transaction: jest.fn(async (fn: (client: typeof tx) => unknown) =>
        fn(tx),
      ),
      participation_contests: {
        create: jest.fn(),
        updateMany: jest.fn(),
      },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn() },
    };
    return { prisma, tx };
  }

  it('FR-003 insert writes the contest and its contested audit row in one transaction', async () => {
    const { prisma, tx } = makePrisma();
    const store = new ParticipationContestPrismaStore(prisma as never);
    await store.insertContest(SCOPE, makeContest());

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.participation_contests.create).toHaveBeenCalledTimes(1);
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        school_id: SCHOOL,
        user_id: LEARNER,
        action: 'participation.indicator.contested',
        resource_type: 'participation_contest',
        resource_id: CONTEST_ID,
        status: 'success',
      }),
    });
    // Feature 15 FR-002: the chained audit fact lands in the same transaction.
    expect(tx.audit_facts.create).toHaveBeenCalledTimes(1);
    expect(tx.audit_facts.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      catalogue_operation_id: 'participation.indicator.contested',
      target_ref: `participation_contest:${CONTEST_ID}`,
    });
    // Writes go through the transaction client only, never the root client.
    expect(prisma.participation_contests.create).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('FR-003 audit payload carries identifiers only, never the free-text reason', async () => {
    const { prisma, tx } = makePrisma();
    const store = new ParticipationContestPrismaStore(prisma as never);
    await store.insertContest(SCOPE, makeContest());

    const audit = tx.audit_logs.create.mock.calls[0][0].data;
    expect(JSON.stringify(audit)).not.toContain(REASON);
    expect(audit.changes).toEqual({
      value_id: VALUE,
      intent_id: CONTEST_INTENT,
    });
  });

  it('FR-003 a failed contest insert rolls back: no audit row is written', async () => {
    const { prisma, tx } = makePrisma();
    tx.participation_contests.create.mockRejectedValue(new Error('unique'));
    const store = new ParticipationContestPrismaStore(prisma as never);
    await expect(store.insertContest(SCOPE, makeContest())).rejects.toThrow(
      'unique',
    );
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('FR-003 review writes the reviewed audit row in the same transaction as the state change', async () => {
    const { prisma, tx } = makePrisma(1);
    const store = new ParticipationContestPrismaStore(prisma as never);
    const applied = await store.applyReview(
      SCOPE,
      CONTEST_ID,
      REVIEWER,
      reviewContestState('UPHELD'),
    );

    expect(applied).toBe(true);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.participation_contests.updateMany).toHaveBeenCalledTimes(1);
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        school_id: SCHOOL,
        user_id: REVIEWER,
        action: 'participation.contest.reviewed',
        resource_type: 'participation_contest',
        resource_id: CONTEST_ID,
        changes: { state: 'REVIEWED', outcome: 'UPHELD' },
      }),
    });
  });

  it('FR-003 a lost compare-and-set review writes no audit row and reports not applied', async () => {
    const { prisma, tx } = makePrisma(0);
    const store = new ParticipationContestPrismaStore(prisma as never);
    const applied = await store.applyReview(
      SCOPE,
      CONTEST_ID,
      REVIEWER,
      reviewContestState('REJECTED'),
    );

    expect(applied).toBe(false);
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });
});
