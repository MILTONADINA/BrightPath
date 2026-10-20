import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ActivityFeedService } from './activity-feed.service';
import { PrismaService } from '../prisma/prisma.service';
import { AUDIT_ACTION_CATEGORY_OPTIONS } from './audit-action-taxonomy';

describe('ActivityFeedService', () => {
  let service: ActivityFeedService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    audit_logs: { findMany: jest.fn(), count: jest.fn() },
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
    mockPrisma.audit_logs.count.mockResolvedValue(0);
  });

  describe('resolveTenantId', () => {
    it('returns the tenant from the profile', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      await expect(service.resolveTenantId('user-1')).resolves.toBe('tenant-1');
    });

    it('refuses with a 403 when profile is missing', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);
      await expect(service.resolveTenantId('user-1')).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('getTenantFeed', () => {
    it('returns an empty page when the authenticated tenant snapshot is absent', async () => {
      const result = await service.getTenantFeed('');
      expect(result).toEqual({
        data: [],
        meta: {
          total: 0,
          limit: 20,
          offset: 0,
          hasMore: false,
          categories: AUDIT_ACTION_CATEGORY_OPTIONS,
        },
      });
      expect(mockPrisma.audit_logs.findMany).not.toHaveBeenCalled();
    });

    it('maps audit rows to feed items with details', async () => {
      mockPrisma.audit_logs.findMany.mockResolvedValue([baseRow]);
      mockPrisma.audit_logs.count.mockResolvedValue(7);

      const result = await service.getTenantFeed('tenant-1', 5, 2);

      expect(mockPrisma.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1' },
          take: 5,
          skip: 2,
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        }),
      );
      expect(result).toEqual({
        data: [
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
        ],
        meta: {
          total: 7,
          limit: 5,
          offset: 2,
          hasMore: true,
          categories: AUDIT_ACTION_CATEGORY_OPTIONS,
        },
      });
    });

    it('clamps an excessive limit to 100 and a negative offset to 0', async () => {
      mockPrisma.audit_logs.findMany.mockResolvedValue([]);

      await service.getTenantFeed('tenant-1', 99999, -5);

      expect(mockPrisma.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 100, skip: 0 }),
      );
    });

    it('uses defaults and falls back to nulls/empties when fields are absent', async () => {
      mockPrisma.audit_logs.findMany.mockResolvedValue([
        {
          ...baseRow,
          tenant_id: null,
          user_id: null,
          resource_id: null,
          changes: null,
        },
      ]);

      const result = await service.getTenantFeed('tenant-1');

      expect(result.data[0]).toEqual(
        expect.objectContaining({
          tenant_id: 'tenant-1',
          user_id: null,
          entity_id: '',
          details: undefined,
        }),
      );
    });

    it('R101: propagates a tagged audit-query outage instead of returning an empty feed', async () => {
      mockPrisma.audit_logs.findMany.mockRejectedValue(
        new Error('audit DB unavailable R101'),
      );

      await expect(service.getTenantFeed('tenant-1')).rejects.toThrow(
        'audit DB unavailable R101',
      );
    });

    it('preserves a non-Error dependency rejection', async () => {
      mockPrisma.audit_logs.findMany.mockRejectedValue('audit rejection R101');

      await expect(service.getTenantFeed('tenant-1')).rejects.toBe(
        'audit rejection R101',
      );
    });

    it('preserves a successful genuinely quiet tenant as an empty feed', async () => {
      mockPrisma.audit_logs.findMany.mockResolvedValue([]);

      await expect(service.getTenantFeed('tenant-quiet')).resolves.toEqual({
        data: [],
        meta: {
          total: 0,
          limit: 20,
          offset: 0,
          hasMore: false,
          categories: AUDIT_ACTION_CATEGORY_OPTIONS,
        },
      });
      expect(mockPrisma.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 'tenant-quiet' } }),
      );
    });

    it('searches text fields but never applies substring filters to a UUID column', async () => {
      mockPrisma.audit_logs.findMany.mockResolvedValue([]);
      await service.getTenantFeed('tenant-1', 20, 0, 'student');
      const where = mockPrisma.audit_logs.findMany.mock.calls[0][0].where;
      expect(where.OR).toEqual(
        expect.arrayContaining([
          { action: { contains: 'student', mode: 'insensitive' } },
          { resource_type: { contains: 'student', mode: 'insensitive' } },
        ]),
      );
      expect(where.OR).not.toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            resource_id: expect.objectContaining({
              contains: expect.anything(),
            }),
          }),
        ]),
      );
    });

    it('adds exact resource-id matching only for a canonical UUID search', async () => {
      const id = 'a3d4e5f6-a7b8-4012-8def-123456789012';
      mockPrisma.audit_logs.findMany.mockResolvedValue([]);
      await service.getTenantFeed('tenant-1', 20, 0, id);
      const where = mockPrisma.audit_logs.findMany.mock.calls[0][0].where;
      expect(where.OR).toContainEqual({ resource_id: { equals: id } });
    });

    it.each([
      ['students', 'student.created', 'student.'],
      ['grades', 'grade.entered', 'grade.'],
      ['payments', 'payment.recorded', 'payment.'],
      ['attendance', 'attendance.marked', 'attendance.'],
      ['staff', 'staff.created', 'staff.'],
      ['timetables', 'timetable.slot_created', 'timetable.'],
    ] as const)(
      'applies the canonical %s category for production action %s before the row cap',
      async (category, action, expectedPrefix) => {
        mockPrisma.audit_logs.findMany.mockResolvedValue([
          { ...baseRow, action },
        ]);
        mockPrisma.audit_logs.count.mockResolvedValue(1);

        const result = await service.getTenantFeed(
          'tenant-1',
          1,
          0,
          undefined,
          category,
        );

        const where = mockPrisma.audit_logs.findMany.mock.calls[0][0].where;
        expect(where.OR).toContainEqual({
          action: { startsWith: expectedPrefix, mode: 'insensitive' },
        });
        expect(mockPrisma.audit_logs.findMany).toHaveBeenCalledWith(
          expect.objectContaining({ take: 1, skip: 0 }),
        );
        expect(result.data[0].action).toBe(action);
      },
    );

    it('combines search and category on the database query before pagination', async () => {
      mockPrisma.audit_logs.findMany.mockResolvedValue([]);

      await service.getTenantFeed(
        'tenant-1',
        20,
        0,
        'invoice tagged',
        'payments',
      );

      const where = mockPrisma.audit_logs.findMany.mock.calls[0][0].where;
      expect(where.OR).toBeUndefined();
      expect(where.AND).toEqual([
        expect.objectContaining({ OR: expect.any(Array) }),
        expect.objectContaining({ OR: expect.any(Array) }),
      ]);
    });
  });

  describe('getUserFeed', () => {
    it('refuses with a 403 when no tenant resolves and does not query', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);
      await expect(service.getUserFeed('user-1', '')).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockPrisma.audit_logs.findMany).not.toHaveBeenCalled();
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
