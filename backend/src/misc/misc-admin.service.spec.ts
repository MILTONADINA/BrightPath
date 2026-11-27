import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { MiscEmailWhitelistService } from './misc-email-whitelist.service';
import { MiscContractOverridesService } from './misc-contract-overrides.service';
import { PrismaService } from '../prisma/prisma.service';

describe('MiscEmailWhitelistService', () => {
  let service: MiscEmailWhitelistService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn() },
    email_whitelist: {
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn((work: unknown) =>
      typeof work === 'function'
        ? (work as (tx: unknown) => unknown)(prisma)
        : Promise.all(work as Promise<unknown>[]),
    ),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MiscEmailWhitelistService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MiscEmailWhitelistService);
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    prisma.email_whitelist.updateMany.mockResolvedValue({ count: 1 });
  });

  it('throws Forbidden when no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
    await expect(service.list('u1')).rejects.toThrow(ForbiddenException);
  });

  it('presents email + serialised metadata on create', async () => {
    prisma.email_whitelist.findFirst.mockResolvedValueOnce(null);
    prisma.email_whitelist.create.mockResolvedValue({
      id: 'w1',
      tenant_id: 't1',
      email_pattern: 'a@b.com',
      description: JSON.stringify({
        user_type: 'staff',
        first_name: 'A',
        last_name: 'B',
      }),
      is_active: true,
      created_at: new Date(),
    });
    const res = await service.create('u1', {
      email: 'a@b.com',
      user_type: 'staff',
      first_name: 'A',
      last_name: 'B',
    });
    expect(res.email).toBe('a@b.com');
    expect(res.user_type).toBe('staff');
  });

  it('create dedups on (tenant_id, email_pattern): re-activates in place, no new row', async () => {
    prisma.email_whitelist.findFirst
      .mockResolvedValueOnce({ id: 'w1' })
      .mockResolvedValueOnce({
        id: 'w1',
        tenant_id: 't1',
        email_pattern: 'a@b.com',
        description: JSON.stringify({ user_type: 'staff' }),
        is_active: true,
        created_at: new Date(),
      });

    const res = await service.create('u1', {
      email: 'a@b.com',
      user_type: 'staff',
    });

    expect(prisma.email_whitelist.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 't1',
        email_pattern: { equals: 'a@b.com', mode: 'insensitive' },
      },
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      select: { id: true },
    });
    expect(prisma.email_whitelist.updateMany).toHaveBeenCalledWith({
      where: { id: 'w1', tenant_id: 't1' },
      data: expect.objectContaining({ is_active: true }),
    });
    expect(prisma.email_whitelist.create).not.toHaveBeenCalled();
    expect(res.email).toBe('a@b.com');
    expect(prisma.$executeRaw).toHaveBeenCalled();
  });

  it('database-serializes two concurrent creates to one logical row', async () => {
    let row: any = null;
    let transactionTail = Promise.resolve();
    prisma.$transaction.mockImplementation((work: unknown) => {
      if (typeof work !== 'function') {
        return Promise.all(work as Promise<unknown>[]);
      }
      const run = transactionTail.then(() =>
        (work as (tx: unknown) => unknown)(prisma),
      );
      transactionTail = run.then(
        () => undefined,
        () => undefined,
      );
      return run;
    });
    prisma.email_whitelist.findFirst.mockImplementation(async (args: any) =>
      args.select ? (row ? { id: row.id } : null) : row,
    );
    prisma.email_whitelist.create.mockImplementation(async ({ data }: any) => {
      row = { id: 'winner', created_at: new Date(), ...data };
      return row;
    });
    prisma.email_whitelist.updateMany.mockImplementation(
      async ({ data }: any) => {
        row = { ...row, ...data };
        return { count: 1 };
      },
    );

    const [first, second] = await Promise.all([
      service.create('u1', { email: 'Same@School.test' }),
      service.create('u1', { email: 'same@school.test' }),
    ]);

    expect(first.id).toBe('winner');
    expect(second.id).toBe('winner');
    expect(prisma.email_whitelist.create).toHaveBeenCalledTimes(1);
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(2);
  });

  it('rejects a school-scoped admin before the tenant-wide whitelist write', async () => {
    prisma.user_roles.findMany.mockResolvedValueOnce([
      { role: 'admin', organization_id: 'school-a' },
    ]);

    await expect(
      service.create('u1', { email: 'a@b.com' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.email_whitelist.create).not.toHaveBeenCalled();
  });

  it('list presents tenant rows and survives malformed metadata JSON', async () => {
    prisma.email_whitelist.count.mockResolvedValue(1);
    prisma.email_whitelist.findMany.mockResolvedValue([
      {
        id: 'w1',
        tenant_id: 't1',
        email_pattern: 'a@b.com',
        description: '{not valid json',
        is_active: null,
        created_at: null,
      },
    ]);

    const res = await service.list('u1');

    expect(prisma.email_whitelist.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 't1', is_active: true },
      }),
    );
    // bad JSON -> meta defaults to {} so fields fall back to '' / null / true.
    expect(res.data[0]).toMatchObject({
      email: 'a@b.com',
      user_type: '',
      first_name: '',
      is_active: true,
      expires_at: null,
    });
    expect(typeof res.data[0].created_at).toBe('string');
    expect(res.meta).toEqual({ total: 1, hasMore: false, nextCursor: null });
  });

  it('returns a stable cursor that keeps the 101st active email reachable', async () => {
    const rows = Array.from({ length: 101 }, (_, index) => ({
      id: `w${101 - index}`,
      tenant_id: 't1',
      email_pattern: `person${101 - index}@school.test`,
      description: null,
      is_active: true,
      created_at: new Date(2026, 0, 101 - index),
    }));
    prisma.email_whitelist.count.mockResolvedValue(101);
    prisma.email_whitelist.findMany
      .mockResolvedValueOnce(rows.slice(0, 101))
      .mockResolvedValueOnce([rows[100]]);

    const first = await service.list('u1', { limit: 100 });
    const second = await service.list('u1', {
      limit: 100,
      after: first.meta.nextCursor ?? undefined,
    });

    expect(first.data).toHaveLength(100);
    expect(first.meta).toEqual({ total: 101, hasMore: true, nextCursor: 'w2' });
    expect(second.data[0].id).toBe('w1');
    expect(prisma.email_whitelist.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ cursor: { id: 'w2' }, skip: 1, take: 101 }),
    );
  });

  it('remove 404s when not in tenant', async () => {
    prisma.email_whitelist.findFirst.mockResolvedValueOnce(null);
    await expect(service.remove('u1', 'w1')).rejects.toThrow(NotFoundException);
  });

  it('remove flips is_active=false (soft delete)', async () => {
    prisma.email_whitelist.findFirst.mockResolvedValueOnce({
      email_pattern: 'A@B.com',
    });
    const res = await service.remove('u1', 'w1');
    expect(res).toEqual({ success: true });
    expect(prisma.email_whitelist.updateMany).toHaveBeenCalledWith({
      where: {
        tenant_id: 't1',
        email_pattern: { equals: 'a@b.com', mode: 'insensitive' },
        is_active: true,
      },
      data: { is_active: false, updated_at: expect.any(Date) },
    });
  });
});

