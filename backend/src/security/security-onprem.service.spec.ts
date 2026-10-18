import { Test, TestingModule } from '@nestjs/testing';
import { SecurityOnpremService } from './security-onprem.service';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';

jest.mock('../common/tenant-timezone.util', () => {
  const actual = jest.requireActual('../common/tenant-timezone.util');
  return { ...actual, resolveTenantTimezone: jest.fn() };
});

const mockResolveTz = resolveTenantTimezone as jest.Mock;

describe('SecurityOnpremService', () => {
  let service: SecurityOnpremService;
  let prisma: any;
  const SCOPE = { tenantWide: true, organizationIds: [] };

  const visitorRow = {
    id: 'v-1',
    tenant_id: 't-1',
    visitor_name: 'Jane',
    visitor_phone: '0700',
    purpose: 'meeting',
    visiting: 'Principal',
    badge_number: 'B1',
    check_in_time: new Date('2026-01-01T08:00:00Z'),
    check_out_time: null,
    vehicle_registration: 'KAA1',
    visitor_id_type: 'national_id',
    visitor_id_number: '123',
    status: 'checked_in',
    notes: 'n',
    created_at: new Date('2026-01-01T08:00:00Z'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecurityOnpremService,
        {
          provide: PrismaService,
          useValue: {
            $queryRaw: jest.fn(),
            profiles: { findUnique: jest.fn() },
            visitor_logs: { count: jest.fn(), findMany: jest.fn() },
            gate_passes: { count: jest.fn(), findMany: jest.fn() },
            security_incidents: { count: jest.fn(), findMany: jest.fn() },
          },
        },
      ],
    }).compile();

    service = module.get(SecurityOnpremService);
    prisma = module.get(PrismaService);
    mockResolveTz.mockResolvedValue('UTC');
  });

  afterEach(() => jest.clearAllMocks());

  const withTenant = () =>
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
  const noTenant = () => prisma.profiles.findUnique.mockResolvedValue(null);

  describe('getStats', () => {
    it('returns zeros when caller has no tenant', async () => {
      noTenant();
      expect(await service.getStats('u-1', SCOPE)).toEqual({
        todayCheckIns: 0,
        onSite: 0,
        pendingPasses: 0,
        incidents: 0,
      });
    });

    it('returns zeros when userId is empty (no profile lookup)', async () => {
      const result = await service.getStats('', SCOPE);
      expect(result.onSite).toBe(0);
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('aggregates counts for the tenant', async () => {
      withTenant();
      prisma.visitor_logs.count
        .mockResolvedValueOnce(3) // todayCheckIns
        .mockResolvedValueOnce(2); // onSite
      prisma.gate_passes.count.mockResolvedValue(1);
      prisma.$queryRaw.mockResolvedValue([{ total: 4n }]);
      expect(await service.getStats('u-1', SCOPE)).toEqual({
        todayCheckIns: 3,
        onSite: 2,
        pendingPasses: 1,
        incidents: 4,
      });
    });

    // The incident writer creates rows with status 'open'; the KPI must count
    // active incidents by excluding terminal states, not by whitelisting
    // statuses the writer never produces (which read 0).
    it('counts active incidents by excluding terminal states', async () => {
      withTenant();
      prisma.visitor_logs.count.mockResolvedValue(0);
      prisma.gate_passes.count.mockResolvedValue(0);
      prisma.$queryRaw.mockResolvedValue([{ total: 2n }]);
      await service.getStats('u-1', SCOPE);
      const query = prisma.$queryRaw.mock.calls[0][0];
      expect(query.strings.join('?')).toContain(
        "incident.status NOT IN ('resolved', 'closed')",
      );
    });

    // R75: today's check-in boundary must be the tenant-LOCAL midnight as a UTC
    // instant. For an EAT (UTC+3) tenant just after local midnight, that is
    // 21:00 UTC the previous day, NOT server-UTC midnight.
    it('counts today check-ins from the tenant-local day start', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-06-15T01:00:00Z'));
      withTenant();
      mockResolveTz.mockResolvedValue('Africa/Nairobi'); // UTC+3
      prisma.visitor_logs.count.mockResolvedValue(0);
      prisma.gate_passes.count.mockResolvedValue(0);
      prisma.$queryRaw.mockResolvedValue([{ total: 0n }]);
      await service.getStats('u-1', SCOPE);
      const todayCheckInsArg = prisma.visitor_logs.count.mock.calls[0][0];
      expect(todayCheckInsArg.where.check_in_time.gte.toISOString()).toBe(
        '2026-06-14T21:00:00.000Z',
      );
      expect(mockResolveTz).toHaveBeenCalledWith(prisma, 't-1');
      jest.useRealTimers();
    });
  });

  describe('listVisitors', () => {
    it('returns [] without a tenant', async () => {
      noTenant();
      expect(await service.listVisitors('u-1')).toEqual([]);
    });

    it('maps rows and applies search + default limit', async () => {
      withTenant();
      prisma.visitor_logs.findMany.mockResolvedValue([visitorRow]);
      const result = await service.listVisitors('u-1', 'Jane');
      expect(prisma.visitor_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 't-1',
            visitor_name: { contains: 'Jane', mode: 'insensitive' },
          },
          take: 50,
        }),
      );
      expect(result[0]).toMatchObject({
        id: 'v-1',
        id_type: 'national_id',
        id_number: '123',
        visiting: 'Principal',
      });
    });

    it('omits the search filter when no term and honours a custom limit', async () => {
      withTenant();
      prisma.visitor_logs.findMany.mockResolvedValue([]);
      await service.listVisitors('u-1', undefined, 10);
      expect(prisma.visitor_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 't-1' }, take: 10 }),
      );
    });
  });

  describe('listCurrentVisitors', () => {
    it('returns [] without a tenant', async () => {
      noTenant();
      expect(await service.listCurrentVisitors('u-1')).toEqual([]);
    });

    it('returns mapped checked-in visitors', async () => {
      withTenant();
      prisma.visitor_logs.findMany.mockResolvedValue([visitorRow]);
      const result = await service.listCurrentVisitors('u-1');
      expect(prisma.visitor_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 't-1', status: 'checked_in' },
        }),
      );
      expect(result).toHaveLength(1);
    });
  });

  describe('listGatePasses', () => {
    it('returns [] without a tenant', async () => {
      noTenant();
      expect(await service.listGatePasses('u-1')).toEqual([]);
    });

    it('filters by status when provided', async () => {
      withTenant();
      prisma.$queryRaw.mockResolvedValue([{ id: 'gp-1' }]);
      await service.listGatePasses('u-1', 'pending', SCOPE);
      const query = prisma.$queryRaw.mock.calls[0][0];
      expect(query.strings.join('?')).toContain('gp.status = ?');
      expect(query.values).toEqual(expect.arrayContaining(['t-1', 'pending']));
    });

    it('omits status filter when not provided', async () => {
      withTenant();
      prisma.$queryRaw.mockResolvedValue([]);
      await service.listGatePasses('u-1', undefined, SCOPE);
      const query = prisma.$queryRaw.mock.calls[0][0];
      expect(query.strings.join('?')).not.toContain('gp.status = ?');
      expect(query.values).toContain('t-1');
    });
  });

  describe('listIncidents', () => {
    it('returns [] without a tenant', async () => {
      noTenant();
      expect(await service.listIncidents('u-1', 30, SCOPE)).toEqual([]);
    });

    it('returns incidents with the default limit', async () => {
      withTenant();
      prisma.$queryRaw.mockResolvedValue([{ id: 'si-1' }]);
      const result = await service.listIncidents('u-1', 30, SCOPE);
      const query = prisma.$queryRaw.mock.calls[0][0];
      expect(query.strings.join('?')).toContain('LIMIT ?');
      expect(query.values).toContain(30);
      expect(result).toHaveLength(1);
    });
  });
});
