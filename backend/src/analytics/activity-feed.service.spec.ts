import { Test, TestingModule } from '@nestjs/testing';
import { ActivityFeedService } from './activity-feed.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ActivityFeedService', () => {
  let service: ActivityFeedService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    audit_logs: { findMany: jest.fn() },
  };

  const baseRow = {
    id: 'log-1',
    tenant_id: 'tenant-1',
    user_id: 'user-1',
    action: 'student.created',
    resource_type: 'student',
    resource_id: 'stu-1',
    changes: { name: 'Ada' },
    created_at: new Date('2026-06-01T10:00:00.000Z'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ActivityFeedService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<ActivityFeedService>(ActivityFeedService);
    jest.clearAllMocks();
  });

  describe('resolveTenantId', () => {
    it('returns the tenant from the profile', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      await expect(service.resolveTenantId('user-1')).resolves.toBe('tenant-1');
    });

    it('returns empty string when profile is missing', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);
      await expect(service.resolveTenantId('user-1')).resolves.toBe('');
    });
  });

  describe('getTenantFeed', () => {
    it('returns an empty array when the tenant cannot be resolved', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      const result = await service.getTenantFeed('user-1');
      expect(result).toEqual([]);
      expect(mockPrisma.audit_logs.findMany).not.toHaveBeenCalled();
    });

    it('maps audit rows to feed items with details', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrisma.audit_logs.findMany.mockResolvedValue([baseRow]);

      const result = await service.getTenantFeed('user-1', 5, 2);

      expect(mockPrisma.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1' },
          take: 5,
          skip: 2,
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        }),
      );
      expect(result).toEqual([
        {
          id: 'log-1',
          tenant_id: 'tenant-1',
          user_id: 'user-1',
          action: 'student.created',
          entity_type: 'student',
          entity_id: 'stu-1',
          details: { name: 'Ada' },
          created_at: '2026-06-01T10:00:00.000Z',
        },
      ]);
    });

    it('clamps an excessive limit to 100 and a negative offset to 0', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrisma.audit_logs.findMany.mockResolvedValue([]);

      await service.getTenantFeed('user-1', 99999, -5);

      expect(mockPrisma.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 100, skip: 0 }),
      );
    });

    it('uses defaults and falls back to nulls/empties when fields are absent', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrisma.audit_logs.findMany.mockResolvedValue([
        {
          ...baseRow,
          tenant_id: null,
          user_id: null,
          resource_id: null,
          changes: null,
        },
      ]);

      const result = await service.getTenantFeed('user-1');

      expect(result[0]).toEqual(
        expect.objectContaining({
          tenant_id: '',
          user_id: '',
          entity_id: '',
          details: undefined,
        }),
      );
    });

    it('returns an empty array when the query throws', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrisma.audit_logs.findMany.mockRejectedValue(new Error('db down'));

      await expect(service.getTenantFeed('user-1')).resolves.toEqual([]);
    });

    it('logs a non-Error rejection without throwing', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrisma.audit_logs.findMany.mockRejectedValue('boom');

      await expect(service.getTenantFeed('user-1')).resolves.toEqual([]);
    });
  });

  describe('getUserFeed', () => {
    it('returns an empty array when no tenant resolves', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);
      const result = await service.getUserFeed('user-1', '');
      expect(result).toEqual([]);
    });

    it('scopes the query to the user when tenant is provided', async () => {
      mockPrisma.audit_logs.findMany.mockResolvedValue([baseRow]);

      const result = await service.getUserFeed('user-1', 'tenant-1');

      expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
      expect(mockPrisma.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1', user_id: 'user-1' },
        }),
      );
      expect(result).toHaveLength(1);
    });

    it('resolves the tenant when none is supplied', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-9',
      });
      mockPrisma.audit_logs.findMany.mockResolvedValue([]);

      await service.getUserFeed('user-1', '');

      expect(mockPrisma.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-9', user_id: 'user-1' },
        }),
      );
    });
  });
});
