import { ForbiddenException } from '@nestjs/common';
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

  it('judges the ceiling on the roles effective in THAT school only', async () => {
    // Tenant-wide the actor is only a teacher; they are a principal in school
    // A. A TENANT-WIDE grant may therefore not use the school-A principal row —
    // the capability and the school it applies to come from the same row.
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: null },
      { role: 'principal', organization_id: SCHOOL_A },
    ]);

    await expect(call()).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user_roles.create).not.toHaveBeenCalled();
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
