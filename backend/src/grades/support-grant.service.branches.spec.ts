import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { SupportGrantService } from './support-grant.service';
import { assertStudentInActorSchool } from './transcript-student-scope.helper';

jest.mock('./transcript-student-scope.helper', () => ({
  assertStudentInActorSchool: jest.fn(),
}));

const T = 't1';
const future = new Date(Date.now() + 86_400_000);
const dto = (over: Record<string, unknown> = {}) =>
  ({
    student_id: 'stu1',
    grantee_id: 'g1',
    purpose: 'support',
    intent_id: 'i1',
    expires_at: future.toISOString(),
    ...over,
  }) as never;
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });
const stored = (over: Record<string, unknown> = {}) => ({
  id: 'sg1',
  student_id: 'stu1',
  grantee_id: 'g1',
  purpose: 'support',
  expires_at: future,
  revoked_at: null,
  ...over,
});

function setup() {
  const tx = {
    students: { findFirst: jest.fn().mockResolvedValue({ id: 'stu1' }) },
    support_grants: {
      create: jest.fn(),
      updateMany: jest.fn(),
      findFirstOrThrow: jest.fn(),
    },
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    support_grants: { findFirst: jest.fn().mockResolvedValue(null) },
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return {
    tx,
    prisma,
    audit,
    svc: new SupportGrantService(prisma as never, audit as never),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  (assertStudentInActorSchool as jest.Mock).mockResolvedValue(undefined);
});

describe('SupportGrantService.grant', () => {
  it('refuses a grant that does not expire in the future, before any lookup', async () => {
    const { prisma, svc } = setup();
    await expect(
      svc.grant(
        T,
        'u1',
        dto({ expires_at: new Date(Date.now() - 1000).toISOString() }),
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    await expect(
      svc.grant(
        T,
        'u1',
        dto({ expires_at: new Date(Date.now() - 1000).toISOString() }),
      ),
    ).rejects.toMatchObject({ response: { code: 'SUPPORT.GRANT.EXPIRED' } });
    expect(assertStudentInActorSchool).not.toHaveBeenCalled();
    expect(prisma.support_grants.findFirst).not.toHaveBeenCalled();
  });

  it('issues one grant for one learner, grantee and purpose, with an audit row on the same transaction', async () => {
    const { tx, audit, svc } = setup();
    tx.support_grants.create.mockResolvedValue(stored());
    await expect(svc.grant(T, 'u1', dto())).resolves.toMatchObject({
      id: 'sg1',
    });
    expect(tx.support_grants.create.mock.calls[0][0].data).toEqual({
      tenant_id: T,
      student_id: 'stu1',
      grantee_id: 'g1',
      purpose: 'support',
      intent_id: 'i1',
      expires_at: future,
      granted_by: 'u1',
    });
    expect(audit.logAwait.mock.calls[0][0].changes).toEqual({
      purpose: 'support',
      expires_at: future.toISOString(),
    });
    expect(audit.logAwait.mock.calls[0][1]).toEqual({ tx });
  });

  it('is not found when the learner vanished inside the transaction', async () => {
    const { tx, svc } = setup();
    tx.students.findFirst.mockResolvedValue(null);
    await expect(svc.grant(T, 'u1', dto())).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(tx.support_grants.create).not.toHaveBeenCalled();
  });

  it('replays an identical grant and conflicts on any differing field', async () => {
    const { prisma, svc } = setup();
    prisma.support_grants.findFirst.mockResolvedValue(stored());
    await expect(svc.grant(T, 'u1', dto())).resolves.toMatchObject({
      id: 'sg1',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    for (const diff of [
      { student_id: 'x' },
      { grantee_id: 'x' },
      { purpose: 'x' },
      { expires_at: new Date(future.getTime() + 1000) },
    ]) {
      prisma.support_grants.findFirst.mockResolvedValue(stored(diff));
      await expect(svc.grant(T, 'u1', dto())).rejects.toBeInstanceOf(
        ConflictException,
      );
    }
  });

  it('on a unique race returns the winner, conflicts for a different one, or reports an unknown conflict', async () => {
    const { tx, prisma, svc } = setup();
    tx.support_grants.create.mockRejectedValue(unique());
    prisma.support_grants.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(stored());
    await expect(svc.grant(T, 'u1', dto())).resolves.toMatchObject({
      id: 'sg1',
    });
    prisma.support_grants.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(stored({ purpose: 'x' }));
    await expect(svc.grant(T, 'u1', dto())).rejects.toThrow(
      'different support grant',
    );
    prisma.support_grants.findFirst.mockResolvedValue(null);
    await expect(svc.grant(T, 'u1', dto())).rejects.toThrow(
      'A support grant conflict occurred',
    );
    tx.support_grants.create.mockRejectedValue(new Error('boom'));
    await expect(svc.grant(T, 'u1', dto())).rejects.toThrow('boom');
  });
});

describe('SupportGrantService.revoke', () => {
  it('is not found for an unknown grant', async () => {
    const { prisma, svc } = setup();
    await expect(svc.revoke('sg1', T, 'u1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.support_grants.findFirst.mock.calls[0][0].where).toEqual({
      id: 'sg1',
      tenant_id: T,
    });
  });

  it('a sibling-school grant is the same not-found as a missing one', async () => {
    const { prisma, svc } = setup();
    prisma.support_grants.findFirst.mockResolvedValue(stored());
    (assertStudentInActorSchool as jest.Mock).mockRejectedValue(
      new Error('other school'),
    );
    await expect(svc.revoke('sg1', T, 'u1')).rejects.toThrow(
      'Support grant not found',
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('a repeated revoke returns the revoked grant without writing', async () => {
    const { prisma, svc } = setup();
    const revoked = stored({ revoked_at: new Date() });
    prisma.support_grants.findFirst.mockResolvedValue(revoked);
    await expect(svc.revoke('sg1', T, 'u1')).resolves.toBe(revoked);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('revokes one-way, audits only the winning revocation, and returns the refreshed grant', async () => {
    const { prisma, tx, audit, svc } = setup();
    prisma.support_grants.findFirst.mockResolvedValue(stored());
    tx.support_grants.updateMany.mockResolvedValue({ count: 1 });
    tx.support_grants.findFirstOrThrow.mockResolvedValue(
      stored({ revoked_at: new Date() }),
    );
    await expect(svc.revoke('sg1', T, 'u1')).resolves.toMatchObject({
      id: 'sg1',
    });
    expect(tx.support_grants.updateMany.mock.calls[0][0].where).toEqual({
      id: 'sg1',
      tenant_id: T,
      revoked_at: null,
    });
    expect(audit.logAwait.mock.calls[0][0]).toMatchObject({
      action: 'UPDATE',
      resourceId: 'sg1',
      changes: { revoked: true },
    });
    tx.support_grants.updateMany.mockResolvedValue({ count: 0 });
    await svc.revoke('sg1', T, 'u1');
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
  });
});
