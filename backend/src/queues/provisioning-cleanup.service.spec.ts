import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { ProvisioningCleanupService } from './provisioning-cleanup.service';

describe('ProvisioningCleanupService', () => {
  const findMany = jest.fn();
  const count = jest.fn();
  const claimAudit = jest.fn().mockResolvedValue({ count: 1 });
  const findClaim = jest.fn().mockResolvedValue({ id: 'held-claim' });
  const studentDelete = jest.fn();
  const staffDelete = jest.fn();
  const guardianDelete = jest.fn();
  const publicUserDelete = jest.fn();
  const roleDelete = jest.fn();
  const profileDelete = jest.fn();
  const resolveAudit = jest.fn();
  const updateUserById = jest.fn();
  const deleteUser = jest.fn();
  // Feature 36 FR-003: removing the role rows bumps the principal's authority
  // generation (raw upsert) and audits it inside the same transaction.
  const bumpGeneration = jest.fn();
  const auditCreate = jest.fn();

  const tx = {
    students: { deleteMany: studentDelete },
    staff: { deleteMany: staffDelete },
    guardians: { deleteMany: guardianDelete },
    public_users: { deleteMany: publicUserDelete },
    user_roles: { deleteMany: roleDelete },
    profiles: { deleteMany: profileDelete },
    security_audit_events: { updateMany: resolveAudit, findFirst: findClaim },
    $queryRaw: bumpGeneration,
    audit_logs: { create: auditCreate },
  };
  const transaction = jest.fn(
    async (work: (client: typeof tx) => Promise<void>) => work(tx),
  );
  const prisma = {
    security_audit_events: {
      findMany,
      count,
      updateMany: claimAudit,
      findFirst: findClaim,
    },
    profiles: { findUnique: jest.fn().mockResolvedValue(null) },
    public_users: { findUnique: jest.fn().mockResolvedValue(null) },
    $transaction: transaction,
  };
  const authClient = {
    auth: { admin: { updateUserById, deleteUser } },
  };
  const supabase = { getClient: jest.fn(() => authClient) };

  let service: ProvisioningCleanupService;

  const event = (
    id: string,
    metadata: Prisma.JsonValue = {
      schema_version: 1,
      identity_custody: 'verified',
      auth_user_id: `user-${id}`,
      resources: [
        'student',
        'staff',
        'guardian',
        'public_user',
        'role',
        'profile',
      ],
    },
  ) => ({
    id,
    tenant_id: `tenant-${id}`,
    metadata: {
      attempt_started_at: new Date(0).toISOString(),
      auth_created_at: new Date(0).toISOString(),
      auth_creation_attempt_id: id,
      auth_creation_user_id: `user-${id}`,
      auth_creation_operation: 'admin.createUser',
      ...(metadata as Prisma.JsonObject),
    },
  });

  beforeEach(() => {
    jest.clearAllMocks();
    count.mockResolvedValue(0);
    updateUserById.mockResolvedValue({ error: null });
    deleteUser.mockResolvedValue({ error: null });
    studentDelete.mockResolvedValue({ count: 1 });
    staffDelete.mockResolvedValue({ count: 1 });
    guardianDelete.mockResolvedValue({ count: 1 });
    publicUserDelete.mockResolvedValue({ count: 1 });
    roleDelete.mockResolvedValue({ count: 1 });
    profileDelete.mockResolvedValue({ count: 1 });
    resolveAudit.mockResolvedValue({ count: 1 });
    bumpGeneration.mockResolvedValue([{ generation: BigInt(2) }]);
    auditCreate.mockResolvedValue({});
    service = new ProvisioningCleanupService(
      prisma as unknown as PrismaService,
      supabase as unknown as SupabaseService,
    );
  });

  it('bans first, removes only tenant-owned artifacts, then resolves the receipt', async () => {
    findMany.mockResolvedValue([event('one')]);

    await expect(service.repairPending()).resolves.toEqual({
      repaired: 1,
      failed: 0,
      remaining: 0,
    });

    expect(updateUserById).toHaveBeenCalledWith('user-one', {
      ban_duration: '876000h',
    });
    expect(studentDelete).toHaveBeenCalledWith({
      where: { profile_id: 'user-one', tenant_id: 'tenant-one' },
    });
    expect(staffDelete).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-one',
        OR: [{ user_id: 'user-one' }, { profile_id: 'user-one' }],
      },
    });
    expect(guardianDelete).toHaveBeenCalledWith({
      where: { user_id: 'user-one', tenant_id: 'tenant-one' },
    });
    expect(publicUserDelete).toHaveBeenCalledWith({
      where: { id: 'user-one', tenant_id: 'tenant-one' },
    });
    expect(roleDelete).toHaveBeenCalledWith({
      where: { user_id: 'user-one', tenant_id: 'tenant-one' },
    });
    // The role removal is an authority sink: the generation bump and its
    // audit row commit with it (feature 36 FR-003).
    expect(bumpGeneration).toHaveBeenCalledTimes(1);
    expect(roleDelete.mock.invocationCallOrder[0]).toBeLessThan(
      bumpGeneration.mock.invocationCallOrder[0],
    );
    expect(auditCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-one',
          action: 'AUTHORITY_GENERATION_BUMP',
          resource_id: 'user-one',
        }),
      }),
    );
    expect(profileDelete).toHaveBeenCalledWith({
      where: { id: 'user-one', tenant_id: 'tenant-one' },
    });
    expect(resolveAudit).toHaveBeenCalledWith({
      where: {
        id: 'one',
        tenant_id: 'tenant-one',
        event_type: 'provisioning_cleanup_required',
        resolved: false,
      },
      data: {
        resolved: true,
        resolved_at: expect.any(Date),
        updated_at: expect.any(Date),
      },
    });
    expect(updateUserById.mock.invocationCallOrder[0]).toBeLessThan(
      studentDelete.mock.invocationCallOrder[0],
    );
    expect(studentDelete.mock.invocationCallOrder[0]).toBeLessThan(
      deleteUser.mock.invocationCallOrder[0],
    );
    expect(deleteUser.mock.invocationCallOrder[0]).toBeLessThan(
      publicUserDelete.mock.invocationCallOrder[0],
    );
    expect(publicUserDelete.mock.invocationCallOrder[0]).toBeLessThan(
      resolveAudit.mock.invocationCallOrder[0],
    );
  });

  it('preserves every domain row when Auth cannot be made non-loginable', async () => {
    findMany.mockResolvedValue([event('blocked')]);
    count.mockResolvedValue(1);
    updateUserById.mockResolvedValue({ error: { message: 'ban denied' } });

    await expect(service.repairPending()).resolves.toEqual({
      repaired: 0,
      failed: 1,
      remaining: 1,
    });

    expect(transaction).not.toHaveBeenCalled();
    expect(deleteUser).not.toHaveBeenCalled();
    expect(resolveAudit).not.toHaveBeenCalled();
  });

  it('leaves a malformed item unresolved and continues with the next repair', async () => {
    findMany.mockResolvedValue([
      event('malformed', { resources: ['profile'] }),
      event('healthy', {
        schema_version: 1,
        identity_custody: 'verified',
        auth_user_id: 'user-healthy',
        resources: ['profile'],
      }),
    ]);
    count.mockResolvedValue(1);

    await expect(service.repairPending()).resolves.toEqual({
      repaired: 1,
      failed: 1,
      remaining: 1,
    });

    expect(updateUserById).toHaveBeenCalledTimes(1);
    expect(updateUserById).toHaveBeenCalledWith('user-healthy', {
      ban_duration: '876000h',
    });
    expect(profileDelete).toHaveBeenCalledWith({
      where: { id: 'user-healthy', tenant_id: 'tenant-healthy' },
    });
  });

  it('bounds each global repair pass and reports remaining work', async () => {
    findMany.mockResolvedValue([]);
    count.mockResolvedValue(121);

    await expect(service.repairPending(10_000)).resolves.toEqual({
      repaired: 0,
      failed: 0,
      remaining: 121,
    });
    expect(findMany).toHaveBeenCalledWith({
      where: {
        event_type: 'provisioning_cleanup_required',
        resolved: false,
      },
      select: { id: true, tenant_id: true, metadata: true },
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      take: 100,
    });
  });
});
