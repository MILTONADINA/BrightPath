import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { OrganizationFeatureFlagsController } from './organization-feature-flags.controller';
import { OrganizationFeatureFlagsService } from './organization-feature-flags.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('OrganizationFeatureFlagsController', () => {
  let controller: OrganizationFeatureFlagsController;
  const service = {
    setOverrideByKey: jest.fn(),
    setOverrideById: jest.fn(),
    createTenantFlag: jest.fn(),
  };

  const user = (tenant_id?: string) => ({ sub: 'u1', tenant_id }) as any;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrganizationFeatureFlagsController],
      providers: [
        { provide: OrganizationFeatureFlagsService, useValue: service },
        { provide: PrismaService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(OrganizationFeatureFlagsController);
  });

  it('sets an override by key scoped to the JWT tenant', async () => {
    service.setOverrideByKey.mockResolvedValue({ ok: true });
    await controller.setOverrideByKey(user('t1'), 'attendance-v2', {
      isEnabled: true,
    });
    expect(service.setOverrideByKey).toHaveBeenCalledWith(
      't1',
      'attendance-v2',
      true,
    );
  });

  it('toggles an override by id scoped to the JWT tenant', async () => {
    service.setOverrideById.mockResolvedValue({ ok: true });
    await controller.toggleById(user('t1'), 'flag-1', { isEnabled: false });
    expect(service.setOverrideById).toHaveBeenCalledWith('t1', 'flag-1', false);
  });

  it('rejects when tenant context is missing', () => {
    expect(() =>
      controller.setOverrideByKey(user(undefined), 'k', {
        isEnabled: true,
      }),
    ).toThrow(BadRequestException);
    expect(() =>
      controller.toggleById(user(undefined), 'id', { isEnabled: true }),
    ).toThrow(BadRequestException);
  });

  it('createFlag delegates key + enabled scoped to the JWT tenant', async () => {
    service.createTenantFlag.mockResolvedValue({ id: 'ff1' });
    await controller.createFlag(user('t1'), {
      feature_key: 'attendance-v2',
      is_enabled: true,
      tenant_id: 'ignored',
      metadata: { a: 1 },
    });
    expect(service.createTenantFlag).toHaveBeenCalledWith(
      't1',
      'attendance-v2',
      true,
    );
  });

  it('createFlag rejects when tenant context is missing', () => {
    expect(() =>
      controller.createFlag(user(undefined), {
        feature_key: 'k',
        is_enabled: true,
      }),
    ).toThrow(BadRequestException);
  });

  it.each(['createFlag', 'setOverrideByKey', 'toggleById'] as const)(
    '%s matches the canonical ADMIN/OWNER feature-management policy',
    (method) => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        OrganizationFeatureFlagsController.prototype[method],
      );
      expect(roles).toEqual([UserRole.ADMIN, UserRole.OWNER]);
      expect(roles).not.toContain(UserRole.PRINCIPAL);
    },
  );
});

describe('OrganizationFeatureFlagsService', () => {
  let service: OrganizationFeatureFlagsService;
  const prisma = {
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new OrganizationFeatureFlagsService(prisma as any);
  });

  it('upserts an override when the flag key exists', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{ key: 'k1' }]);
    prisma.$executeRaw.mockResolvedValueOnce(1);
    const res = await service.setOverrideByKey('t1', 'k1', true);
    expect(prisma.$executeRaw).toHaveBeenCalled();
    expect(res).toEqual({
      tenant_id: 't1',
      feature_key: 'k1',
      is_enabled: true,
    });
  });

  it('404s when the flag key does not exist', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([]);
    await expect(service.setOverrideByKey('t1', 'nope', true)).rejects.toThrow(
      "Feature flag 'nope' not found",
    );
  });

  it('resolves an id to its key before upserting', async () => {
    prisma.$queryRaw
      .mockResolvedValueOnce([{ key: 'k2' }]) // resolve id -> key
      .mockResolvedValueOnce([{ key: 'k2' }]); // setOverrideByKey existence check
    prisma.$executeRaw.mockResolvedValueOnce(1);
    const res = await service.setOverrideById('t1', 'flag-uuid', false);
    expect(res.feature_key).toBe('k2');
  });

  it('404s when the flag id does not exist', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([]);
    await expect(
      service.setOverrideById('t1', 'missing', true),
    ).rejects.toThrow("Feature flag 'missing' not found");
  });

  it('createTenantFlag upserts and maps the returned row', async () => {
    prisma.$queryRaw
      .mockResolvedValueOnce([{ key: 'k1' }]) // existence check
      .mockResolvedValueOnce([
        {
          id: 'ff-1',
          created_at: new Date('2026-01-01T00:00:00Z'),
          updated_at: new Date('2026-01-02T00:00:00Z'),
        },
      ]); // INSERT ... RETURNING
    const res = await service.createTenantFlag('t1', 'k1', true);
    expect(res).toEqual({
      id: 'ff-1',
      tenant_id: 't1',
      feature_key: 'k1',
      is_enabled: true,
      metadata: {},
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-02T00:00:00.000Z',
    });
  });

  it('createTenantFlag falls back to empty strings when timestamps are null', async () => {
    prisma.$queryRaw
      .mockResolvedValueOnce([{ key: 'k1' }])
      .mockResolvedValueOnce([
        { id: 'ff-2', created_at: null, updated_at: null },
      ]);
    const res = await service.createTenantFlag('t1', 'k1', false);
    expect(res.created_at).toBe('');
    expect(res.updated_at).toBe('');
    expect(res.is_enabled).toBe(false);
  });

  it('createTenantFlag 404s when the flag key does not exist', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([]);
    await expect(service.createTenantFlag('t1', 'nope', true)).rejects.toThrow(
      "Feature flag 'nope' not found",
    );
  });
});
