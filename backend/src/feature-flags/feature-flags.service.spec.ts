import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { FeatureFlagsService } from './feature-flags.service';
import { PrismaService } from '../prisma/prisma.service';

describe('FeatureFlagsService', () => {
  let service: FeatureFlagsService;

  const mockPrisma = {
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FeatureFlagsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<FeatureFlagsService>(FeatureFlagsService);
    service.clearCache();
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // =========================================================================
  // isEnabled
  // =========================================================================

  describe('isEnabled', () => {
    it('should return global default when no tenant override exists', async () => {
      // No tenant override
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([]) // findTenantOverride
        .mockResolvedValueOnce([
          { key: 'my-feature', is_enabled: true, default_enabled: true },
        ]); // findFlagByKey

      const result = await service.isEnabled('my-feature', 'tenant-1');
      expect(result).toBe(true);
    });

    it('should return tenant override when one exists', async () => {
      // Tenant override = disabled
      mockPrisma.$queryRaw.mockResolvedValueOnce([{ enabled: false }]);

      const result = await service.isEnabled('my-feature', 'tenant-1');
      expect(result).toBe(false);
    });

    it('should return false for nonexistent flag without tenant', async () => {
      mockPrisma.$queryRaw.mockResolvedValueOnce([]); // findFlagByKey

      const result = await service.isEnabled('nonexistent');
      expect(result).toBe(false);
    });

    it('should use cache on second call within TTL', async () => {
      mockPrisma.$queryRaw.mockResolvedValueOnce([{ enabled: true }]);

      const first = await service.isEnabled('cached-feature', 'tenant-1');
      const second = await service.isEnabled('cached-feature', 'tenant-1');

      expect(first).toBe(true);
      expect(second).toBe(true);
      // Only one DB call — second was served from cache
      expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1);
    });

    it('should return global default when no tenantId is provided', async () => {
      mockPrisma.$queryRaw.mockResolvedValueOnce([
        { key: 'global-flag', is_enabled: false, default_enabled: false },
      ]);

      const result = await service.isEnabled('global-flag');
      expect(result).toBe(false);
    });
  });

  // =========================================================================
  // getAllFlags
  // =========================================================================

  describe('getAllFlags', () => {
    it('should return all flags without overrides when no tenantId', async () => {
      mockPrisma.$queryRaw.mockResolvedValueOnce([
        {
          key: 'flag-a',
          name: 'Flag A',
          description: null,
          is_enabled: true,
          default_enabled: true,
        },
        {
          key: 'flag-b',
          name: 'Flag B',
          description: 'B desc',
          is_enabled: false,
          default_enabled: false,
        },
      ]);

      const result = await service.getAllFlags();

      expect(result).toHaveLength(2);
      expect(result[0].enabled).toBe(true);
      expect(result[0].has_override).toBe(false);
      expect(result[1].enabled).toBe(false);
    });

    it('should apply tenant overrides when tenantId is given', async () => {
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([
          {
            key: 'flag-a',
            name: 'Flag A',
            description: null,
            is_enabled: false,
            default_enabled: false,
          },
        ])
        .mockResolvedValueOnce([
          { feature_key: 'flag-a', enabled: true },
        ]);

      const result = await service.getAllFlags('tenant-1');

      expect(result).toHaveLength(1);
      expect(result[0].enabled).toBe(true);
      expect(result[0].has_override).toBe(true);
      expect(result[0].default_enabled).toBe(false);
    });
  });

  // =========================================================================
  // createFlag
  // =========================================================================

  describe('createFlag', () => {
    it('should create a new flag', async () => {
      // findFlagByKey (check duplicate) => not found
      mockPrisma.$queryRaw.mockResolvedValueOnce([]);
      // $executeRaw for INSERT
      mockPrisma.$executeRaw.mockResolvedValueOnce(1);
      // findFlagByKey (return created)
      mockPrisma.$queryRaw.mockResolvedValueOnce([
        {
          id: 'uuid-1',
          key: 'new-flag',
          name: 'New Flag',
          description: null,
          is_enabled: false,
          default_enabled: false,
        },
      ]);

      const result = await service.createFlag({
        key: 'new-flag',
        name: 'New Flag',
      });

      expect(result).toBeDefined();
      expect(result?.key).toBe('new-flag');
      expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(1);
    });

    it('should throw ConflictException for duplicate key', async () => {
      mockPrisma.$queryRaw.mockResolvedValueOnce([
        { key: 'existing-flag', name: 'Existing', is_enabled: true },
      ]);

      await expect(
        service.createFlag({ key: 'existing-flag', name: 'Existing' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  // =========================================================================
  // setFlag
  // =========================================================================

  describe('setFlag', () => {
    it('should update flag default', async () => {
      mockPrisma.$queryRaw.mockResolvedValueOnce([
        {
          key: 'my-flag',
          name: 'My Flag',
          description: null,
          is_enabled: false,
          default_enabled: false,
        },
      ]);
      mockPrisma.$executeRaw.mockResolvedValueOnce(1);
      mockPrisma.$queryRaw.mockResolvedValueOnce([
        {
          key: 'my-flag',
          name: 'My Flag',
          description: null,
          is_enabled: true,
          default_enabled: true,
        },
      ]);

      const result = await service.setFlag('my-flag', {
        default_enabled: true,
      });

      expect(result?.default_enabled).toBe(true);
    });

    it('should throw NotFoundException for unknown flag', async () => {
      mockPrisma.$queryRaw.mockResolvedValueOnce([]);

      await expect(
        service.setFlag('nope', { default_enabled: true }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // =========================================================================
  // setTenantOverride
  // =========================================================================

  describe('setTenantOverride', () => {
    it('should create or update an override', async () => {
      mockPrisma.$queryRaw.mockResolvedValueOnce([
        { key: 'bulk-sms', name: 'Bulk SMS', is_enabled: false },
      ]);
      mockPrisma.$executeRaw.mockResolvedValueOnce(1);

      const result = await service.setTenantOverride(
        'tenant-1',
        'bulk-sms',
        true,
      );

      expect(result.enabled).toBe(true);
      expect(result.tenant_id).toBe('tenant-1');
    });

    it('should throw NotFoundException for unknown flag', async () => {
      mockPrisma.$queryRaw.mockResolvedValueOnce([]);

      await expect(
        service.setTenantOverride('tenant-1', 'nope', true),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // =========================================================================
  // removeOverride
  // =========================================================================

  describe('removeOverride', () => {
    it('should delete an existing override', async () => {
      mockPrisma.$executeRaw.mockResolvedValueOnce(1);

      const result = await service.removeOverride('tenant-1', 'bulk-sms');
      expect(result.success).toBe(true);
    });

    it('should throw NotFoundException when no override exists', async () => {
      mockPrisma.$executeRaw.mockResolvedValueOnce(0);

      await expect(
        service.removeOverride('tenant-1', 'nope'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // =========================================================================
  // Cache behavior
  // =========================================================================

  describe('cache', () => {
    it('should invalidate cache after setFlag', async () => {
      // Prime cache
      mockPrisma.$queryRaw.mockResolvedValueOnce([{ enabled: true }]);
      await service.isEnabled('test-flag', 'tenant-1');

      // setFlag invalidates cache
      mockPrisma.$queryRaw.mockResolvedValueOnce([
        { key: 'test-flag', name: 'Test', is_enabled: true, default_enabled: true },
      ]);
      mockPrisma.$executeRaw.mockResolvedValueOnce(1);
      mockPrisma.$queryRaw.mockResolvedValueOnce([
        { key: 'test-flag', name: 'Test', is_enabled: false, default_enabled: false },
      ]);
      await service.setFlag('test-flag', { default_enabled: false });

      // Next isEnabled should hit DB again
      mockPrisma.$queryRaw.mockResolvedValueOnce([{ enabled: false }]);
      const result = await service.isEnabled('test-flag', 'tenant-1');
      expect(result).toBe(false);
    });

    it('should clear all cache entries', () => {
      // Just test it doesn't throw
      service.clearCache();
    });
  });
});
