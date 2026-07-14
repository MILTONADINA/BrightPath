import { Test, TestingModule } from '@nestjs/testing';
import { TransportOfficerStatsService } from './transport-officer-stats.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TransportOfficerStatsService', () => {
  let service: TransportOfficerStatsService;

  const prisma = {
    profiles: { findUnique: jest.fn() },
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    transport_vehicles: { count: jest.fn() },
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
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => expect(service).toBeDefined());

  describe('officerStats', () => {
    it('returns all-zero stats when the user has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      const result = await service.officerStats('user-1');
      expect(result).toEqual({
        totalVehicles: 0,
        activeRoutes: 0,
        todayTrips: 0,
        needsService: 0,
      });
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
        where: { tenant_id: 'tenant-1' },
      });
      expect(prisma.transport_routes.count).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1', is_active: true },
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
  });
});
