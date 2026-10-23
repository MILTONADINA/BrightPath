import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ActivityFeedService } from './activity-feed.service';
import { PrismaService } from '../prisma/prisma.service';
import { AUDIT_ACTION_CATEGORY_OPTIONS } from './audit-action-taxonomy';

describe('ActivityFeedService', () => {
  let service: ActivityFeedService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    audit_logs: { findMany: jest.fn(), findFirst: jest.fn() },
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
    it('returns an empty page when the authenticated tenant snapshot is absent', async () => {
      const result = await service.getTenantFeed('');
      expect(result).toEqual({
        data: [],
        meta: {
          limit: 25,
          hasMore: false,
          nextCursor: null,
          mode: 'LIVE_KEYSET',
          categories: AUDIT_ACTION_CATEGORY_OPTIONS,
        },
      });
      expect(mockPrisma.audit_logs.findMany).not.toHaveBeenCalled();
    });

    it('maps audit rows to feed items and pages by keyset, not offset', async () => {
      const extra = { ...baseRow, id: 'log-2' };
      mockPrisma.audit_logs.findMany.mockResolvedValue([baseRow, extra]);

      const result = await service.getTenantFeed('tenant-1', { limit: 1 });

      const arg = mockPrisma.audit_logs.findMany.mock.calls[0][0];
      expect(arg).toEqual(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1' },
          take: 2,
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        }),
      );
      expect(arg).not.toHaveProperty('skip');
      expect(result.data).toEqual([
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
      expect(result.meta).toEqual({
        limit: 1,
        hasMore: true,
        nextCursor: expect.any(String),
        mode: 'LIVE_KEYSET',
        categories: AUDIT_ACTION_CATEGORY_OPTIONS,
      });
    });

    it('resumes after a cursor only when it names a row of the same tenant', async () => {
      const id = 'a3d4e5f6-a7b8-4012-8def-123456789012';
      const after = Buffer.from(JSON.stringify({ version: 2, id })).toString(
        'base64url',
      );
      mockPrisma.audit_logs.findFirst.mockResolvedValue({ id });
      mockPrisma.audit_logs.findMany.mockResolvedValue([]);

      await service.getTenantFeed('tenant-1', { after });

      expect(mockPrisma.audit_logs.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1', id },
        select: { id: true },
      });
      expect(mockPrisma.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ cursor: { id }, skip: 1 }),
      );

      mockPrisma.audit_logs.findFirst.mockResolvedValue(null);
      await expect(
        service.getTenantFeed('tenant-1', { after }),
      ).rejects.toThrow(BadRequestException);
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
          tenant_id: '',
          user_id: '',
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
          limit: 25,
          hasMore: false,
          nextCursor: null,
          mode: 'LIVE_KEYSET',
          categories: AUDIT_ACTION_CATEGORY_OPTIONS,
        },
      });
      expect(mockPrisma.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 'tenant-quiet' } }),
      );
    });

    it('searches text fields but never applies substring filters to a UUID column', async () => {
      mockPrisma.audit_logs.findMany.mockResolvedValue([]);
      await service.getTenantFeed('tenant-1', {}, 'student');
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
      await service.getTenantFeed('tenant-1', {}, id);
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

        const result = await service.getTenantFeed(
          'tenant-1',
          { limit: 1 },
          undefined,
          category,
        );

        const where = mockPrisma.audit_logs.findMany.mock.calls[0][0].where;
        expect(where.OR).toContainEqual({
          action: { startsWith: expectedPrefix, mode: 'insensitive' },
        });
        expect(mockPrisma.audit_logs.findMany).toHaveBeenCalledWith(
          expect.objectContaining({ take: 2 }),
        );
        expect(result.data[0].action).toBe(action);
      },
    );

    it('combines search and category on the database query before pagination', async () => {
      mockPrisma.audit_logs.findMany.mockResolvedValue([]);

      await service.getTenantFeed('tenant-1', {}, 'invoice tagged', 'payments');

      const where = mockPrisma.audit_logs.findMany.mock.calls[0][0].where;
      expect(where.OR).toBeUndefined();
      expect(where.AND).toEqual([
        expect.objectContaining({ OR: expect.any(Array) }),
        expect.objectContaining({ OR: expect.any(Array) }),
      ]);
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