describe('MiscContractOverridesService', () => {
  let service: MiscContractOverridesService;
  const prisma = {
    tenants: { findUnique: jest.fn() },
    contract_overrides: {
      findMany: jest.fn(),
      create: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MiscContractOverridesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MiscContractOverridesService);
    jest.clearAllMocks();
    // Target tenant exists by default for the happy-path tests.
    prisma.tenants.findUnique.mockResolvedValue({ id: 'target-tenant' });
  });

  it('create writes to the DTO target tenant (cross-tenant platform admin)', async () => {
    prisma.contract_overrides.create.mockResolvedValue({
      id: 'o1',
      tenant_id: 'target-tenant',
      override_type: 'max_seats',
      new_value: { is_enabled: true, override_value: 5 },
      expiry_date: null,
      approved_by: 'platform-admin-auth-tag',
      created_at: new Date(),
      updated_at: new Date(),
    });
    // The override must land on dto.tenant_id (the selected customer tenant),
    // NOT the platform admin's own profile tenant.
    const res = await service.create('platform-admin-auth-tag', {
      tenant_id: 'target-tenant',
      feature_key: 'max_seats',
      is_enabled: true,
      override_value: 5,
    });
    expect(res.feature_key).toBe('max_seats');
    expect(prisma.tenants.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'target-tenant' } }),
    );
    expect(prisma.contract_overrides.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'target-tenant',
          staff_id: null,
          approved_by: 'platform-admin-auth-tag',
        }),
      }),
    );
  });

  it('create 404s when the target tenant does not exist and does not write', async () => {
    prisma.tenants.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.create('u1', {
        tenant_id: 'ghost-tenant',
        feature_key: 'max_seats',
        is_enabled: true,
      }),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.contract_overrides.create).not.toHaveBeenCalled();
  });

  it('list scopes to a tenant when one is supplied and presents rows', async () => {
    prisma.contract_overrides.findMany.mockResolvedValue([
      {
        id: 'o1',
        tenant_id: 't9',
        override_type: 'max_seats',
        new_value: { override_value: 5, is_enabled: false, reason: 'pilot' },
        expiry_date: new Date('2026-06-01T00:00:00Z'),
        approved_by: 'u1',
        created_at: new Date('2026-01-01T00:00:00Z'),
        updated_at: new Date('2026-01-02T00:00:00Z'),
      },
    ]);

    const res = await service.list('t9');

    expect(prisma.contract_overrides.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: 't9' } }),
    );
    expect(res[0]).toMatchObject({
      feature_key: 'max_seats',
      override_value: 5,
      is_enabled: false,
      reason: 'pilot',
    });
  });

  it('list with no tenant uses an empty filter and presents null fallbacks', async () => {
    prisma.contract_overrides.findMany.mockResolvedValue([
      {
        id: 'o2',
        tenant_id: 't1',
        override_type: 'feature_x',
        new_value: null,
        expiry_date: null,
        approved_by: null,
        created_at: null,
        updated_at: null,
      },
    ]);

    const res = await service.list();

    expect(prisma.contract_overrides.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: {} }),
    );
    expect(res[0]).toMatchObject({
      override_value: null,
      is_enabled: true,
      reason: null,
      expires_at: null,
    });
    expect(typeof res[0].created_at).toBe('string');
    expect(typeof res[0].updated_at).toBe('string');
  });

  /**
   * A tenant-predicated findFirst: the row is found only when EVERY key of the
   * filter matches. Dropping `tenant_id` from the service predicate makes the
   * other-tenant fixture visible, which is exactly what the 404 tests guard.
   */
  const findFirstMatching = (rows: Array<Record<string, unknown>>) =>
    jest.fn(async ({ where }: { where: Record<string, unknown> }) =>
      rows.find((row) =>
        Object.entries(where).every(([key, value]) => row[key] === value),
      ),
    );

  it('update 404s when the override is missing and does not write', async () => {
    prisma.contract_overrides.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.update('u1', 'o1', 't9', { is_enabled: false }),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.contract_overrides.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'o1', tenant_id: 't9' } }),
    );
    expect(prisma.contract_overrides.update).not.toHaveBeenCalled();
  });

  it('update 404s and writes nothing when the override belongs to another tenant', async () => {
    // Same id, different tenant: the platform admin named tenant B, the row is
    // tenant A's. Backend Prisma bypasses RLS, so only the { id, tenant_id }
    // predicate keeps the read inside the named tenant.
    prisma.contract_overrides.findFirst.mockImplementation(
      findFirstMatching([
        {
          id: 'o1',
          tenant_id: 'tenant-a',
          override_type: 'max_seats',
          new_value: { is_enabled: true },
        },
      ]),
    );
    await expect(
      service.update('u1', 'o1', 'tenant-b', { is_enabled: false }),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.contract_overrides.update).not.toHaveBeenCalled();
  });

  it('update merges new values over prior new_value JSON', async () => {
    prisma.contract_overrides.findFirst.mockResolvedValueOnce({
      id: 'o1',
      tenant_id: 't9',
      override_type: 'max_seats',
      new_value: {
        feature_key: 'max_seats',
        is_enabled: true,
        override_value: 5,
        reason: 'old',
      },
      expiry_date: null,
      approved_by: 'u1',
      created_at: new Date(),
      updated_at: new Date(),
    });
    prisma.contract_overrides.update.mockResolvedValue({
      id: 'o1',
      tenant_id: 't9',
      override_type: 'max_seats',
      new_value: {
        feature_key: 'max_seats',
        is_enabled: false,
        override_value: 10,
        reason: 'new',
      },
      expiry_date: new Date('2026-07-01T00:00:00Z'),
      approved_by: 'u1',
      created_at: new Date(),
      updated_at: new Date(),
    });

    const res = await service.update('u1', 'o1', 't9', {
      is_enabled: false,
      override_value: 10,
      reason: 'new',
      expires_at: '2026-07-01T00:00:00.000Z',
    });

    expect(prisma.contract_overrides.update.mock.calls[0][0].where).toEqual({
      id: 'o1',
      tenant_id: 't9',
    });
    const data = prisma.contract_overrides.update.mock.calls[0][0].data;
    expect(data.new_value).toMatchObject({
      feature_key: 'max_seats',
      is_enabled: false,
      override_value: 10,
      reason: 'new',
    });
    expect(data.expiry_date).toBeInstanceOf(Date);
    expect(res.is_enabled).toBe(false);
  });

  it('update keeps prior values when the dto omits fields', async () => {
    prisma.contract_overrides.findFirst.mockResolvedValueOnce({
      id: 'o1',
      tenant_id: 't9',
      override_type: 'max_seats',
      new_value: {}, // empty -> exercises the existing.override_type fallbacks
      expiry_date: null,
      approved_by: 'u1',
      created_at: new Date(),
      updated_at: new Date(),
    });
    prisma.contract_overrides.update.mockResolvedValue({
      id: 'o1',
      tenant_id: 't9',
      override_type: 'max_seats',
      new_value: {},
      expiry_date: null,
      approved_by: 'u1',
      created_at: new Date(),
      updated_at: new Date(),
    });

    await service.update('u1', 'o1', 't9', {});

    const data = prisma.contract_overrides.update.mock.calls[0][0].data;
    // feature_key omitted -> falls back to existing.override_type.
    expect(data.override_type).toBe('max_seats');
    expect(data.new_value).toMatchObject({
      feature_key: 'max_seats',
      is_enabled: true,
      override_value: null,
      reason: null,
    });
    // expires_at omitted -> no expiry_date key in the update payload.
    expect(data.expiry_date).toBeUndefined();
  });

  it('remove looks up the override in the named tenant and 404s when missing', async () => {
    prisma.contract_overrides.findFirst.mockResolvedValueOnce(null);
    await expect(service.remove('u1', 'o1', 't9')).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.contract_overrides.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'o1', tenant_id: 't9' } }),
    );
    expect(prisma.contract_overrides.delete).not.toHaveBeenCalled();
  });

  it('remove 404s and deletes nothing when the override belongs to another tenant', async () => {
    prisma.contract_overrides.findFirst.mockImplementation(
      findFirstMatching([{ id: 'o1', tenant_id: 'tenant-a' }]),
    );
    await expect(service.remove('u1', 'o1', 'tenant-b')).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.contract_overrides.delete).not.toHaveBeenCalled();
  });

  it('remove hard-deletes inside the named tenant (no soft-delete column)', async () => {
    prisma.contract_overrides.findFirst.mockResolvedValueOnce({ id: 'o1' });
    prisma.contract_overrides.delete.mockResolvedValue({});
    const res = await service.remove('u1', 'o1', 't9');
    expect(res).toEqual({ success: true });
    expect(prisma.contract_overrides.delete).toHaveBeenCalledWith({
      where: { id: 'o1', tenant_id: 't9' },
    });
  });
});
