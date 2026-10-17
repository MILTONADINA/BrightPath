import { Test, TestingModule } from '@nestjs/testing';
import { TransportOfficerStatsService } from './transport-officer-stats.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundException } from '@nestjs/common';

describe('TransportOfficerStatsService', () => {
  let service: TransportOfficerStatsService;

  const prisma = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn() },
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    transport_vehicles: { count: jest.fn(), findMany: jest.fn() },
    transport_routes: { count: jest.fn() },
    transport_trips: { count: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TransportOfficerStatsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get<TransportOfficerStatsService>(
      TransportOfficerStatsService,
    );
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: 'org-1' },
    ]);
    prisma.transport_vehicles.findMany.mockResolvedValue([{ id: 'v1' }]);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => expect(service).toBeDefined());

  describe('officerStats', () => {
    it('fails distinctly when the user has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(service.officerStats('user-1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.transport_vehicles.count).not.toHaveBeenCalled();
      expect(prisma.transport_routes.count).not.toHaveBeenCalled();
      expect(prisma.transport_trips.count).not.toHaveBeenCalled();
    });

    it('aggregates tenant-scoped counts including todayTrips', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
      // vehicles count (total), then vehicles count (service)
      prisma.transport_vehicles.count
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(2);
      prisma.transport_routes.count.mockResolvedValue(3);
      prisma.transport_trips.count.mockResolvedValue(4);

      const result = await service.officerStats('user-1');

      expect(result).toEqual({
        totalVehicles: 5,
        activeRoutes: 3,
        todayTrips: 4,
        needsService: 2,
      });

      expect(prisma.transport_vehicles.count).toHaveBeenNthCalledWith(1, {
        where: {
          tenant_id: 'tenant-1',
          organization_id: { in: ['org-1'] },
        },
      });
      expect(prisma.transport_routes.count).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          is_active: true,
          organization_id: { in: ['org-1'] },
        },
      });
      const serviceCall = prisma.transport_vehicles.count.mock.calls[1][0];
      expect(serviceCall.where.tenant_id).toBe('tenant-1');
      expect(serviceCall.where.next_service_due.lte).toBeInstanceOf(Date);
      // todayTrips is a same-day [gte, lt) window on trip_date
      const tripsCall = prisma.transport_trips.count.mock.calls[0][0];
      expect(tripsCall.where.tenant_id).toBe('tenant-1');
      expect(tripsCall.where.trip_date.gte).toBeInstanceOf(Date);
      expect(tripsCall.where.trip_date.lt).toBeInstanceOf(Date);
    });

    it('bounds needsService at the tenant-local start-of-day, NOT a mid-day instant, so a UTC+ tenant uses the right calendar day for next_service_due (@db.Date)', async () => {
      // UTC+3 tenant late in the UTC day: local day is 2026-07-19 while UTC is
      // still 2026-07-18T23:00. next_service_due is @db.Date; a `new Date()`
      // (mid-day instant) bound is a wrong-day boundary near midnight.
      jest.useFakeTimers().setSystemTime(new Date('2026-07-18T23:00:00.000Z'));
      prisma.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
      prisma.transport_vehicles.count.mockResolvedValue(0);
      prisma.transport_routes.count.mockResolvedValue(0);
      prisma.transport_trips.count.mockResolvedValue(0);

      await service.officerStats('user-1');

      const serviceCall = prisma.transport_vehicles.count.mock.calls[1][0];
      // Bound is the tenant-local start-of-day (2026-07-19 @ UTC midnight), the
      // same @db.Date boundary the todayTrips window uses — not the 23:00Z instant.
      expect(serviceCall.where.next_service_due.lte.toISOString()).toBe(
        '2026-07-19T00:00:00.000Z',
      );
      jest.useRealTimers();
    });
  });
});
