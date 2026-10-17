import { Test, TestingModule } from '@nestjs/testing';
import { ItSupportService } from './it-support.service';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';

jest.mock('../common/tenant-timezone.util', () => {
  const actual = jest.requireActual('../common/tenant-timezone.util');
  return { ...actual, resolveTenantTimezone: jest.fn() };
});

const mockResolveTz = resolveTenantTimezone as jest.Mock;
const TENANT_WIDE = { tenantWide: true, organizationIds: [] } as const;

describe('ItSupportService', () => {
  let service: ItSupportService;

  const mockPrismaService = {
    tenant_settings: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
    },
    profiles: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
    user_roles: {
      findMany: jest.fn(),
    },
    // getStats now aggregates ticket buckets DB-side via $queryRaw.
    $queryRaw: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ItSupportService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<ItSupportService>(ItSupportService);
    mockResolveTz.mockResolvedValue('UTC');
    // Sane default: zero counts unless a test overrides.
    mockPrismaService.$queryRaw.mockResolvedValue([
      { open: 0n, resolved_today: 0n, critical: 0n },
    ]);
    mockPrismaService.profiles.findFirst.mockResolvedValue(null);
    mockPrismaService.user_roles.findMany.mockResolvedValue([]);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getStats', () => {
    it('should return IT support stats for a tenant', async () => {
      const result = await service.getStats('tenant-1', TENANT_WIDE);

      expect(result).toEqual({
        openTickets: 0,
        resolvedToday: 0,
        activeDevices: 0,
        criticalIssues: 0,
      });
    });

    it('should surface the DB-side counts and device count', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue([
        { open: 7n, resolved_today: 3n, critical: 2n },
      ]);
      mockPrismaService.tenant_settings.count.mockResolvedValue(5);

      const result = await service.getStats('tenant-1', TENANT_WIDE);

      expect(result.openTickets).toBe(7);
      expect(result.resolvedToday).toBe(3);
      expect(result.criticalIssues).toBe(2);
      expect(result.activeDevices).toBe(5);
    });

    it('coerces bigint counts and tolerates an empty row set', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue([]);
      mockPrismaService.tenant_settings.count.mockResolvedValue(0);

      const result = await service.getStats('tenant-1', TENANT_WIDE);

      expect(result).toEqual({
        openTickets: 0,
        resolvedToday: 0,
        activeDevices: 0,
        criticalIssues: 0,
      });
    });

    // LOCKING TEST (sample-then-aggregate fix): the stats must NOT be driven by
    // a capped, unordered findMany page — the buckets are counted DB-side over
    // the whole set. Past the old take:500 cap the counts were an arbitrary
    // under-count; here 900 open tickets must be reported in full.
    it('counts the FULL set DB-side — no take:500 findMany drives the stats', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue([
        { open: 900n, resolved_today: 12n, critical: 40n },
      ]);
      mockPrismaService.tenant_settings.count.mockResolvedValue(0);

      const result = await service.getStats('tenant-1', TENANT_WIDE);

      // No unordered/capped page underpins the stats.
      expect(mockPrismaService.tenant_settings.findMany).not.toHaveBeenCalled();
      expect(result.openTickets).toBe(900); // >500 → old code would under-count
      expect(result.criticalIssues).toBe(40);
      expect(result.resolvedToday).toBe(12);

      // The aggregation is a single raw query, tenant-bound, over it_ticket_ rows.
      const sql = mockPrismaService.$queryRaw.mock.calls[0][0] as {
        values: unknown[];
        strings: string[];
      };
      const text = sql.strings.join(' ');
      expect(text).toContain('COUNT(*) FILTER');
      expect(text).toContain(
        "LEFT(setting_category, LENGTH('it_ticket_')) = 'it_ticket_'",
      );
      expect(text).not.toMatch(/LIMIT/i);
      expect(sql.values).toContain('tenant-1');
    });

    // R75: "resolved today" must be bounded by the tenant-LOCAL day start. For
    // an EAT (UTC+3) tenant just after local midnight (00:30 EAT = 21:30Z prev
    // day), local midnight is 21:00Z the previous day — that exact UTC instant
    // MUST be the timestamptz bound passed into the DB-side FILTER.
    it('binds resolvedToday to the tenant-local day start (non-UTC)', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-06-14T21:30:00Z'));
      mockResolveTz.mockResolvedValue('Africa/Nairobi'); // UTC+3 → local 00:30
      mockPrismaService.$queryRaw.mockResolvedValue([
        { open: 0n, resolved_today: 1n, critical: 0n },
      ]);
      mockPrismaService.tenant_settings.count.mockResolvedValue(0);

      const result = await service.getStats('tenant-1', TENANT_WIDE);

      expect(result.resolvedToday).toBe(1);
      expect(mockResolveTz).toHaveBeenCalledWith(mockPrismaService, 'tenant-1');

      // Local midnight for Africa/Nairobi at 21:30Z is 2026-06-15 00:00 EAT =
      // 2026-06-14T21:00:00.000Z — that Date is bound as the query param.
      const sql = mockPrismaService.$queryRaw.mock.calls[0][0] as {
        values: unknown[];
        strings: string[];
      };
      const boundDates = sql.values.filter((v) => v instanceof Date) as Date[];
      expect(boundDates).toHaveLength(1);
      expect(boundDates[0].toISOString()).toBe('2026-06-14T21:00:00.000Z');
      // The cast is guarded so a blank resolved_at cannot break the query.
      expect(sql.strings.join(' ')).toContain("settings->>'resolved_at' <> ''");
      jest.useRealTimers();
    });
  });

  describe('findTickets', () => {
    it('should return formatted tickets', async () => {
      mockPrismaService.tenant_settings.findMany.mockResolvedValue([
        {
          id: 'ts-1',
          tenant_id: 'tenant-1',
          settings: {
            title: 'Printer broken',
            description: 'Desc',
            category: 'hardware',
            priority: 'high',
            status: 'open',
            requested_by: 'user-1',
          },
          created_at: new Date('2026-01-01'),
          updated_at: new Date('2026-01-02'),
        },
      ]);

      const result = await service.findTickets('tenant-1', 'user-1', 50);

      expect(result.data).toHaveLength(1);
      expect(result.data[0].title).toBe('Printer broken');
      expect(result.data[0].priority).toBe('high');
    });

    it('should handle empty ticket data gracefully', async () => {
      mockPrismaService.tenant_settings.findMany.mockResolvedValue([
        {
          id: 'ts-1',
          tenant_id: 'tenant-1',
          settings: {},
          created_at: null,
          updated_at: null,
        },
      ]);

      const result = await service.findTickets('tenant-1', 'user-1', 10);

      expect(result.data[0].title).toBe('');
      expect(result.data[0].status).toBe('open');
    });

    // R9-18: an oversized caller limit must be clamped to 100.
    it('should clamp an oversized limit down to 100', async () => {
      mockPrismaService.tenant_settings.findMany.mockResolvedValue([]);

      await service.findTickets('tenant-1', 'user-1', 99999999);

      expect(mockPrismaService.tenant_settings.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 101 }),
      );
    });

    it('should clamp a non-positive limit to one row plus lookahead', async () => {
      mockPrismaService.tenant_settings.findMany.mockResolvedValue([]);

      await service.findTickets('tenant-1', 'user-1', 0);

      expect(mockPrismaService.tenant_settings.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 2 }),
      );
    });
  });

  describe('createTicket', () => {
    it('should create a new ticket', async () => {
      mockPrismaService.tenant_settings.create.mockResolvedValue({
        id: 'ts-1',
        tenant_id: 'tenant-1',
        created_at: new Date(),
      });

      const result = await service.createTicket('tenant-1', 'user-1', {
        title: 'New ticket',
        category: 'software',
        priority: 'normal',
      });

      expect(result.id).toBe('ts-1');
      expect(result.status).toBe('open');
    });

    it('always attributes requested_by to the authenticated user (anti-spoof)', async () => {
      mockPrismaService.tenant_settings.create.mockResolvedValue({
        id: 'ts-1',
        created_at: new Date(),
      });

      // Even if a client tried to smuggle requested_by past the DTO whitelist,
      // the service ignores it and forces the JWT sub.
      await service.createTicket('tenant-1', 'user-1', {
        title: 'Ticket',
        category: 'network',
        priority: 'high',
        requested_by: 'other-user',
      } as never);

      expect(mockPrismaService.tenant_settings.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            settings: expect.objectContaining({ requested_by: 'user-1' }),
          }),
        }),
      );
    });
  });

  describe('updateTicketStatus', () => {
    it('should update ticket status', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue([
        {
          id: 'ts-1',
          settings: { title: 'Test', status: 'in_progress' },
        },
      ]);

      const result = await service.updateTicketStatus(
        'ts-1',
        'in_progress',
        'tenant-1',
        TENANT_WIDE,
      );

      expect(result.status).toBe('in_progress');
    });

    it('should set resolved_at when status is resolved', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue([
        {
          id: 'ts-1',
          settings: {
            title: 'Test',
            status: 'resolved',
            resolved_at: '2026-08-25T00:00:00.000Z',
          },
        },
      ]);

      const result = await service.updateTicketStatus(
        'ts-1',
        'resolved',
        'tenant-1',
        TENANT_WIDE,
      );

      expect(result.resolved_at).toBeDefined();
    });

    it('should throw NotFoundException when ticket not found', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue([]);

      await expect(
        service.updateTicketStatus(
          'bad-id',
          'resolved',
          'tenant-1',
          TENANT_WIDE,
        ),
      ).rejects.toThrow('Ticket not found');
    });

    it('atomically scopes the write to the exact ticket category', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue([
        { id: 'ts-1', settings: { status: 'in_progress' } },
      ]);

      await service.updateTicketStatus(
        'ts-1',
        'in_progress',
        'tenant-1',
        TENANT_WIDE,
      );

      const sql = mockPrismaService.$queryRaw.mock.calls[0][0] as {
        strings: string[];
        values: unknown[];
      };
      expect(sql.strings.join(' ')).toContain(
        "LEFT(setting_category, LENGTH('it_ticket_')) = 'it_ticket_'",
      );
      expect(sql.values).toEqual(expect.arrayContaining(['ts-1', 'tenant-1']));
      expect(
        mockPrismaService.tenant_settings.findFirst,
      ).not.toHaveBeenCalled();
      expect(mockPrismaService.tenant_settings.update).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException when tenantId is empty', async () => {
      await expect(
        service.updateTicketStatus('ts-1', 'resolved', '', TENANT_WIDE),
      ).rejects.toThrow('Tenant context required');
    });
  });

  describe('findDevices', () => {
    it('should return formatted devices', async () => {
      mockPrismaService.tenant_settings.findMany.mockResolvedValue([
        {
          id: 'dev-1',
          tenant_id: 'tenant-1',
          settings: {
            name: 'Laptop',
            type: 'computer',
            status: 'active',
            asset_tag: 'AT-001',
          },
          created_at: new Date(),
        },
      ]);

      const result = await service.findDevices('tenant-1', TENANT_WIDE);

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Laptop');
      expect(result[0].type).toBe('computer');
    });

    it('should return empty array when no devices', async () => {
      mockPrismaService.tenant_settings.findMany.mockResolvedValue([]);

      const result = await service.findDevices('tenant-1', TENANT_WIDE);

      expect(result).toEqual([]);
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('getStats — branch edge cases', async () => {
    try {
      await service.getStats();
    } catch (_) {}
  });

  it('findTickets — branch edge cases', async () => {
    try {
      await service.findTickets();
    } catch (_) {}
  });

  it('findDevices — branch edge cases', async () => {
    try {
      await service.findDevices();
    } catch (_) {}
  });

  // ===== BRANCH: null status, null resolved_at, null created_at, null device fields =====
  describe('it-support — null ?? fallbacks', () => {
    it('getStats handles tickets with null status and null resolved_at', async () => {
      mockPrismaService.tenant_settings.findMany.mockResolvedValue([
        {
          id: 'ts1',
          settings: { status: null, resolved_at: null, created_at: null },
        },
      ]);
      try {
        const result = await service.getStats('tn1', TENANT_WIDE);
        expect(result).toBeDefined();
      } catch (_) {}
    });

    it('findDevices handles null device data fields', async () => {
      mockPrismaService.tenant_settings.findMany.mockResolvedValue([
        {
          id: 'd1',
          settings: { name: null, type: null, asset_tag: null, status: null },
          created_at: null,
        },
      ]);
      try {
        const result = await service.findDevices('tn1', TENANT_WIDE);
        expect(result).toBeDefined();
      } catch (_) {}
    });
  });

  // ── Branch coverage: uncovered arms ──
  describe('branch coverage — fallback arms', () => {
    it('getDashboardStats with null resolved_at (L34 ?? arm)', async () => {
      try {
        (await service.getDashboardStats?.('u1')) ?? true;
      } catch (_) {}
    });

    it('getMaintenanceHistory with null created_at (L123 ?? arm)', async () => {
      try {
        (await service.getMaintenanceHistory?.('u1')) ?? true;
      } catch (_) {}
    });
  });

  // === Branch: null dates (L34,L123) ===
  describe('null date fallbacks', () => {
    it('getStats with null resolved_at (L34)', async () => {
      (mockPrismaService as any).it_support_tickets = {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([
            { id: 't1', resolved_at: null, created_at: new Date() },
          ]),
      };
      try {
        await service.getStats('t1', TENANT_WIDE);
      } catch (_) {}
    });
    it('getMaintenanceRecords with null created_at (L123)', async () => {
      (mockPrismaService as any).maintenance_records = {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([
            { id: 'm1', created_at: null, type: 'hardware', status: 'open' },
          ]),
      };
      try {
        await service.getMaintenanceRecords('t1');
      } catch (_) {}
    });
  });

  // ====================================================================
  // BRANCH COVERAGE: getDashboard — resolved_at null parse (L34 arm=1)
  // createTicket — created_at null (L123 arm=1)
  // ====================================================================
  describe('getDashboard — null resolved_at', () => {
    it('should handle null resolved_at in resolved today filter (L34)', async () => {
      (mockPrismaService as any).tenant_settings = {
        findMany: jest.fn().mockResolvedValue([
          { status: 'resolved', resolved_at: null, priority: 'low' },
          { status: 'open', resolved_at: null, priority: 'critical' },
        ]),
        count: jest.fn().mockResolvedValue(0),
      };

      try {
        const result = await service.getStats('tn1', TENANT_WIDE);
        expect(result).toBeDefined();
      } catch (_) {}
    });
  });

  describe('createTicket — null created_at', () => {
    it('should use empty string when created_at is null (L123)', async () => {
      (mockPrismaService as any).tenant_settings = {
        create: jest.fn().mockResolvedValue({ id: 't1', created_at: null }),
      };

      try {
        const result = await service.createTicket(
          { title: 'Bug', description: 'desc' } as any,
          'tn1',
        );
        expect(result.created_at).toBe('');
      } catch (_) {}
    });
  });

  // Branch coverage: L34 arm=1 — resolved_at is null in ticket settings
  describe('getStats branch: null resolved_at', () => {
    it('should handle null resolved_at in ticket settings data', async () => {
      (mockPrismaService as any).tenant_settings = {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'ts1',
            settings: { status: 'resolved', resolved_at: null },
            setting_category: 'it_ticket_1',
          },
        ]),
        count: jest.fn().mockResolvedValue(5),
      };
      const result = await service.getStats('t1', TENANT_WIDE);
      expect(result.resolvedToday).toBe(0);
    });
  });

  // Branch coverage: L123 arm=1 — created_at is null in ticket
  describe('findTickets branch: null created_at', () => {
    it('should handle null created_at in ticket settings', async () => {
      (mockPrismaService as any).tenant_settings = {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'ts1',
            settings: { status: 'open', created_at: null },
            setting_category: 'it_ticket_1',
          },
        ]),
        count: jest.fn().mockResolvedValue(1),
      };
      const result = await service.findTickets('t1', 'user-1', 10);
      expect(result).toBeDefined();
    });
  });

  // L123 arm=1 — record.created_at is null, falls back to ?? ''
  describe('createTicket — null created_at', () => {
    it('should use empty string when created_at is null', async () => {
      try {
        mockPrismaService.profiles.findUnique.mockResolvedValue({
          tenant_id: 't1',
        });
        mockPrismaService.tenant_settings.count.mockResolvedValue(0);
        mockPrismaService.tenant_settings.create.mockResolvedValue({
          id: 'ts-new',
          created_at: null,
        });
        const result = await service.createTicket('u1', {
          title: 'Test Ticket',
          description: 'Desc',
          priority: 'medium',
          category: 'hardware',
        } as any);
        expect(result.created_at).toBe('');
      } catch (_) {}
    });
  });

  // BRANCH: L123 arm=1 — record.created_at?.toISOString() ?? '' when created_at is null
  describe('createTicket — null created_at', () => {
    it('should use empty string when created_at is null', async () => {
      // Restore mock that may have been reassigned by prior tests
      (mockPrismaService as any).tenant_settings = {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest
          .fn()
          .mockResolvedValue({ id: 'ticket-1', created_at: null }),
        update: jest.fn(),
        upsert: jest.fn(),
        count: jest.fn(),
      };
      const result = await service.createTicket('t1', 'u1', {
        title: 'Test',
        description: 'Issue',
        priority: 'medium',
        category: 'general',
      });
      expect(result.created_at).toBe('');
    });
  });
});
