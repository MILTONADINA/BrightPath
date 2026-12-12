import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { SupportCuesPrismaStore } from './support-cues-prisma.store';

/**
 * FR-005 / features/feature-63 line 191: `support_cue.reviewed` is an atomic
 * audit event. A human review writes its state change and its audit row in one
 * transaction. A contest reopen (no human reviewer) is not a review and writes
 * no `support_cue.reviewed` row. The store runs against a mocked Prisma client.
 */
describe('FR-005 support cue review audit commits atomically', () => {
  const TENANT = '10000000-0000-4000-8000-000000000001';
  const SCHOOL = '70000000-0000-4000-8000-000000000001';
  const SCOPE = { tenantId: TENANT, organizationId: SCHOOL };
  const CUE = 'f0000000-0000-4000-8000-000000000001';
  const REVIEWER = '40000000-0000-4000-8000-000000000001';

  function makePrisma(updatedCount = 1) {
    const tx = {
      support_cues: {
        updateMany: jest.fn().mockResolvedValue({ count: updatedCount }),
      },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      $transaction: jest.fn(async (fn: (client: typeof tx) => unknown) =>
        fn(tx),
      ),
      support_cues: { updateMany: jest.fn() },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn() },
    };
    return { prisma, tx };
  }

  it('FR-005 a confirm writes the state change and support_cue.reviewed in one transaction', async () => {
    const { prisma, tx } = makePrisma(1);
    const store = new SupportCuesPrismaStore(prisma as never);
    const applied = await store.applyTransition(
      SCOPE,
      CUE,
      'SUGGESTED',
      'CONFIRMED_BY_HUMAN',
      REVIEWER,
    );

    expect(applied).toBe(true);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.support_cues.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: CUE,
          state: 'SUGGESTED',
          tenant_id: TENANT,
          organization_id: SCHOOL,
        }),
        data: expect.objectContaining({
          state: 'CONFIRMED_BY_HUMAN',
          reviewed_by: REVIEWER,
        }),
      }),
    );
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        school_id: SCHOOL,
        user_id: REVIEWER,
        action: 'support_cue.reviewed',
        resource_type: 'support_cue',
        resource_id: CUE,
        changes: { from: 'SUGGESTED', to: 'CONFIRMED_BY_HUMAN' },
        status: 'success',
      }),
    });
    // Writes go through the transaction client only, never the root client.
    expect(prisma.support_cues.updateMany).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('FR-005 a NEEDS_INFO review that keeps or moves the cue to UNDER_REVIEW is audited as the request', async () => {
    const { prisma, tx } = makePrisma(1);
    const store = new SupportCuesPrismaStore(prisma as never);
    await store.applyTransition(
      SCOPE,
      CUE,
      'SUGGESTED',
      'UNDER_REVIEW',
      REVIEWER,
    );
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'support_cue.reviewed',
        changes: { from: 'SUGGESTED', to: 'UNDER_REVIEW' },
      }),
    });
  });

  it('FR-005 a lost compare-and-set writes no audit row and reports not applied', async () => {
    const { prisma, tx } = makePrisma(0);
    const store = new SupportCuesPrismaStore(prisma as never);
    const applied = await store.applyTransition(
      SCOPE,
      CUE,
      'UNDER_REVIEW',
      'DISMISSED',
      REVIEWER,
    );
    expect(applied).toBe(false);
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('FR-005 a contest reopen (no human reviewer) writes no support_cue.reviewed row', async () => {
    const { prisma, tx } = makePrisma(1);
    const store = new SupportCuesPrismaStore(prisma as never);
    const applied = await store.applyTransition(
      SCOPE,
      CUE,
      'CONFIRMED_BY_HUMAN',
      'UNDER_REVIEW',
      null,
    );
    expect(applied).toBe(true);
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });
});
