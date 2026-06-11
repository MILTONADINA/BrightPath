import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { OrganizationFeatureFlagsController } from './organization-feature-flags.controller';
import { OrganizationFeatureFlagsService } from './organization-feature-flags.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('OrganizationFeatureFlagsController', () => {
  let controller: OrganizationFeatureFlagsController;
  const service = {
    setOverrideByKey: jest.fn(),
    setOverrideById: jest.fn(),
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
});
