import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { endImpersonationSession } from './impersonation-lifecycle.helper';

const SID = '123e4567-e89b-42d3-a456-426614174000';
const FUTURE = new Date(Date.now() + 3_600_000);
const session = (over: Record<string, unknown> = {}) => ({
  tenant_id: 't1',
  admin_id: 'admin-1',
  target_user_id: 'target-1',
  expires_at: FUTURE,
  ended_at: null,
  organization_id: 'org-1',
  school_id: 'org-1',
  ...over,
});
function prismaWith(rows: unknown[], updated = 1) {
  const executeRaw = jest
    .fn()
    .mockResolvedValueOnce(updated)
    .mockResolvedValue(1);
  const tx = { $executeRaw: executeRaw };
  return {
    prisma: {
      $queryRaw: jest.fn().mockResolvedValue(rows),
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    } as never,
    executeRaw,
  };
}
const SCOPE = { tenantWide: false, organizationIds: ['org-1'] };

describe('endImpersonationSession', () => {
  it('hides the session without a tenant unless the caller is the global platform operator', async () => {
    const { prisma } = prismaWith([session()]);
    await expect(
      endImpersonationSession(prisma, SID, 'admin-1', undefined),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('answers not found when no row matches the session (and tenant)', async () => {
    const { prisma } = prismaWith([]);
    await expect(
      endImpersonationSession(prisma, SID, 'admin-1', 't1', SCOPE),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses an expired or expiry-less session before any write', async () => {
    for (const expires_at of [new Date(Date.now() - 1000), null]) {
      const { prisma, executeRaw } = prismaWith([session({ expires_at })]);
      await expect(
        endImpersonationSession(prisma, SID, 'admin-1', 't1', SCOPE),
      ).rejects.toMatchObject({
        status: 403,
      });
      expect(executeRaw).not.toHaveBeenCalled();
    }
  });

  it('refuses an already-ended session and a target with ambiguous school scope', async () => {
    const ended = prismaWith([session({ ended_at: new Date() })]);
    await expect(
      endImpersonationSession(ended.prisma, SID, 'admin-1', 't1', SCOPE),
    ).rejects.toBeInstanceOf(BadRequestException);
    const ambiguous = prismaWith([
      session({ organization_id: 'org-1', school_id: 'org-2' }),
    ]);
    await expect(
      endImpersonationSession(ambiguous.prisma, SID, 'admin-1', 't1', SCOPE),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses a caller whose scope does not cover the target school, even with no scope given', async () => {
    const a = prismaWith([session()]);
    await expect(
      endImpersonationSession(a.prisma, SID, 'admin-1', 't1', {
        tenantWide: false,
        organizationIds: ['other'],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    const b = prismaWith([session()]);
    await expect(
      endImpersonationSession(b.prisma, SID, 'admin-1', 't1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(b.executeRaw).not.toHaveBeenCalled();
  });

  it('ends the session and writes its audit row in one transaction (end, then force_end by another actor)', async () => {
    const own = prismaWith([session()]);
    await expect(
      endImpersonationSession(own.prisma, SID, 'admin-1', 't1', SCOPE),
    ).resolves.toEqual({ success: true });
    expect(own.executeRaw).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(own.executeRaw.mock.calls[1][0].values)).toContain(
      'impersonation.ended',
    );
    const other = prismaWith([session()]);
    await endImpersonationSession(
      other.prisma,
      SID,
      'someone-else',
      't1',
      SCOPE,
    );
    expect(JSON.stringify(other.executeRaw.mock.calls[1][0].values)).toContain(
      'impersonation.force_ended',
    );
  });

  it('lets the global platform operator end a tenantless request without a scope check', async () => {
    const { prisma, executeRaw } = prismaWith([session()]);
    await expect(
      endImpersonationSession(prisma, SID, 'op', undefined, undefined, true),
    ).resolves.toEqual({
      success: true,
    });
    expect(executeRaw).toHaveBeenCalledTimes(2);
  });

  it('refuses when the guarded UPDATE changes no row (a concurrent end won) and writes no audit', async () => {
    const { prisma, executeRaw } = prismaWith([session()], 0);
    await expect(
      endImpersonationSession(prisma, SID, 'admin-1', 't1', SCOPE),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(executeRaw).toHaveBeenCalledTimes(1);
  });
});
