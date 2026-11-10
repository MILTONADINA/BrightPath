import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { StaffCoreService } from './staff-core.service';
import { BackendProvisioningPending } from '../common/provisioning-saga.helper';
import {
  holdStaffSeatUnit,
  releaseStaffSeatHold,
  releaseStaffSeatHoldNotEffected,
} from './staff-seat-hold.helper';

jest.mock('../entitlements/tenant-seat-quota.helper', () => ({
  assertTenantSeatAvailable: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('./staff-seat-hold.helper', () => ({
  holdStaffSeatUnit: jest.fn().mockResolvedValue('hold-1'),
  commitStaffSeatHold: jest.fn().mockResolvedValue(undefined),
  releaseStaffSeatHold: jest.fn().mockResolvedValue(undefined),
  releaseStaffSeatHoldNotEffected: jest.fn().mockResolvedValue(undefined),
}));

describe('StaffCoreService.create — catch re-throws HttpException (no 500 mask)', () => {
  const $transaction = jest.fn();
  const prisma = {
    $transaction,
    profiles: { findUnique: jest.fn() },
    organizations: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
    staff: { findFirst: jest.fn() },
    security_audit_events: {
      create: jest.fn().mockResolvedValue({}),
      findFirst: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  } as never;
  const inviteUserByEmail = jest.fn();
  const deleteUser = jest.fn();
  const listUsers = jest.fn();
  const supabase = {
    auth: {
      admin: {
        inviteUserByEmail,
        deleteUser,
        listUsers,
      },
    },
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
    listUsers.mockReset();
    (prisma as any).profiles.findUnique.mockReset();
    (prisma as any).organizations.findFirst.mockReset();
    (prisma as any).user_roles.findMany.mockReset();
    (prisma as any).staff.findFirst.mockReset();
    auditLog.mockReset();
    (prisma as any).security_audit_events.create.mockClear();
    (prisma as any).security_audit_events.findFirst.mockReset();
    (prisma as any).security_audit_events.updateMany.mockClear();
    (prisma as any).security_audit_events.updateMany.mockResolvedValue({
      count: 1,
    });
    inviteUserByEmail.mockResolvedValue({
      data: { user: { id: 'u1' } },
      error: null,
    });
    listUsers.mockResolvedValue({
      data: { users: [], nextPage: null },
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
        security_audit_events: (prisma as any).security_audit_events,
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
        provisioning_attempt_id: expect.any(String),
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
        security_audit_events: (prisma as any).security_audit_events,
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
        security_audit_events: (prisma as any).security_audit_events,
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

  it('compensates from the durable pre-transaction stage after a commit rollback', async () => {
    $transaction.mockImplementation(async (operation) => {
      await operation({
        security_audit_events: (prisma as any).security_audit_events,
        profiles: { upsert: jest.fn().mockResolvedValue({}) },
        public_users: { upsert: jest.fn().mockResolvedValue({}) },
        staff: { create: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
        user_roles: { create: jest.fn().mockResolvedValue({}) },
      });
      throw new Error('transaction commit rolled back');
    });

    await expect(
      svc.create(dto, 'creator-1', 'tenant-1'),
    ).rejects.toBeInstanceOf(InternalServerErrorException);
    const cleanup = (prisma as any).security_audit_events.updateMany.mock.calls
      .map(([arg]: any[]) => arg)
      .find((arg: any) => arg.data.metadata.stage === 'cleanup_pending');
    expect(cleanup.where.AND).toContainEqual({
      metadata: { path: ['stage'], equals: 'auth_created' },
    });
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

  it('returns the durable cleanup identity when auth rollback is unconfirmed', async () => {
    $transaction.mockRejectedValue(new Error('db exploded'));
    deleteUser.mockResolvedValue({
      data: { user: null },
      error: { message: 'delete denied' },
    });

    const error = await svc
      .create(dto, 'creator-1', 'tenant-1')
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(BackendProvisioningPending);
    expect(error.getStatus()).toBe(202);
    expect(error.getResponse()).toEqual(
      expect.objectContaining({
        code: 'PROVISIONING_RECONCILIATION_REQUIRED',
        reconciliation_id: expect.any(String),
        stage: 'cleanup_pending',
      }),
    );
  });

  it('does not bind fallback staff-number randomness into retry intent', async () => {
    inviteUserByEmail.mockRejectedValueOnce(new Error('invite response lost'));
    const first = await svc
      .create(dto, 'creator-1', 'tenant-1', 'stable-staff-operation')
      .catch((caught: unknown) => caught);
    expect(first).toBeInstanceOf(BackendProvisioningPending);
    const inserted = (prisma as any).security_audit_events.create.mock
      .calls[0][0].data;
    const authDispatching = (
      prisma as any
    ).security_audit_events.updateMany.mock.calls.at(-1)[0].data.metadata;
    (prisma as any).security_audit_events.create.mockRejectedValueOnce(
      new Error('duplicate'),
    );
    (prisma as any).security_audit_events.findFirst.mockResolvedValueOnce({
      metadata: authDispatching,
      resolved: false,
    });

    const retried = await svc
      .create(dto, 'creator-1', 'tenant-1', 'stable-staff-operation')
      .catch((caught: unknown) => caught);
    expect(retried).toBeInstanceOf(BackendProvisioningPending);
    expect(retried.getResponse()).toEqual(
      expect.objectContaining({
        reconciliation_id: inserted.id,
        stage: 'auth_dispatching',
      }),
    );
    expect(inviteUserByEmail).toHaveBeenCalledTimes(1);
  });

  describe('feature-36 FR-002 staff seat unit hold', () => {
    const holdMock = holdStaffSeatUnit as jest.Mock;
    const releaseMock = releaseStaffSeatHold as jest.Mock;
    const releaseNotEffectedMock = releaseStaffSeatHoldNotEffected as jest.Mock;

    beforeEach(() => {
      holdMock.mockClear();
      holdMock.mockResolvedValue('hold-1');
      releaseMock.mockClear();
      releaseMock.mockResolvedValue(undefined);
      releaseNotEffectedMock.mockClear();
      releaseNotEffectedMock.mockResolvedValue(undefined);
    });

    it('holds the unit for the saga before the external invitation is sent', async () => {
      $transaction.mockImplementation(async (operation) =>
        operation({
          security_audit_events: (prisma as any).security_audit_events,
          profiles: { upsert: jest.fn().mockResolvedValue({}) },
          public_users: { upsert: jest.fn().mockResolvedValue({}) },
          staff: { create: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
          user_roles: { create: jest.fn().mockResolvedValue({}) },
        }),
      );

      await svc.create(dto, 'creator-1', 'tenant-1');

      expect(holdMock).toHaveBeenCalledTimes(1);
      expect(holdMock).toHaveBeenCalledWith(
        prisma,
        'tenant-1',
        expect.stringMatching(/^[0-9a-f-]{36}$/),
      );
      expect(holdMock.mock.invocationCallOrder[0]).toBeLessThan(
        inviteUserByEmail.mock.invocationCallOrder[0],
      );
    });

    it('sends no invitation when the seat hold refuses the admission', async () => {
      const refusal = new ConflictException('Staff limit reached');
      holdMock.mockRejectedValueOnce(refusal);

      await expect(svc.create(dto, 'creator-1', 'tenant-1')).rejects.toBe(
        refusal,
      );
      expect(inviteUserByEmail).not.toHaveBeenCalled();
    });

    it('releases the unit only after the auth rollback is confirmed', async () => {
      $transaction.mockRejectedValue(new Error('db exploded'));

      await expect(
        svc.create(dto, 'creator-1', 'tenant-1'),
      ).rejects.toBeInstanceOf(InternalServerErrorException);
      expect(deleteUser).toHaveBeenCalledWith('u1');
      expect(releaseMock).toHaveBeenCalledWith(prisma, 'tenant-1', 'hold-1');
    });

    it('keeps the unit HELD while the auth rollback is unconfirmed', async () => {
      $transaction.mockRejectedValue(new Error('db exploded'));
      deleteUser.mockResolvedValue({
        data: { user: null },
        error: { message: 'delete denied' },
      });

      await expect(
        svc.create(dto, 'creator-1', 'tenant-1'),
      ).rejects.toBeInstanceOf(BackendProvisioningPending);
      expect(releaseMock).not.toHaveBeenCalled();
    });

    it('BP-QUOTA-RESERVATION-001 FR-002: releases with a NOT_EFFECTED proof when the invite provably did not take effect', async () => {
      inviteUserByEmail.mockResolvedValueOnce({
        data: { user: null },
        error: { message: 'invalid invite' },
      });

      await expect(
        svc.create(dto, 'creator-1', 'tenant-1'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(releaseNotEffectedMock).toHaveBeenCalledWith(
        prisma,
        'tenant-1',
        'hold-1',
      );
      expect(releaseMock).not.toHaveBeenCalled();
    });

    it('BP-QUOTA-RESERVATION-001 FR-002: keeps the unit HELD when the invite outcome is unproven', async () => {
      inviteUserByEmail.mockRejectedValueOnce(new Error('socket reset'));
      listUsers.mockRejectedValueOnce(new Error('listing unavailable'));

      await expect(
        svc.create(dto, 'creator-1', 'tenant-1'),
      ).rejects.toBeInstanceOf(BackendProvisioningPending);
      expect(releaseNotEffectedMock).not.toHaveBeenCalled();
      expect(releaseMock).not.toHaveBeenCalled();
    });
  });

  it('replays a completed provisioning receipt without inviting twice', async () => {
    const stableDto = { ...(dto as any), staffNumber: 'STF-REPLAY' };
    $transaction.mockImplementation(async (operation) =>
      operation({
        security_audit_events: (prisma as any).security_audit_events,
        profiles: { upsert: jest.fn().mockResolvedValue({}) },
        public_users: { upsert: jest.fn().mockResolvedValue({}) },
        staff: { create: jest.fn().mockResolvedValue({ id: 'staff-replay' }) },
        user_roles: { create: jest.fn().mockResolvedValue({}) },
      }),
    );
    await svc.create(
      stableDto,
      'creator-1',
      'tenant-1',
      'staff-operation-replay',
    );
    const completedMetadata = (
      prisma as any
    ).security_audit_events.updateMany.mock.calls.at(-1)[0].data.metadata;
    (prisma as any).security_audit_events.create.mockRejectedValueOnce(
      new Error('duplicate'),
    );
    (prisma as any).security_audit_events.findFirst.mockResolvedValueOnce({
      metadata: completedMetadata,
      resolved: true,
    });
    (prisma as any).staff.findFirst.mockResolvedValueOnce({
      id: 'staff-replay',
    });

    await expect(
      svc.create(stableDto, 'creator-1', 'tenant-1', 'staff-operation-replay'),
    ).resolves.toEqual({ id: 'staff-replay' });
    expect(inviteUserByEmail).toHaveBeenCalledTimes(1);
    expect($transaction).toHaveBeenCalledTimes(1);
  });

  it('fails closed when a completed receipt has no tenant-scoped staff row', async () => {
    const stableDto = { ...(dto as any), staffNumber: 'STF-MISSING' };
    $transaction.mockImplementation(async (operation) =>
      operation({
        security_audit_events: (prisma as any).security_audit_events,
        profiles: { upsert: jest.fn().mockResolvedValue({}) },
        public_users: { upsert: jest.fn().mockResolvedValue({}) },
        staff: { create: jest.fn().mockResolvedValue({ id: 'staff-missing' }) },
        user_roles: { create: jest.fn().mockResolvedValue({}) },
      }),
    );
    await svc.create(
      stableDto,
      'creator-1',
      'tenant-1',
      'staff-operation-missing',
    );
    const completedMetadata = (
      prisma as any
    ).security_audit_events.updateMany.mock.calls.at(-1)[0].data.metadata;
    (prisma as any).security_audit_events.create.mockRejectedValueOnce(
      new Error('duplicate'),
    );
    (prisma as any).security_audit_events.findFirst.mockResolvedValueOnce({
      metadata: completedMetadata,
      resolved: true,
    });
    (prisma as any).staff.findFirst.mockResolvedValueOnce(null);

    await expect(
      svc.create(stableDto, 'creator-1', 'tenant-1', 'staff-operation-missing'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('maps a tenant-scoped duplicate staff number to a conflict', async () => {
    $transaction.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('duplicate staff number', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(
      svc.create(dto, 'creator-1', 'tenant-1'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(deleteUser).toHaveBeenCalledWith('u1');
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
