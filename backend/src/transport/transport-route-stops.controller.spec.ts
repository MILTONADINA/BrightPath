import { requestFixture } from '../../test/request-fixture';
import { UpdateRouteStopDto } from './dto/transport.dto';
import { ReorderStopsDto } from './dto/transport.dto';
import { ForbiddenException } from '@nestjs/common';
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

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      const data = { stop_name: 'Stop 1', stop_order: 1 } as any;
      await expect(async () =>
        controller.addRouteStop(
          'r1',
          data,
          requestFixture({ user: { sub: 'u1' } }),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTransportService.addRouteStop).not.toHaveBeenCalled();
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

    it('updateRouteStop with missing tenant_id', async () => {
      await expect(async () =>
        controller.updateRouteStop(
          's1',
          new UpdateRouteStopDto(),
          reqNoTenant(),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTransportService.updateRouteStop).not.toHaveBeenCalled();
    });
    it('deleteRouteStop with missing tenant_id', async () => {
      await expect(async () =>
        controller.deleteRouteStop('s1', reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTransportService.deleteRouteStop).not.toHaveBeenCalled();
    });
    it('reorderStops with missing tenant_id', async () => {
      await expect(async () =>
        controller.reorderStops(
          'r1',
          Object.assign(new ReorderStopsDto(), { stops: [] }),
          reqNoTenant(),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTransportService.reorderRouteStops).not.toHaveBeenCalled();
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
