import { NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertApproverNotConflicted,
  assertAssessorIndependent,
  declarePlacementConflict,
} from './tvet-placement-conflict.helper';

function prisma() {
  return {
    placement_conflict_declarations: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    students: {
      findFirst: jest.fn().mockResolvedValue({ profile_id: 'learner' }),
    },
    industry_attachments: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  };
}

describe('placement conflict', () => {
  it('refuses approval with no proposer, a conflicted actor, or too many declarations', async () => {
    const db = prisma();
    await expect(
      assertApproverNotConflicted(
        db as never,
        't1',
        {
          id: 'p1',
          proposedBy: null,
          studentId: 's1',
        },
        'u1',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PLACEMENT_ACTOR_CONFLICTED });

    await expect(
      assertApproverNotConflicted(
        db as never,
        't1',
        {
          id: 'p1',
          proposedBy: 'proposer',
          studentId: 's1',
        },
        'u1',
      ),
    ).resolves.toBeUndefined();

    await expect(
      assertApproverNotConflicted(
        db as never,
        't1',
        {
          id: 'p1',
          proposedBy: 'u1',
          studentId: 's1',
        },
        'u1',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PLACEMENT_ACTOR_CONFLICTED });

    db.placement_conflict_declarations.findMany.mockResolvedValueOnce(
      Array.from({ length: 101 }, (_, i) => ({ declared_actor_id: `a${i}` })),
    );
    await expect(
      assertAssessorIndependent(
        db as never,
        't1',
        { id: 'p1', studentId: 's1' },
        'u1',
        'placement.outcome',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PLACEMENT_ACTOR_CONFLICTED });
  });

  it('returns a replayed declaration and 404s a missing placement', async () => {
    const db = prisma();
    const audit = { log: jest.fn() };
    db.placement_conflict_declarations.findFirst.mockResolvedValueOnce({
      id: 'd1',
    });
    await expect(
      declarePlacementConflict(db as never, audit as never, {
        placementId: 'p1',
        tenantId: 't1',
        declaredBy: 'u1',
        input: { intent_id: 'idem-test-1' } as never,
      }),
    ).resolves.toEqual({ id: 'd1' });

    db.industry_attachments.findFirst.mockResolvedValueOnce(null);
    await expect(
      declarePlacementConflict(db as never, audit as never, {
        placementId: 'p1',
        tenantId: 't1',
        declaredBy: 'u1',
        input: { intent_id: 'idem-test-2' } as never,
        organizationScope: { tenantWide: false, organizationIds: ['org-1'] },
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.industry_attachments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'p1', tenant_id: 't1' }),
      }),
    );
  });
});

describe('declarePlacementConflict write path', () => {
  const args = {
    placementId: 'pl-1',
    tenantId: 'tenant-1',
    declaredBy: 'user-1',
    input: {
      intent_id: 'idem-test-1',
      actor_id: 'actor-9',
      reason: 'relative',
    },
  };
  const mk = () => {
    const db = prisma();
    db.industry_attachments.findFirst.mockResolvedValue({
      students: { organization_id: 'org-1' },
    });
    return { db, audit: { logAwait: jest.fn().mockResolvedValue(undefined) } };
  };
  const run = (m: ReturnType<typeof mk>) =>
    declarePlacementConflict(m.db as never, m.audit as never, args as never);

  it('creates the declaration with the placement organisation and audits it', async () => {
    const m = mk();
    const create = jest.fn().mockResolvedValue({ id: 'cd-1' });
    m.db.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) =>
      fn({ placement_conflict_declarations: { create } }),
    );
    await expect(run(m)).resolves.toEqual({ id: 'cd-1' });
    expect(create.mock.calls[0][0].data).toMatchObject({
      organization_id: 'org-1',
      declared_actor_id: 'actor-9',
      declared_by: 'user-1',
      reason: 'relative',
    });
    expect(m.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ resourceId: 'cd-1' }),
      expect.objectContaining({ tx: expect.anything() }),
    );
  });

  it('returns the declaration a concurrent writer committed first', async () => {
    const m = mk();
    m.db.placement_conflict_declarations.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'cd-prior' });
    m.db.$transaction.mockRejectedValue(new Error('unique'));
    await expect(run(m)).resolves.toEqual({ id: 'cd-prior' });
    expect(
      m.db.placement_conflict_declarations.findFirst.mock.calls[2][0].where.OR,
    ).toEqual([{ intent_id: 'idem-test-1' }, { declared_actor_id: 'actor-9' }]);
  });

  it('rethrows when no prior declaration exists', async () => {
    const m = mk();
    const boom = new Error('db down');
    m.db.$transaction.mockRejectedValue(boom);
    await expect(run(m)).rejects.toBe(boom);
  });
});
