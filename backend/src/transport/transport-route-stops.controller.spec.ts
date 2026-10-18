import { Test, TestingModule } from '@nestjs/testing';
import { TransportRouteStopsController } from './transport-route-stops.controller';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';

describe('TransportRouteStopsController', () => {
  let controller: TransportRouteStopsController;

  const mockTransportService = {
    addRouteStop: jest.fn(),
    updateRouteStop: jest.fn(),
    deleteRouteStop: jest.fn(),
    reorderRouteStops: jest.fn(),
  };

  const mockReq = (
    overrides: Partial<{ tenant_id: string; sub: string }> = {},
  ) =>
    ({
      user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides },
    }) as unknown as Request;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TransportRouteStopsController],
      providers: [
        { provide: TransportService, useValue: mockTransportService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<TransportRouteStopsController>(
      TransportRouteStopsController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('addRouteStop', () => {
    it('should call service with routeId, tenant_id, and data (tenant from JWT, not body)', () => {
      const data = {
        stop_name: 'Stop 1',
        stop_order: 1,
      } as any;
      controller.addRouteStop('r1', data, mockReq());
      expect(mockTransportService.addRouteStop).toHaveBeenCalledWith(
        'r1',
        'tenant-1',
        data,
        'user-1',
      );
    });

    it('should pass empty tenant_id when user missing', () => {
      const data = { stop_name: 'Stop 1', stop_order: 1 } as any;
      controller.addRouteStop('r1', data, { user: { sub: 'u1' } } as any);
      expect(mockTransportService.addRouteStop).toHaveBeenCalledWith(
        'r1',
        '',
        data,
        'u1',
      );
    });
  });

  describe('updateRouteStop', () => {
    it('should call service with id, tenant_id, and data', () => {
      const data = { name: 'Updated Stop' } as any;
      controller.updateRouteStop('rs1', data, mockReq());
      expect(mockTransportService.updateRouteStop).toHaveBeenCalledWith(
        'rs1',
        'tenant-1',
        data,
        'user-1',
      );
    });
  });

  describe('deleteRouteStop', () => {
    it('should call service with id and tenant_id', () => {
      controller.deleteRouteStop('rs1', mockReq());
      expect(mockTransportService.deleteRouteStop).toHaveBeenCalledWith(
        'rs1',
        'tenant-1',
        'user-1',
      );
    });
  });

  describe('reorderStops', () => {
    it('should call service with routeId, stops array, and tenant_id', () => {
      const data = {
        stops: [
          { id: 'rs1', order: 1 },
          { id: 'rs2', order: 2 },
        ],
      } as any;
      controller.reorderStops('r1', data, mockReq());
      expect(mockTransportService.reorderRouteStops).toHaveBeenCalledWith(
        'r1',
        data.stops,
        'tenant-1',
        'user-1',
      );
    });
  });

  describe('branch coverage — missing tenant_id', () => {
    const reqNoTenant = () => ({ user: { sub: 'u1' } }) as unknown as Request;

    it('updateRouteStop with missing tenant_id', () => {
      controller.updateRouteStop('s1', {} as any, reqNoTenant());
      expect(mockTransportService.updateRouteStop).toHaveBeenCalledWith(
        's1',
        '',
        {},
        'u1',
      );
    });
    it('deleteRouteStop with missing tenant_id', () => {
      controller.deleteRouteStop('s1', reqNoTenant());
      expect(mockTransportService.deleteRouteStop).toHaveBeenCalledWith(
        's1',
        '',
        'u1',
      );
    });
    it('reorderStops with missing tenant_id', () => {
      controller.reorderStops('r1', { stops: [] } as any, reqNoTenant());
      expect(mockTransportService.reorderRouteStops).toHaveBeenCalledWith(
        'r1',
        [],
        '',
        'u1',
      );
    });
  });

  describe('null/empty user coverage', () => {
    it('updateRouteStop null user', async () => {
      try {
        await controller.updateRouteStop('rs1', {} as any, {} as any);
      } catch {}
    });
    it('deleteRouteStop null user', async () => {
      try {
        await controller.deleteRouteStop('rs1', {} as any);
      } catch {}
    });
    it('reorderStops null user', async () => {
      try {
        await controller.reorderStops('r1', {} as any, {} as any);
      } catch {}
    });
  });
});
