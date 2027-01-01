import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Prisma } from '@prisma/client';
import { applyEthicsTransition } from './university-research-ethics-transition.helper';
import { transitionDigest } from './university-research-ethics.helper';

const ctx = { tenantId: 't1', userId: 'u1' } as never;
const scope = { projectId: 'p1', organizationId: 's1' };
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });
const approval = (over: Record<string, unknown> = {}) => ({
  id: 'ap1',
  project_id: 'p1',
  scope: ['adults'],
  site_ids: [],
  valid_from: new Date('2026-01-01T00:00:00Z'),
  valid_to: null,
  state: 'active',
  state_changed_at: null,
  state_intent_id: null,
  state_intent_digest: null,
  ...over,
});

function setup(current: unknown) {
  const tx = {
    research_ethics_approvals: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findFirstOrThrow: jest.fn(),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    research_ethics_approvals: {
      findFirst: jest.fn().mockResolvedValue(current),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { tx, prisma };
}
const run = (
  prisma: unknown,
  action: 'suspend' | 'reinstate' | 'revoke',
  intent = 'i1',
) => applyEthicsTransition(prisma as never, ctx, scope, 'ap1', intent, action);

describe('applyEthicsTransition', () => {
  it('is not found outside tenant, school and project', async () => {
    const { prisma } = setup(null);
    await expect(run(prisma, 'suspend')).rejects.toMatchObject({
      code: 'RESOURCE.NOT_FOUND',
    });
    expect(
      prisma.research_ethics_approvals.findFirst.mock.calls[0][0].where,
    ).toEqual({
      id: 'ap1',
      tenant_id: 't1',
      organization_id: 's1',
      project_id: 'p1',
    });
  });

  it('suspends an active approval by compare-and-set, audits it and returns the updated view', async () => {
    const { prisma, tx } = setup(approval());
    tx.research_ethics_approvals.findFirstOrThrow.mockResolvedValue(
      approval({
        state: 'suspended',
        state_changed_at: new Date('2026-02-01T00:00:00Z'),
      }),
    );
    await expect(run(prisma, 'suspend')).resolves.toMatchObject({
      id: 'ap1',
      state: 'suspended',
      state_changed_at: '2026-02-01T00:00:00.000Z',
    });
    expect(
      tx.research_ethics_approvals.updateMany.mock.calls[0][0],
    ).toMatchObject({
      where: {
        id: 'ap1',
        tenant_id: 't1',
        organization_id: 's1',
        project_id: 'p1',
        state: { in: ['active'] },
      },
      data: {
        state: 'suspended',
        state_intent_id: 'i1',
        state_intent_digest: transitionDigest('suspend', 'ap1', 'u1'),
      },
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'research.ethics.changed',
      school_id: 's1',
      changes: { change: 'suspended' },
    });
  });

  it('revocation is allowed from active or suspended; reinstate only from suspended', async () => {
    for (const state of ['active', 'suspended']) {
      const { prisma, tx } = setup(approval({ state }));
      tx.research_ethics_approvals.findFirstOrThrow.mockResolvedValue(
        approval({ state: 'revoked' }),
      );
      await expect(run(prisma, 'revoke')).resolves.toMatchObject({
        state: 'revoked',
      });
      expect(
        tx.research_ethics_approvals.updateMany.mock.calls[0][0].where.state,
      ).toEqual({ in: ['active', 'suspended'] });
    }
    const { prisma } = setup(approval({ state: 'revoked' }));
    await expect(run(prisma, 'reinstate')).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('a state the transition cannot leave is a conflict (revocation is terminal)', async () => {
    const { prisma } = setup(approval({ state: 'revoked' }));
    await expect(run(prisma, 'suspend')).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
  });

  it('replays a committed transition with the same intent and digest, refuses another intent', async () => {
    const committed = approval({
      state: 'suspended',
      state_intent_id: 'i1',
      state_intent_digest: transitionDigest('suspend', 'ap1', 'u1'),
    });
    const { prisma } = setup(committed);
    await expect(run(prisma, 'suspend', 'i1')).resolves.toMatchObject({
      state: 'suspended',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    await expect(run(prisma, 'suspend', 'other')).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
    const { prisma: p2 } = setup(
      approval({
        state: 'suspended',
        state_intent_id: 'i1',
        state_intent_digest: 'wrong',
      }),
    );
    await expect(run(p2, 'suspend', 'i1')).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
  });

  it('a lost compare-and-set is an intent conflict and nothing is audited', async () => {
    const { prisma, tx } = setup(approval());
    tx.research_ethics_approvals.updateMany.mockResolvedValue({ count: 0 });
    await expect(run(prisma, 'suspend')).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('maps a unique race to an intent conflict and rethrows other errors', async () => {
    const { prisma, tx } = setup(approval());
    tx.research_ethics_approvals.updateMany.mockRejectedValue(unique());
    await expect(run(prisma, 'suspend')).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
    tx.research_ethics_approvals.updateMany.mockRejectedValue(
      new Error('boom'),
    );
    await expect(run(prisma, 'suspend')).rejects.toThrow('boom');
  });
});
