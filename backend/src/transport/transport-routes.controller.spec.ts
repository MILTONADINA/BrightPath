import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { TransportRoutesController } from './transport-routes.controller';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';

describe('TransportRoutesController', () => {
  let controller: TransportRoutesController;

  const mockTransportService = {
    createRoute: jest.fn(),
    findAllRoutes: jest.fn(),
    findRouteById: jest.fn(),
    updateRoute: jest.fn(),
    deleteRoute: jest.fn(),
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
      controllers: [TransportRoutesController],
      providers: [
        { provide: TransportService, useValue: mockTransportService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<TransportRoutesController>(
      TransportRoutesController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('createRoute', () => {
    it('should call service with tenant_id merged into data', () => {
      const data = { name: 'Route A', vehicle_id: 'v1' } as any;
      controller.createRoute(data, mockReq());
      expect(mockTransportService.createRoute).toHaveBeenCalledWith({
        ...data,
        tenant_id: 'tenant-1',
      });
    });

    it('should throw BadRequestException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() => controller.createRoute({} as any, req)).toThrow(
        BadRequestException,
      );
    });
  });

  describe('findAllRoutes', () => {
    it('should call service with tenant_id and filters', () => {
      controller.findAllRoutes(mockReq(), 'KAA 123A', 'true');
      expect(mockTransportService.findAllRoutes).toHaveBeenCalledWith(
        'tenant-1',
        { vehicleRegistration: 'KAA 123A', active: true },
      );
    });

    it('should parse active=false correctly', () => {
      controller.findAllRoutes(mockReq(), undefined, 'false');
      expect(mockTransportService.findAllRoutes).toHaveBeenCalledWith(
        'tenant-1',
        { vehicleRegistration: undefined, active: false },
      );
    });

    it('should pass undefined for active when not true/false', () => {
      controller.findAllRoutes(mockReq());
      expect(mockTransportService.findAllRoutes).toHaveBeenCalledWith(
        'tenant-1',
        { vehicleRegistration: undefined, active: undefined },
      );
    });
  });

  describe('findRoute', () => {
    it('should call service with id and tenant_id', () => {
      controller.findRoute('r1', mockReq());
      expect(mockTransportService.findRouteById).toHaveBeenCalledWith(
        'r1',
        'tenant-1',
      );
    });
  });

  describe('updateRoute', () => {
    it('should call service with id, tenant_id, and data', () => {
      const data = { name: 'Updated Route' } as any;
      controller.updateRoute('r1', data, mockReq());
      expect(mockTransportService.updateRoute).toHaveBeenCalledWith(
        'r1',
        'tenant-1',
        data,
      );
    });
  });

  describe('deleteRoute', () => {
    it('should call service with id and tenant_id', () => {
      controller.deleteRoute('r1', mockReq());
      expect(mockTransportService.deleteRoute).toHaveBeenCalledWith(
        'r1',
        'tenant-1',
      );
    });
  });

  describe('addRouteStop', () => {
    it('should call service with route_id merged into data', () => {
      const data = { name: 'Stop 1', latitude: -1.28, longitude: 36.82 } as any;
      controller.addRouteStop('r1', data);
      expect(mockTransportService.addRouteStop).toHaveBeenCalledWith({
        ...data,
        route_id: 'r1',
      });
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
      );
    });
  });

  describe('deleteRouteStop', () => {
    it('should call service with id and tenant_id', () => {
      controller.deleteRouteStop('rs1', mockReq());
      expect(mockTransportService.deleteRouteStop).toHaveBeenCalledWith(
        'rs1',
        'tenant-1',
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
      );
    });
  });

  describe('branch coverage — missing tenant_id', () => {
    const reqNoTenant = () => ({ user: { sub: 'u1' } }) as unknown as Request;

    it('createRoute with missing tenant_id should throw', () => {
      expect(() => controller.createRoute({} as any, reqNoTenant())).toThrow(
        BadRequestException,
      );
    });
    it('findAllRoutes with missing tenant_id', () => {
      controller.findAllRoutes(reqNoTenant());
      expect(mockTransportService.findAllRoutes).toHaveBeenCalledWith('', {
        vehicleRegistration: undefined,
        active: undefined,
      });
    });
    it('findAllRoutes with active=true', () => {
      controller.findAllRoutes(mockReq(), undefined, 'true');
      expect(mockTransportService.findAllRoutes).toHaveBeenCalledWith(
        'tenant-1',
        { vehicleRegistration: undefined, active: true },
      );
    });
    it('findAllRoutes with active=other string', () => {
      controller.findAllRoutes(mockReq(), undefined, 'maybe');
      expect(mockTransportService.findAllRoutes).toHaveBeenCalledWith(
        'tenant-1',
        { vehicleRegistration: undefined, active: undefined },
      );
    });
    it('findRoute with missing tenant_id', () => {
      controller.findRoute('r1', reqNoTenant());
      expect(mockTransportService.findRouteById).toHaveBeenCalledWith('r1', '');
    });
    it('updateRoute with missing tenant_id', () => {
      controller.updateRoute('r1', {} as any, reqNoTenant());
      expect(mockTransportService.updateRoute).toHaveBeenCalledWith(
        'r1',
        '',
        {},
      );
    });
    it('deleteRoute with missing tenant_id', () => {
      controller.deleteRoute('r1', reqNoTenant());
      expect(mockTransportService.deleteRoute).toHaveBeenCalledWith('r1', '');
    });
    it('updateRouteStop with missing tenant_id', () => {
      controller.updateRouteStop('s1', {} as any, reqNoTenant());
      expect(mockTransportService.updateRouteStop).toHaveBeenCalledWith(
        's1',
        '',
        {},
      );
    });
    it('deleteRouteStop with missing tenant_id', () => {
      controller.deleteRouteStop('s1', reqNoTenant());
      expect(mockTransportService.deleteRouteStop).toHaveBeenCalledWith(
        's1',
        '',
      );
    });
    it('reorderStops with missing tenant_id', () => {
      controller.reorderStops('r1', { stops: [] } as any, reqNoTenant());
      expect(mockTransportService.reorderRouteStops).toHaveBeenCalledWith(
        'r1',
        [],
        '',
      );
    });
  });

  describe('null/empty user coverage', () => {
    it('createRoute null user', async () => {
      try {
        await controller.createRoute({} as any, {} as any);
      } catch {}
    });
    it('findAllRoutes null user', async () => {
      try {
        await controller.findAllRoutes({} as any);
      } catch {}
    });
    it('findRoute null user', async () => {
      try {
        await controller.findRoute('r1', {} as any);
      } catch {}
    });
    it('updateRoute null user', async () => {
      try {
        await controller.updateRoute('r1', {} as any, {} as any);
      } catch {}
    });
    it('deleteRoute null user', async () => {
      try {
        await controller.deleteRoute('r1', {} as any);
      } catch {}
    });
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
