import { Test, TestingModule } from '@nestjs/testing';
import { InternalServerErrorException } from '@nestjs/common';
import { ImpersonationAuditService } from './impersonation-audit.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ImpersonationAuditService', () => {
  let service: ImpersonationAuditService;
  let mockPrisma: { $queryRaw: jest.Mock };

  beforeEach(async () => {
    mockPrisma = { $queryRaw: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ImpersonationAuditService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(ImpersonationAuditService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('fetchLogs', () => {
    it('maps DB rows to the ImpersonationLogRow shape', async () => {
      const started = new Date('2026-01-01T10:00:00.000Z');
      const ended = new Date('2026-01-01T11:00:00.000Z');
      mockPrisma.$queryRaw.mockResolvedValue([
        {
          id: 'log-1',
          impersonator_id: 'admin-1',
          impersonator_name: 'Admin One',
          target_user_id: 'target-1',
          target_user_name: 'Target One',
          tenant_id: 'tenant-1',
          reason: 'debugging',
          started_at: started,
          ended_at: ended,
          actions_performed: 3,
        },
      ]);

      const rows = await service.fetchLogs('tenant-1', { limit: 25 });

      expect(rows).toEqual({
        items: [
          {
            id: 'log-1',
            impersonator_id: 'admin-1',
            impersonator_name: 'Admin One',
            target_user_id: 'target-1',
            target_user_name: 'Target One',
            tenant_id: 'tenant-1',
            reason: 'debugging',
            started_at: started.toISOString(),
            ended_at: ended.toISOString(),
            actions_performed: 3,
          },
        ],
        total: 0,
        pageInfo: { hasMore: false, nextCursor: null },
      });
      expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(2);
    });

    it('coerces the bigint actions_performed count (from audit_logs) to a JS number', async () => {
      // actions_performed is now a correlated COUNT(*) over audit_logs
      // (resource_type='impersonation'), which Prisma returns as a bigint.
      mockPrisma.$queryRaw.mockResolvedValue([
        {
          id: 'log-3',
          impersonator_id: 'admin-3',
          impersonator_name: 'Admin Three',
          target_user_id: 'target-3',
          target_user_name: 'Target Three',
          tenant_id: 'tenant-1',
          reason: 'audit',
          started_at: null,
          ended_at: null,
          actions_performed: BigInt(4),
        },
      ]);

      const rows = await service.fetchLogs('tenant-1');

      expect(rows.items[0].actions_performed).toBe(4);
    });

    it('coerces null/active rows and missing names to undefined', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        {
          id: 'log-2',
          impersonator_id: 'admin-2',
          impersonator_name: null,
          target_user_id: 'target-2',
          target_user_name: null,
          tenant_id: 'tenant-1',
          reason: null,
          started_at: null,
          ended_at: null,
          actions_performed: 0,
        },
      ]);

      const rows = await service.fetchLogs('tenant-1', { isActive: 'true' });

      expect(rows.items[0]).toMatchObject({
        impersonator_name: undefined,
        target_user_name: undefined,
        reason: undefined,
        started_at: null,
        ended_at: undefined,
        actions_performed: 0,
      });
    });

    it('passes forward all filters without throwing', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);
      await service.fetchLogs('tenant-1', {
        startDate: '2026-01-01',
        endDate: '2026-02-01',
        impersonatorId: 'a1',
        impersonatedId: 't1',
        isActive: 'false',
        limit: 1000,
      });
      expect(mockPrisma.$queryRaw).toHaveBeenCalled();
    });

    it('works with no filters argument', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);
      const rows = await service.fetchLogs('tenant-1');
      expect(rows).toEqual({
        items: [],
        total: 0,
        pageInfo: { hasMore: false, nextCursor: null },
      });
    });

    it('filters audit rows to the target schools in the authorizing scope', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);
      await service.fetchLogs(
        'tenant-1',
        {},
        {
          tenantWide: false,
          organizationIds: ['school-A'],
        },
      );
      const sql = mockPrisma.$queryRaw.mock.calls[0][0];
      expect(sql.strings.join('?')).toContain(
        'COALESCE(target.organization_id, target.school_id)',
      );
      expect(sql.values).toContain('school-A');
    });

    it('returns a stable next cursor and authoritative total', async () => {
      const row = (id: string) => ({
        id,
        impersonator_id: 'admin-1',
        impersonator_name: null,
        target_user_id: 'target-1',
        target_user_name: null,
        tenant_id: 'tenant-1',
        reason: null,
        started_at: new Date(),
        ended_at: null,
        actions_performed: 0,
      });
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([row('one'), row('two')])
        .mockResolvedValueOnce([{ total: 8n }]);
      const page = await service.fetchLogs(
        'tenant-1',
        { limit: 1 },
        {
          tenantWide: true,
          organizationIds: [],
        },
      );
      expect(page.items).toHaveLength(1);
      expect(page.total).toBe(8);
      expect(page.pageInfo).toEqual({ hasMore: true, nextCursor: 'one' });
    });

    it('throws InternalServerErrorException when the query fails', async () => {
      mockPrisma.$queryRaw.mockRejectedValue(new Error('db down'));
      await expect(service.fetchLogs('tenant-1')).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });

  describe('fetchStats', () => {
    it('aggregates and rounds the stats row', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        {
          total_sessions: BigInt(5),
          active_sessions: BigInt(2),
          unique_impersonators: BigInt(3),
          unique_targets: BigInt(4),
          avg_session_duration_minutes: 12.34,
        },
      ]);

      const stats = await service.fetchStats('tenant-1', 7);

      expect(stats).toEqual({
        total_sessions: 5,
        active_sessions: 2,
        unique_impersonators: 3,
        unique_targets: 4,
        avg_session_duration_minutes: 12.3,
      });
    });

    it('defaults missing/empty aggregates to zero with default period', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);
      const stats = await service.fetchStats('tenant-1');
      expect(stats).toEqual({
        total_sessions: 0,
        active_sessions: 0,
        unique_impersonators: 0,
        unique_targets: 0,
        avg_session_duration_minutes: 0,
      });
    });

    it('clamps an out-of-range period and still queries', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        {
          total_sessions: BigInt(0),
          active_sessions: BigInt(0),
          unique_impersonators: BigInt(0),
          unique_targets: BigInt(0),
          avg_session_duration_minutes: null,
        },
      ]);
      await service.fetchStats('tenant-1', 99999);
      expect(mockPrisma.$queryRaw).toHaveBeenCalled();
    });

    it('throws InternalServerErrorException when the query fails', async () => {
      mockPrisma.$queryRaw.mockRejectedValue(new Error('db down'));
      await expect(service.fetchStats('tenant-1')).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });
});
