import {
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { StaffCoreService } from './staff-core.service';

jest.mock('../entitlements/tenant-seat-quota.helper', () => ({
  assertTenantSeatAvailable: jest.fn().mockResolvedValue(undefined),
}));

describe('StaffCoreService.create — catch re-throws HttpException (no 500 mask)', () => {
  const $transaction = jest.fn();
  const prisma = {
    $transaction,
    profiles: { findUnique: jest.fn() },
    organizations: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
  } as never;
  const inviteUserByEmail = jest.fn();
  const deleteUser = jest.fn();
  const supabase = {
    auth: { admin: { inviteUserByEmail, deleteUser } },
  } as never;
  const auditLog = jest.fn();
  const svc = new StaffCoreService(
    prisma,
    supabase,
    { log: auditLog } as never,
    {} as never,
  );
  const dto = {
    email: 'a@b.c',
    fullName: 'A B',
    hireDate: '2026-01-01',
    role: 'teacher',
  } as never;

  beforeEach(() => {
    $transaction.mockReset();
    inviteUserByEmail.mockReset();
    deleteUser.mockReset();
    (prisma as any).profiles.findUnique.mockReset();
    (prisma as any).organizations.findFirst.mockReset();
    (prisma as any).user_roles.findMany.mockReset();
    auditLog.mockReset();
    inviteUserByEmail.mockResolvedValue({
      data: { user: { id: 'u1' } },
      error: null,
    });
    (prisma as any).profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-1',
      organization_id: 'org-1',
      school_id: null,
    });
    (prisma as any).organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    (prisma as any).user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
    deleteUser.mockResolvedValue({
      data: { user: null },
      error: null,
    });
  });

  it('preflights the tenant organization and stamps it on profile and staff', async () => {
    const profileUpsert = jest.fn().mockResolvedValue({});
    const publicUserUpsert = jest.fn().mockResolvedValue({});
    const staffCreate = jest.fn().mockResolvedValue({ id: 'staff-1' });
    const roleCreate = jest.fn().mockResolvedValue({ id: 'role-1' });
    $transaction.mockImplementation(async (operation) =>
      operation({
        profiles: { upsert: profileUpsert },
        public_users: { upsert: publicUserUpsert },
        staff: { create: staffCreate },
        user_roles: { create: roleCreate },
      }),
    );

    await expect(svc.create(dto, 'creator-1', 'tenant-1')).resolves.toEqual({
      id: 'staff-1',
    });
    expect((prisma as any).profiles.findUnique).toHaveBeenCalledWith({
      where: { id: 'creator-1' },
      select: {
        tenant_id: true,
        organization_id: true,
        school_id: true,
      },
    });
    expect((prisma as any).organizations.findFirst).toHaveBeenCalledWith({
      where: { id: 'org-1', tenant_id: 'tenant-1' },
      select: { id: true },
    });
    expect((prisma as any).user_roles.findMany).toHaveBeenCalledWith({
      where: { user_id: 'creator-1', tenant_id: 'tenant-1' },
      select: { role: true, organization_id: true },
      distinct: ['role', 'organization_id'],
    });
    expect(inviteUserByEmail).toHaveBeenCalledWith('a@b.c', {
      data: {
        full_name: 'A B',
        tenant_id: 'tenant-1',
        role: 'teacher',
      },
    });
    expect(profileUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          tenant_id: 'tenant-1',
          school_id: 'org-1',
          organization_id: 'org-1',
        }),
        update: expect.objectContaining({
          tenant_id: 'tenant-1',
          school_id: 'org-1',
          organization_id: 'org-1',
        }),
      }),
    );
    expect(publicUserUpsert).toHaveBeenCalledWith({
      where: { id: 'u1' },
      create: expect.objectContaining({
        id: 'u1',
        tenant_id: 'tenant-1',
        email: 'a@b.c',
        first_name: 'A',
        last_name: 'B',
        status: 'active',
      }),
      update: expect.objectContaining({
        tenant_id: 'tenant-1',
        email: 'a@b.c',
        first_name: 'A',
        last_name: 'B',
        status: 'active',
        deleted_at: null,
      }),
    });
    expect(publicUserUpsert.mock.invocationCallOrder[0]).toBeLessThan(
      staffCreate.mock.invocationCallOrder[0],
    );
    expect(staffCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
        }),
      }),
    );
    expect(roleCreate).toHaveBeenCalledWith({
      data: {
        user_id: 'u1',
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        role: 'teacher',
      },
    });
  });

  it('uses an explicit in-tenant organization without choosing a tenant default', async () => {
    const organizationId = '7bf85b91-fad5-4d62-96fc-ad82b8eea0c3';
    const roleCreate = jest.fn().mockResolvedValue({ id: 'role-2' });
    (prisma as any).organizations.findFirst.mockResolvedValue({
      id: organizationId,
    });
    $transaction.mockImplementation(async (operation) =>
      operation({
        profiles: { upsert: jest.fn().mockResolvedValue({}) },
        public_users: { upsert: jest.fn().mockResolvedValue({}) },
        staff: { create: jest.fn().mockResolvedValue({ id: 'staff-2' }) },
        user_roles: { create: roleCreate },
      }),
    );

    await expect(
      svc.create({ ...(dto as any), organizationId }, 'creator-1', 'tenant-1'),
    ).resolves.toEqual({ id: 'staff-2' });
    expect((prisma as any).profiles.findUnique).not.toHaveBeenCalled();
    expect((prisma as any).organizations.findFirst).toHaveBeenCalledWith({
      where: { id: organizationId, tenant_id: 'tenant-1' },
      select: { id: true },
    });
    expect(roleCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 'tenant-1',
        organization_id: organizationId,
      }),
    });
  });

  it('rejects an explicit foreign organization before role checks or invitations', async () => {
    (prisma as any).organizations.findFirst.mockResolvedValue(null);

    await expect(
      svc.create(
        {
          ...(dto as any),
          organizationId: '9ea9f10f-bca4-4015-bdf0-7cad843d67e2',
        },
        'creator-1',
        'tenant-1',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect((prisma as any).profiles.findUnique).not.toHaveBeenCalled();
    expect((prisma as any).user_roles.findMany).not.toHaveBeenCalled();
    expect(inviteUserByEmail).not.toHaveBeenCalled();
  });

  it('does not start database writes when Supabase resolves an auth error', async () => {
    inviteUserByEmail.mockResolvedValue({
      data: { user: null },
      error: { message: 'email exists' },
    });

    await expect(svc.create(dto, 'creator-1', 'tenant-1')).rejects.toThrow(
      'Failed to create auth user',
    );
    expect($transaction).not.toHaveBeenCalled();
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it('does not treat a malformed Supabase response as auth success', async () => {
    inviteUserByEmail.mockResolvedValue({
      data: { user: { id: 'u1' } },
      error: undefined,
    });

    await expect(svc.create(dto, 'creator-1', 'tenant-1')).rejects.toThrow(
      'Failed to create auth user',
    );
    expect($transaction).not.toHaveBeenCalled();
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it('rejects a role above the inviter ceiling before sending an invitation', async () => {
    (prisma as any).user_roles.findMany.mockResolvedValue([
      { role: 'teacher' },
    ]);

    await expect(
      svc.create({ ...(dto as any), role: 'admin' }, 'creator-1', 'tenant-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect((prisma as any).user_roles.findMany).toHaveBeenCalledWith({
      where: { user_id: 'creator-1', tenant_id: 'tenant-1' },
      select: { role: true, organization_id: true },
      distinct: ['role', 'organization_id'],
    });
    expect(inviteUserByEmail).not.toHaveBeenCalled();
    expect($transaction).not.toHaveBeenCalled();
  });

  it('rolls back the provisioned auth user when the authoritative role row fails', async () => {
    const roleError = new Error('role write failed');
    $transaction.mockImplementation(async (operation) =>
      operation({
        profiles: { upsert: jest.fn().mockResolvedValue({}) },
        public_users: { upsert: jest.fn().mockResolvedValue({}) },
        staff: {
          create: jest.fn().mockResolvedValue({ id: 'staff-1' }),
        },
        user_roles: { create: jest.fn().mockRejectedValue(roleError) },
      }),
    );

    await expect(
      svc.create(dto, 'creator-1', 'tenant-1'),
    ).rejects.toBeInstanceOf(InternalServerErrorException);
    expect(deleteUser).toHaveBeenCalledWith('u1');
  });

  it('re-throws a thrown NotFoundException as-is (not a masked 500) and cleans up the orphan auth user', async () => {
    $transaction.mockRejectedValue(
      new NotFoundException('Tenant has no organization defined.'),
    );
    await expect(
      svc.create(dto, 'creator-1', 'tenant-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(deleteUser).toHaveBeenCalledWith('u1');
  });

  it('still wraps a non-HTTP error as InternalServerError', async () => {
    $transaction.mockRejectedValue(new Error('db exploded'));
    await expect(
      svc.create(dto, 'creator-1', 'tenant-1'),
    ).rejects.toBeInstanceOf(InternalServerErrorException);
  });

  it('rejects an impossible staff row before sending an external invitation', async () => {
    (prisma as any).organizations.findFirst.mockResolvedValue(null);

    await expect(
      svc.create(dto, 'creator-1', 'tenant-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(inviteUserByEmail).not.toHaveBeenCalled();
    expect((prisma as any).user_roles.findMany).not.toHaveBeenCalled();
  });

  it('fails closed when the creator profile has no organization binding', async () => {
    (prisma as any).profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-1',
      organization_id: null,
      school_id: null,
    });

    await expect(
      svc.create(dto, 'creator-1', 'tenant-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect((prisma as any).organizations.findFirst).not.toHaveBeenCalled();
    expect(inviteUserByEmail).not.toHaveBeenCalled();
  });

  it('does not derive an organization from a creator profile in another tenant', async () => {
    (prisma as any).profiles.findUnique.mockResolvedValue({
      tenant_id: 'foreign-tenant',
      organization_id: 'foreign-org',
      school_id: null,
    });

    await expect(
      svc.create(dto, 'creator-1', 'tenant-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect((prisma as any).organizations.findFirst).not.toHaveBeenCalled();
    expect(inviteUserByEmail).not.toHaveBeenCalled();
  });

  it('surfaces an unconfirmed auth rollback instead of masking the orphan', async () => {
    $transaction.mockRejectedValue(new Error('db exploded'));
    deleteUser.mockResolvedValue({
      data: { user: null },
      error: { message: 'delete denied' },
    });

    await expect(svc.create(dto, 'creator-1', 'tenant-1')).rejects.toThrow(
      'auth rollback could not be confirmed',
    );
  });

  it('forwards the optional organization scope to the stats implementation', async () => {
    const getStats = jest.fn().mockResolvedValue({ total: 3 });
    const scopedService = new StaffCoreService(
      prisma,
      supabase,
      { log: auditLog } as never,
      { getStats } as never,
    );

    await expect(
      scopedService.getStats('tenant-1', 'school-a'),
    ).resolves.toEqual({ total: 3 });
    expect(getStats).toHaveBeenCalledWith('tenant-1', 'school-a');
  });
});
