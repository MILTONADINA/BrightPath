import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { MiscEmailWhitelistService } from './misc-email-whitelist.service';
import { MiscContractOverridesService } from './misc-contract-overrides.service';
import { PrismaService } from '../prisma/prisma.service';

describe('MiscEmailWhitelistService', () => {
  let service: MiscEmailWhitelistService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    email_whitelist: {
      findMany: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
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
    prisma.email_whitelist.findFirst.mockResolvedValueOnce({ id: 'w1' });
    prisma.email_whitelist.update.mockResolvedValue({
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
      where: { tenant_id: 't1', email_pattern: 'a@b.com' },
      select: { id: true },
    });
    expect(prisma.email_whitelist.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'w1' },
        data: expect.objectContaining({ is_active: true }),
      }),
    );
    expect(prisma.email_whitelist.create).not.toHaveBeenCalled();
    expect(res.email).toBe('a@b.com');
  });

  it('list presents tenant rows and survives malformed metadata JSON', async () => {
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
    expect(res[0]).toMatchObject({
      email: 'a@b.com',
      user_type: '',
      first_name: '',
      is_active: true,
      expires_at: null,
    });
    expect(typeof res[0].created_at).toBe('string');
  });

  it('remove 404s when not in tenant', async () => {
    prisma.email_whitelist.findFirst.mockResolvedValueOnce(null);
    await expect(service.remove('u1', 'w1')).rejects.toThrow(NotFoundException);
  });

  it('remove flips is_active=false (soft delete)', async () => {
    prisma.email_whitelist.findFirst.mockResolvedValueOnce({ id: 'w1' });
    prisma.email_whitelist.update.mockResolvedValue({});
    const res = await service.remove('u1', 'w1');
    expect(res).toEqual({ success: true });
    expect(prisma.email_whitelist.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'w1' },
        data: expect.objectContaining({ is_active: false }),
      }),
    );
  });
});

describe('MiscContractOverridesService', () => {
  let service: MiscContractOverridesService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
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
    // Caller resolves to tenant t9 by default for the happy-path tests.
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't9' });
  });

  it('create maps feature_key -> override_type and packs new_value', async () => {
    prisma.contract_overrides.create.mockResolvedValue({
      id: 'o1',
      tenant_id: 't9',
      override_type: 'max_seats',
      new_value: { is_enabled: true, override_value: 5 },
      expiry_date: null,
      approved_by: 'u1',
      created_at: new Date(),
      updated_at: new Date(),
    });
    // dto.tenant_id is the attacker-supplied target; the write must IGNORE it
    // and stamp the caller's resolved tenant (t9) instead.
    const res = await service.create('u1', {
      tenant_id: 'attacker-tenant',
      feature_key: 'max_seats',
      is_enabled: true,
      override_value: 5,
    });
    expect(res.feature_key).toBe('max_seats');
    expect(prisma.contract_overrides.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tenant_id: 't9', staff_id: 'u1' }),
      }),
    );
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

  it('update 404s when the override is missing', async () => {
    prisma.contract_overrides.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.update('u1', 'o1', { is_enabled: false }),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.contract_overrides.update).not.toHaveBeenCalled();
  });

  it('update rejects a cross-tenant override id with NotFound and does not write', async () => {
    // The override exists but belongs to another tenant -> the tenant-scoped
    // findFirst returns null, so the write must never fire.
    prisma.contract_overrides.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.update('u1', 'other-tenant-override', { is_enabled: false }),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.contract_overrides.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'other-tenant-override', tenant_id: 't9' },
      }),
    );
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

    const res = await service.update('u1', 'o1', {
      is_enabled: false,
      override_value: 10,
      reason: 'new',
      expires_at: '2026-07-01T00:00:00.000Z',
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

    await service.update('u1', 'o1', {});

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

  it('remove 404s when not in the caller tenant', async () => {
    prisma.contract_overrides.findFirst.mockResolvedValueOnce(null);
    await expect(service.remove('u1', 'o1')).rejects.toThrow(NotFoundException);
    expect(prisma.contract_overrides.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'o1', tenant_id: 't9' } }),
    );
    expect(prisma.contract_overrides.delete).not.toHaveBeenCalled();
  });

  it('remove hard-deletes (no soft-delete column)', async () => {
    prisma.contract_overrides.findFirst.mockResolvedValueOnce({ id: 'o1' });
    prisma.contract_overrides.delete.mockResolvedValue({});
    const res = await service.remove('u1', 'o1');
    expect(res).toEqual({ success: true });
    expect(prisma.contract_overrides.delete).toHaveBeenCalledWith({
      where: { id: 'o1' },
    });
  });
});
