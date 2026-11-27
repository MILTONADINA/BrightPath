import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  SELF_SERVICE_INTAKE_CHANNEL,
  openSelfErasureCase,
} from './gdpr-self-erasure-case.helper';

describe('gdpr self-erasure re-export', () => {
  it('exposes the self-service intake channel', () => {
    expect(typeof SELF_SERVICE_INTAKE_CHANNEL).toBe('string');
    expect(SELF_SERVICE_INTAKE_CHANNEL.length).toBeGreaterThan(0);
  });
});

describe('openSelfErasureCase filing and convergence', () => {
  const USER = 'user-1';
  const TENANT = 'tenant-1';

  function build(opts: {
    learnerSchools?: string[];
    roleSchools?: Array<string | null>;
    existing?: { id: string } | null;
    txError?: unknown;
    winner?: { id: string } | null;
  }) {
    const tx = {
      rights_cases: {
        findFirst: jest.fn().mockResolvedValue(opts.existing ?? null),
        create: jest.fn().mockResolvedValue({ id: 'case-new' }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      students: {
        findMany: jest
          .fn()
          .mockResolvedValue(
            (opts.learnerSchools ?? []).map((o) => ({ organization_id: o })),
          ),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue(
            (opts.roleSchools ?? []).map((o) => ({ organization_id: o })),
          ),
      },
      rights_cases: {
        findFirst: jest.fn().mockResolvedValue(opts.winner ?? null),
      },
      audit_logs: {},
      $transaction: jest.fn(async (fn: (t: unknown) => unknown) => {
        if (opts.txError) throw opts.txError;
        return fn(tx);
      }),
    };
    return { prisma, tx };
  }
  const unique = () =>
    new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: 'test',
    });

  it('files under the single school a non-learner holds a role in', async () => {
    const { prisma, tx } = build({ roleSchools: ['org-1', null] });
    const result = await openSelfErasureCase(
      prisma as never,
      USER,
      TENANT,
      '  please  ',
    );
    expect(result).toMatchObject({
      status: 'pending_review',
      caseRef: 'case-new',
    });
    expect(prisma.user_roles.findMany).toHaveBeenCalledTimes(1);
    expect(tx.rights_cases.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organization_id: 'org-1',
          intake_reason: 'please',
          requester_authority: 'UNVERIFIED',
          subject_ref: USER,
        }),
      }),
    );
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('files tenant-level when the subject has no single school', async () => {
    const { prisma, tx } = build({ roleSchools: [] });
    await openSelfErasureCase(prisma as never, USER, TENANT);
    expect(tx.rights_cases.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organization_id: null,
          intake_reason: null,
        }),
      }),
    );
  });

  it('re-joins an open case without creating another', async () => {
    const { prisma, tx } = build({ existing: { id: 'case-open' } });
    await expect(
      openSelfErasureCase(prisma as never, USER, TENANT),
    ).resolves.toMatchObject({
      caseRef: 'case-open',
    });
    expect(tx.rights_cases.create).not.toHaveBeenCalled();
  });

  it('converges on the case a concurrent request opened first', async () => {
    const { prisma } = build({
      txError: unique(),
      winner: { id: 'case-winner' },
    });
    await expect(
      openSelfErasureCase(prisma as never, USER, TENANT),
    ).resolves.toMatchObject({
      caseRef: 'case-winner',
    });
  });

  it('reports a conflict when the winning case cannot be found', async () => {
    const { prisma } = build({ txError: unique(), winner: null });
    await expect(
      openSelfErasureCase(prisma as never, USER, TENANT),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rethrows an error that is not a unique violation', async () => {
    const { prisma } = build({ txError: new Error('db down') });
    await expect(
      openSelfErasureCase(prisma as never, USER, TENANT),
    ).rejects.toThrow('db down');
  });
});
