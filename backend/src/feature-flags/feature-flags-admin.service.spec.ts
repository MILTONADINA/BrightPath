import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { FeatureFlagsAdminService } from './feature-flags-admin.service';
import { FeatureFlagsCoreService } from './feature-flags-core.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Direct branch/function coverage for the write/management admin service.
 * The facade spec exercises these methods indirectly; this suite pins every
 * conditional branch (`?? false`, the setFlag `?? ` fallback chain, the
 * Conflict/NotFound throw paths, and the `result === 0` delete branch) on
 * BOTH sides so the global gate stays green if the facade wiring ever changes.
 */
describe('FeatureFlagsAdminService', () => {
  let service: FeatureFlagsAdminService;

  const prisma = {
    $executeRaw: jest.fn(),
  };

  const core = {
    findFlagByKey: jest.fn(),
    invalidateCacheForKey: jest.fn(),
    invalidateCacheForTenant: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FeatureFlagsAdminService,
        { provide: PrismaService, useValue: prisma },
        { provide: FeatureFlagsCoreService, useValue: core },
      ],
    }).compile();

    service = module.get<FeatureFlagsAdminService>(FeatureFlagsAdminService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // =========================================================================
  // createFlag
  // =========================================================================
  describe('createFlag', () => {
    it('creates a flag and uses dto.default_enabled when provided (truthy branch)', async () => {
      const values: any[] = [];
      prisma.$executeRaw.mockImplementation((_strings: any, ...args: any[]) => {
        values.push(...args);
        return Promise.resolve(1);
      });
      core.findFlagByKey
        .mockResolvedValueOnce(null) // duplicate check → not found
        .mockResolvedValueOnce({ key: 'k', default_enabled: true }); // return created

      const result = await service.createFlag({
        key: 'k',
        name: 'K',
        description: 'desc',
        default_enabled: true,
      });

      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
      // interpolated order: key, name, description, defaultEnabled, defaultEnabled
      expect(values[0]).toBe('k');
      expect(values[1]).toBe('K');
      expect(values[2]).toBe('desc');
      expect(values[3]).toBe(true);
      expect(values[4]).toBe(true);
      expect(core.invalidateCacheForKey).toHaveBeenCalledWith('k');
      expect(result).toEqual({ key: 'k', default_enabled: true });
    });

    it('defaults default_enabled to false and description to null when omitted (?? branches)', async () => {
      const values: any[] = [];
      prisma.$executeRaw.mockImplementation((_strings: any, ...args: any[]) => {
        values.push(...args);
        return Promise.resolve(1);
      });
      core.findFlagByKey
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ key: 'k2' });

      await service.createFlag({ key: 'k2', name: 'K2' });

      expect(values[2]).toBeNull(); // description ?? null
      expect(values[3]).toBe(false); // default_enabled ?? false
      expect(values[4]).toBe(false);
    });

    it('throws ConflictException when the flag already exists', async () => {
      core.findFlagByKey.mockResolvedValueOnce({ key: 'dup' });

      await expect(
        service.createFlag({ key: 'dup', name: 'Dup' }),
      ).rejects.toThrow(ConflictException);
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // setFlag
  // =========================================================================
  describe('setFlag', () => {
    it('throws NotFoundException when the flag does not exist', async () => {
      core.findFlagByKey.mockResolvedValueOnce(null);

      await expect(
        service.setFlag('missing', { default_enabled: true }),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('uses dto values when present (left side of every ?? )', async () => {
      const values: any[] = [];
      prisma.$executeRaw.mockImplementation((_strings: any, ...args: any[]) => {
        values.push(...args);
        return Promise.resolve(1);
      });
      core.findFlagByKey
        .mockResolvedValueOnce({
          name: 'Old',
          description: 'old desc',
          default_enabled: false,
          is_enabled: false,
        })
        .mockResolvedValueOnce({ key: 'flag' });

      await service.setFlag('flag', {
        name: 'New',
        description: 'new desc',
        default_enabled: true,
      });

      // order: name, description, defaultEnabled, defaultEnabled
      expect(values[0]).toBe('New');
      expect(values[1]).toBe('new desc');
      expect(values[2]).toBe(true);
      expect(values[3]).toBe(true);
      expect(core.invalidateCacheForKey).toHaveBeenCalledWith('flag');
    });

    it('falls back to existing.name/description and existing.default_enabled (middle ?? )', async () => {
      const values: any[] = [];
      prisma.$executeRaw.mockImplementation((_strings: any, ...args: any[]) => {
        values.push(...args);
        return Promise.resolve(1);
      });
      core.findFlagByKey
        .mockResolvedValueOnce({
          name: 'KeepName',
          description: 'keep desc',
          default_enabled: true,
          is_enabled: false,
        })
        .mockResolvedValueOnce({ key: 'flag' });

      await service.setFlag('flag', {}); // dto empty → all fallbacks

      expect(values[0]).toBe('KeepName');
      expect(values[1]).toBe('keep desc');
      // default_enabled ?? existing.default_enabled (true) → true
      expect(values[2]).toBe(true);
    });

    it('falls back to existing.is_enabled when default_enabled is nullish on both dto and existing (right-most ?? )', async () => {
      const values: any[] = [];
      prisma.$executeRaw.mockImplementation((_strings: any, ...args: any[]) => {
        values.push(...args);
        return Promise.resolve(1);
      });
      core.findFlagByKey
        .mockResolvedValueOnce({
          name: 'N',
          description: null,
          default_enabled: null,
          is_enabled: true,
        })
        .mockResolvedValueOnce({ key: 'flag' });

      await service.setFlag('flag', {});

      // description ?? existing.description → null (existing was null)
      expect(values[1]).toBeNull();
      // default_enabled (undefined) ?? existing.default_enabled (null) ?? existing.is_enabled (true)
      expect(values[2]).toBe(true);
    });
  });

  // =========================================================================
  // setTenantOverride
  // =========================================================================
  describe('setTenantOverride', () => {
    it('throws NotFoundException when the flag does not exist', async () => {
      core.findFlagByKey.mockResolvedValueOnce(null);

      await expect(
        service.setTenantOverride('tenant-1', 'nope', true),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('upserts the override and invalidates the tenant cache', async () => {
      const values: any[] = [];
      let sql = '';
      prisma.$executeRaw.mockImplementation((strings: any, ...args: any[]) => {
        sql = (strings as string[]).join('?');
        values.push(...args);
        return Promise.resolve(1);
      });
      core.findFlagByKey.mockResolvedValueOnce({ key: 'bulk-sms' });

      const result = await service.setTenantOverride(
        'tenant-1',
        'bulk-sms',
        true,
      );

      // R51-03: the real column is `is_enabled` (the bare `enabled` column does
      // not exist -> Postgres rejected every override write with a 500).
      expect(sql).toMatch(/\(tenant_id, feature_key, is_enabled\)/);
      expect(sql).toMatch(/DO UPDATE SET is_enabled =/);
      // order: tenantId, featureKey, enabled, enabled (DO UPDATE)
      expect(values[0]).toBe('tenant-1');
      expect(values[1]).toBe('bulk-sms');
      expect(values[2]).toBe(true);
      expect(core.invalidateCacheForTenant).toHaveBeenCalledWith(
        'tenant-1',
        'bulk-sms',
      );
      expect(result).toEqual({
        tenant_id: 'tenant-1',
        feature_key: 'bulk-sms',
        enabled: true,
      });
    });
  });

  // =========================================================================
  // removeOverride
  // =========================================================================
  describe('removeOverride', () => {
    it('deletes an existing override (result !== 0 branch)', async () => {
      prisma.$executeRaw.mockResolvedValueOnce(1);

      const result = await service.removeOverride('tenant-1', 'bulk-sms');

      expect(core.invalidateCacheForTenant).toHaveBeenCalledWith(
        'tenant-1',
        'bulk-sms',
      );
      expect(result).toEqual({ success: true });
    });

    it('throws NotFoundException when no rows were deleted (result === 0 branch)', async () => {
      prisma.$executeRaw.mockResolvedValueOnce(0);

      await expect(
        service.removeOverride('tenant-1', 'absent'),
      ).rejects.toThrow(NotFoundException);
      expect(core.invalidateCacheForTenant).not.toHaveBeenCalled();
    });
  });
});
