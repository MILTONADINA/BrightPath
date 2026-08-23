import { Test, TestingModule } from '@nestjs/testing';
import { PlatformAuditJobsService } from './platform-audit-jobs.service';
import { PrismaService } from '../prisma/prisma.service';
import { encodeCreatedAtCursor } from '../common/keyset-pagination.helper';

describe('PlatformAuditJobsService', () => {
  let service: PlatformAuditJobsService;
  let prisma: {
    audit_log_entries: { findMany: jest.Mock; count: jest.Mock };
    $queryRaw: jest.Mock;
    $executeRaw: jest.Mock;
  };

  const prevUrl = process.env.SUPABASE_URL;
  const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const prevAnon = process.env.SUPABASE_ANON_KEY;

  beforeEach(async () => {
    prisma = {
      audit_log_entries: { findMany: jest.fn(), count: jest.fn() },
      $queryRaw: jest.fn(),
      $executeRaw: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformAuditJobsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(PlatformAuditJobsService);
    // Silence the Logger.error noise in the negative-path tests.
    jest.spyOn((service as any).logger, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    process.env.SUPABASE_URL = prevUrl;
    process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
    process.env.SUPABASE_ANON_KEY = prevAnon;
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getAuditLogs', () => {
    it('caps an oversized limit at 500', async () => {
      prisma.audit_log_entries.findMany.mockResolvedValue([]);
      await service.getAuditLogs(10000);
      expect(prisma.audit_log_entries.findMany).toHaveBeenCalledWith({
        orderBy: { created_at: 'desc' },
        take: 500,
      });
    });

    it('floors a negative limit at 1 and defaults a falsy/NaN limit to 100', async () => {
      prisma.audit_log_entries.findMany.mockResolvedValue([]);
      // Negative is truthy → `Number(limit) || 100` keeps -5, then Math.max(1,-5)=1.
      await service.getAuditLogs(-5);
      expect(prisma.audit_log_entries.findMany).toHaveBeenCalledWith({
        orderBy: { created_at: 'desc' },
        take: 1,
      });
      // 0 is falsy → `|| 100` default; NaN is falsy → `|| 100` default.
      await service.getAuditLogs(0);
      expect(prisma.audit_log_entries.findMany).toHaveBeenLastCalledWith({
        orderBy: { created_at: 'desc' },
        take: 100,
      });
      await service.getAuditLogs(Number.NaN);
      expect(prisma.audit_log_entries.findMany).toHaveBeenLastCalledWith({
        orderBy: { created_at: 'desc' },
        take: 100,
      });
    });

    it('uses the default limit when none is supplied', async () => {
      prisma.audit_log_entries.findMany.mockResolvedValue([]);
      await service.getAuditLogs();
      expect(prisma.audit_log_entries.findMany).toHaveBeenCalledWith({
        orderBy: { created_at: 'desc' },
        take: 100,
      });
    });
  });

  describe('getSecurityAuditLogs', () => {
    it('returns a bounded raw cursor page on success', async () => {
      const createdAt = new Date('2026-01-01T00:00:00.000Z');
      prisma.$queryRaw
        .mockResolvedValueOnce([
          { id: 'a-1', created_at: createdAt },
          { id: 'a-2', created_at: createdAt },
          { id: 'a-3', created_at: createdAt },
        ])
        .mockResolvedValueOnce([{ total: 4n }]);
      const res = await service.getSecurityAuditLogs(2);
      expect(res).toEqual({
        data: [
          { id: 'a-1', created_at: createdAt },
          { id: 'a-2', created_at: createdAt },
        ],
        meta: {
          total: 4,
          limit: 2,
          hasMore: true,
          nextCursor: expect.any(String),
        },
      });
      expect(prisma.audit_log_entries.findMany).not.toHaveBeenCalled();
    });

    it('falls back to the ORM when the raw query throws', async () => {
      prisma.$queryRaw.mockRejectedValue(new Error('relation missing'));
      prisma.audit_log_entries.findMany.mockResolvedValue([{ id: 'orm-1' }]);
      prisma.audit_log_entries.count.mockResolvedValue(1);
      const res = await service.getSecurityAuditLogs();
      expect(res).toEqual({
        data: [{ id: 'orm-1' }],
        meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
      });
      expect(prisma.audit_log_entries.findMany).toHaveBeenCalledWith({
        where: {},
        take: 101,
        orderBy: [
          { created_at: { sort: 'desc', nulls: 'last' } },
          { id: 'desc' },
        ],
      });
    });

    it('logs the non-Error rejection branch (error?.message ?? error)', async () => {
      prisma.$queryRaw.mockRejectedValue('boom-string');
      prisma.audit_log_entries.findMany.mockResolvedValue([]);
      prisma.audit_log_entries.count.mockResolvedValue(0);
      await expect(service.getSecurityAuditLogs()).resolves.toEqual({
        data: [],
        meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
      });
    });

    it('honours an explicit caller limit and cursor on an empty final page', async () => {
      prisma.$queryRaw.mockRejectedValue(new Error('relation missing'));
      prisma.audit_log_entries.findMany.mockResolvedValue([]);
      prisma.audit_log_entries.count.mockResolvedValue(40);
      const after = encodeCreatedAtCursor({
        id: 'audit-37',
        created_at: new Date('2026-01-01T00:00:00.000Z'),
      });

      const res = await service.getSecurityAuditLogs(37, after);

      expect(res.meta).toEqual({
        total: 40,
        limit: 37,
        hasMore: false,
        nextCursor: null,
      });
      expect(prisma.audit_log_entries.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 38,
          where: {},
          cursor: { id: 'audit-37' },
          skip: 1,
        }),
      );
    });

    it('preserves a single-page raw audit result', async () => {
      const createdAt = new Date('2026-01-01T00:00:00.000Z');
      prisma.$queryRaw
        .mockResolvedValueOnce([{ id: 'only-audit', created_at: createdAt }])
        .mockResolvedValueOnce([{ total: 1n }]);

      await expect(service.getSecurityAuditLogs(100)).resolves.toEqual({
        data: [{ id: 'only-audit', created_at: createdAt }],
        meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
      });
    });
  });

  describe('getScheduledJobs', () => {
    it('returns rows when the raw query succeeds', async () => {
      prisma.$queryRaw.mockResolvedValue([{ name: 'nightly' }]);
      await expect(service.getScheduledJobs()).resolves.toEqual([
        { name: 'nightly' },
      ]);
    });

    it('propagates a scheduled-jobs database failure instead of returning []', async () => {
      const databaseFailure = new Error('no such table');
      prisma.$queryRaw.mockRejectedValue(databaseFailure);

      await expect(service.getScheduledJobs()).rejects.toBe(databaseFailure);
      expect((service as any).logger.error).toHaveBeenCalledWith(
        'getScheduledJobs failed',
        'no such table',
      );
    });

    // R113-05: the write speaks `is_active`; the table only has `status`. The
    // read must project the same boolean so both halves of the platform-admin
    // toggle agree on one contract.
    it('projects status back to the is_active boolean the DTO speaks', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      await service.getScheduledJobs();
      const sql = (prisma.$queryRaw.mock.calls[0][0] as string[]).join(' ');
      expect(sql).toContain("(status = 'active') AS is_active");
    });
  });

  describe('updateScheduledJob', () => {
    it('coerces is_active/schedule and reports success', async () => {
      prisma.$executeRaw.mockResolvedValue(1);
      const res = await service.updateScheduledJob('job-1', {
        is_active: true,
        schedule: '0 0 * * *',
      });
      expect(res).toEqual({ success: true });
      expect(prisma.$executeRaw).toHaveBeenCalled();
    });

    it('defaults a missing schedule to null and still succeeds', async () => {
      prisma.$executeRaw.mockResolvedValue(1);
      const res = await service.updateScheduledJob('job-2', {
        is_active: false,
      });
      expect(res).toEqual({ success: true });
    });

    // ---- R113-05 regression ------------------------------------------------
    // The UPDATE named `is_active`, a column scheduled_jobs has never had
    // (baseline migration.sql:5364-5378 defines `status` TEXT DEFAULT 'active';
    // no ADD COLUMN is_active exists anywhere). Every toggle AND the schedule
    // edit riding in the same statement raised 42703 and were discarded behind
    // a 200 envelope.
    it('writes the status column, never the phantom is_active', async () => {
      prisma.$executeRaw.mockResolvedValue(1);
      await service.updateScheduledJob('job-1', { is_active: true });
      const sql = (prisma.$executeRaw.mock.calls[0][0] as string[]).join(' ');
      expect(sql).toContain('status = COALESCE(');
      expect(sql).not.toContain('is_active');
    });

    it('maps is_active true→active, false→paused, absent→no status change', async () => {
      prisma.$executeRaw.mockResolvedValue(1);
      await service.updateScheduledJob('job-1', { is_active: true });
      expect(prisma.$executeRaw.mock.calls[0][1]).toBe('active');

      await service.updateScheduledJob('job-2', { is_active: false });
      expect(prisma.$executeRaw.mock.calls[1][1]).toBe('paused');

      // No is_active in the patch → null → COALESCE keeps the stored status.
      await service.updateScheduledJob('job-3', { schedule: '0 3 * * *' });
      expect(prisma.$executeRaw.mock.calls[2][1]).toBeNull();
    });

    it('soft-fails only when the relation itself is absent', async () => {
      prisma.$executeRaw.mockRejectedValue(
        new Error('db error: ERROR: relation "scheduled_jobs" does not exist'),
      );
      const res = await service.updateScheduledJob('job-3', {});
      expect(res).toEqual({
        success: false,
        message: 'Scheduled jobs table not available',
      });
    });

    // The blanket catch is what let the phantom column hide: 42703 was
    // laundered into "table not available" on every single call.
    it('rethrows a phantom-column (42703) failure instead of soft-failing', async () => {
      prisma.$executeRaw.mockRejectedValue(
        Object.assign(new Error('db error'), {
          code: 'P2010',
          meta: { code: '42703' },
        }),
      );
      await expect(
        service.updateScheduledJob('job-4', { is_active: true }),
      ).rejects.toThrow('db error');
    });
  });

  describe('getSystemHealth', () => {
    it('reports healthy across the board when every probe succeeds', async () => {
      process.env.SUPABASE_URL = 'https://example.supabase.co';
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'svc-key';
      prisma.$queryRaw
        .mockResolvedValueOnce([{ '?column?': 1 }]) // probeDatabase SELECT 1
        .mockResolvedValueOnce([{ exists: true }]); // probeFunctions pg_proc
      const result = await service.getSystemHealth();
      expect(result.database).toBe('healthy');
      expect(result.functions).toBe('healthy');
      expect(result.storage).toBe('healthy');
      expect(result.lastChecked).toBeDefined();
    });

    it('reports database "down" when the DB probe throws', async () => {
      process.env.SUPABASE_URL = 'https://example.supabase.co';
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'svc-key';
      prisma.$queryRaw
        .mockRejectedValueOnce(new Error('connection refused')) // db probe
        .mockResolvedValueOnce([{ exists: true }]); // functions probe
      const result = await service.getSystemHealth();
      expect(result.database).toBe('down');
    });

    it('reports functions "down" when the RPC does not exist (rows present, exists=false)', async () => {
      process.env.SUPABASE_URL = 'https://example.supabase.co';
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'svc-key';
      prisma.$queryRaw
        .mockResolvedValueOnce([{ '?column?': 1 }]) // db ok
        .mockResolvedValueOnce([{ exists: false }]); // function missing
      const result = await service.getSystemHealth();
      expect(result.functions).toBe('down');
    });

    it('reports functions "down" when the pg_proc result set is empty (rows?.[0] undefined)', async () => {
      process.env.SUPABASE_URL = 'https://example.supabase.co';
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'svc-key';
      prisma.$queryRaw
        .mockResolvedValueOnce([{ '?column?': 1 }]) // db ok
        .mockResolvedValueOnce([]); // empty -> rows?.[0]?.exists is undefined
      const result = await service.getSystemHealth();
      expect(result.functions).toBe('down');
    });

    it('reports functions "down" when the functions probe THROWS (covers the probe catch block)', async () => {
      process.env.SUPABASE_URL = 'https://example.supabase.co';
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'svc-key';
      prisma.$queryRaw
        .mockResolvedValueOnce([{ '?column?': 1 }]) // db ok
        .mockRejectedValueOnce(new Error('pg_proc unavailable')); // functions throws
      const result = await service.getSystemHealth();
      expect(result.functions).toBe('down');
      expect((service as any).logger.error).toHaveBeenCalledWith(
        'system-health functions probe failed',
        'pg_proc unavailable',
      );
    });

    it('reports functions "down" with the non-Error fallback message when probe rejects a string', async () => {
      process.env.SUPABASE_URL = 'https://example.supabase.co';
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'svc-key';
      prisma.$queryRaw
        .mockResolvedValueOnce([{ '?column?': 1 }]) // db ok
        .mockRejectedValueOnce('plain-string-error'); // non-Error -> falls back to `error`
      const result = await service.getSystemHealth();
      expect(result.functions).toBe('down');
    });

    it('reports storage "unconfigured" when the Supabase env is absent', async () => {
      delete process.env.SUPABASE_URL;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      delete process.env.SUPABASE_ANON_KEY;
      prisma.$queryRaw
        .mockResolvedValueOnce([{ '?column?': 1 }])
        .mockResolvedValueOnce([{ exists: true }]);
      const result = await service.getSystemHealth();
      expect(result.storage).toBe('unconfigured');
    });

    it('reports storage "healthy" when only the anon key is set (key OR fallback)', async () => {
      process.env.SUPABASE_URL = 'https://example.supabase.co';
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      process.env.SUPABASE_ANON_KEY = 'anon-key';
      prisma.$queryRaw
        .mockResolvedValueOnce([{ '?column?': 1 }])
        .mockResolvedValueOnce([{ exists: true }]);
      const result = await service.getSystemHealth();
      expect(result.storage).toBe('healthy');
    });
  });

  describe('getLiveActivityFeed', () => {
    it('returns the raw activity rows on success', async () => {
      prisma.$queryRaw.mockResolvedValue([{ id: 'feed-1' }]);
      await expect(service.getLiveActivityFeed(25)).resolves.toEqual([
        { id: 'feed-1' },
      ]);
    });

    it('propagates a live-feed database failure instead of returning []', async () => {
      const databaseFailure = new Error('relation missing');
      prisma.$queryRaw.mockRejectedValue(databaseFailure);

      await expect(service.getLiveActivityFeed()).rejects.toBe(databaseFailure);
      expect((service as any).logger.error).toHaveBeenCalledWith(
        'getLiveActivityFeed failed',
        'relation missing',
      );
    });
  });
});
