import { Test, TestingModule } from '@nestjs/testing';
import { TransportOfficerStatsController } from './transport-officer-stats.controller';
import { TransportOfficerStatsService } from './transport-officer-stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('TransportOfficerStatsController', () => {
  let controller: TransportOfficerStatsController;

  const mockService = { officerStats: jest.fn() };

  const mockReq = (sub = 'user-1') =>
    ({
      user: { sub, tenant_id: 'tenant-1' },
    }) as unknown as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TransportOfficerStatsController],
      providers: [
        { provide: TransportOfficerStatsService, useValue: mockService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get<TransportOfficerStatsController>(
      TransportOfficerStatsController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => expect(controller).toBeDefined());

  describe('officerStats', () => {
    it('delegates to the service with req.user.sub', () => {
      const result = {
        totalVehicles: 3,
        activeRoutes: 2,
        todayTrips: 0,
        needsService: 1,
      };
      mockService.officerStats.mockReturnValue(result);
      expect(controller.officerStats(mockReq('officer-9'))).toBe(result);
      expect(mockService.officerStats).toHaveBeenCalledWith({
        tenantId: 'tenant-1',
        userId: 'officer-9',
      });
    });
  });
});
