import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assignRoleInActorScope } from './user-role-grant.helper';

/**
 * INV-TENANCY-002 — a role row with `organization_id IS NULL` is the ONLY
 * tenant-wide grant, so it may only be minted on tenant-wide authority.
 */
const SCHOOL_A = '11111111-1111-4111-8111-111111111111';
const SCHOOL_B = '22222222-2222-4222-8222-222222222222';

describe('assignRoleInActorScope (INV-TENANCY-002)', () => {
  const prisma = {
    $executeRaw: jest.fn(),
    $transaction: jest.fn(),
    profiles: { findFirst: jest.fn() },
    user_roles: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
    },
  };
  const service = prisma as unknown as PrismaService;

  const call = () =>
    assignRoleInActorScope(service, {
      tenantId: 'tenant-1',
      targetUserId: 'target-1',
      requestedRole: 'principal',
      actorUserId: 'actor-1',
    });

  beforeEach(() => {
    prisma.$executeRaw.mockReset().mockResolvedValue(1);
    prisma.$transaction
      .mockReset()
      .mockImplementation(async (callback: (tx: unknown) => unknown) =>
        callback(prisma),
      );
    prisma.profiles.findFirst.mockReset().mockResolvedValue({ id: 'target-1' });
    prisma.user_roles.findMany.mockReset();
    prisma.user_roles.findFirst.mockReset().mockResolvedValue(null);
    prisma.user_roles.create.mockReset().mockResolvedValue({ id: 'new-row' });
  });

  it('files the grant in the school the actor authority comes from', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: SCHOOL_A },
    ]);

    await call();

    expect(prisma.user_roles.create).toHaveBeenCalledWith({
      data: {
        user_id: 'target-1',
        tenant_id: 'tenant-1',
        organization_id: SCHOOL_A,
        role: 'principal',
      },
      select: expect.objectContaining({ organization_id: true }),
    });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    const lockSql = prisma.$executeRaw.mock.calls[0][0] as {
      strings: readonly string[];
      values: unknown[];
    };
    expect(lockSql.strings.join('')).toContain(
      'brightpath-user-role-membership',
    );
    expect(lockSql.values).toContain('tenant-1:target-1');
  });

  it('keeps the tenant-wide grant for a tenant-wide actor', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: null },
    ]);

    await call();

    expect(prisma.user_roles.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ organization_id: null }),
      }),
    );
  });

  it('refuses when the actor holds rows in several schools (ambiguous scope)', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: SCHOOL_A },
      { role: 'principal', organization_id: SCHOOL_B },
    ]);

    await expect(call()).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user_roles.create).not.toHaveBeenCalled();
  });

  it('uses an explicitly selected school from a multi-school actor', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: SCHOOL_A },
      { role: 'principal', organization_id: SCHOOL_B },
    ]);

    await assignRoleInActorScope(service, {
      tenantId: 'tenant-1',
      targetUserId: 'target-1',
      requestedRole: 'teacher',
      actorUserId: 'actor-1',
      organizationId: SCHOOL_B,
    });

    expect(prisma.user_roles.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ organization_id: SCHOOL_B }),
      }),
    );
  });

  it('does not borrow a non-admin role row as a destination school', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: SCHOOL_A },
      { role: 'teacher', organization_id: SCHOOL_B },
    ]);

    await expect(
      assignRoleInActorScope(service, {
        tenantId: 'tenant-1',
        targetUserId: 'target-1',
        requestedRole: 'teacher',
        actorUserId: 'actor-1',
        organizationId: SCHOOL_B,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user_roles.create).not.toHaveBeenCalled();
  });

  it('derives the destination from the row that authorizes administration', async () => {
    // The unrelated tenant-wide teacher row cannot turn the grant tenant-wide;
    // the principal row both authorizes the mutation and supplies school A.
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: null },
      { role: 'principal', organization_id: SCHOOL_A },
    ]);

    await call();

    expect(prisma.user_roles.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ organization_id: SCHOOL_A }),
      }),
    );
  });

  it('is idempotent within the resolved school', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: SCHOOL_A },
    ]);
    prisma.user_roles.findFirst.mockResolvedValue({ id: 'existing' });

    await expect(call()).resolves.toEqual({ id: 'existing' });
    expect(prisma.user_roles.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organization_id: SCHOOL_A }),
      }),
    );
    expect(prisma.user_roles.create).not.toHaveBeenCalled();
  });
});
