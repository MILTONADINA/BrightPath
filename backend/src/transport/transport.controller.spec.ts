import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { TransportController } from './transport.controller';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';

describe('TransportController', () => {
  let controller: TransportController;

  const mockTransportService = {
    createVehicle: jest.fn(),
    findAllVehicles: jest.fn(),
    findVehicleById: jest.fn(),
    updateVehicle: jest.fn(),
    deleteVehicle: jest.fn(),
    createDriver: jest.fn(),
    findAllDrivers: jest.fn(),
    findDriverById: jest.fn(),
    updateDriver: jest.fn(),
    deleteDriver: jest.fn(),
    assignDriverToVehicle: jest.fn(),
    endDriverAssignment: jest.fn(),
    createRoute: jest.fn(),
    findAllRoutes: jest.fn(),
    findRouteById: jest.fn(),
    updateRoute: jest.fn(),
    deleteRoute: jest.fn(),
    addRouteStop: jest.fn(),
    updateRouteStop: jest.fn(),
    deleteRouteStop: jest.fn(),
    reorderRouteStops: jest.fn(),
    assignStudentToRoute: jest.fn(),
    removeStudentFromRoute: jest.fn(),
    findStudentAssignments: jest.fn(),
    getTransportStats: jest.fn(),
  };

  const mockReq = (overrides: Partial<{ tenant_id: string; sub: string }> = {}) =>
    ({
      user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides },
    }) as unknown as Request;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TransportController],
      providers: [
        { provide: TransportService, useValue: mockTransportService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<TransportController>(TransportController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ========== VEHICLES ==========
  describe('createVehicle', () => {
    it('should call service with tenant_id merged into data', () => {
      const data = { registration: 'KAA 123A', capacity: 50 } as any;
      controller.createVehicle(data, mockReq());
      expect(mockTransportService.createVehicle).toHaveBeenCalledWith({
        ...data,
        tenant_id: 'tenant-1',
      });
    });

    it('should throw BadRequestException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() => controller.createVehicle({} as any, req)).toThrow(BadRequestException);
    });
  });

  describe('findAllVehicles', () => {
    it('should call service with tenant_id and filters', () => {
      mockTransportService.findAllVehicles.mockResolvedValue([]);
      controller.findAllVehicles(mockReq(), 'active', 'bus');
      expect(mockTransportService.findAllVehicles).toHaveBeenCalledWith('tenant-1', {
        status: 'active',
        search: 'bus',
      });
    });

    it('should pass undefined filters when not provided', () => {
      controller.findAllVehicles(mockReq());
      expect(mockTransportService.findAllVehicles).toHaveBeenCalledWith('tenant-1', {
        status: undefined,
        search: undefined,
      });
    });
  });

  describe('findVehicle', () => {
    it('should call service with id and tenant_id', () => {
      controller.findVehicle('v1', mockReq());
      expect(mockTransportService.findVehicleById).toHaveBeenCalledWith('v1', 'tenant-1');
    });
  });

  describe('updateVehicle', () => {
    it('should call service with id, tenant_id, and data', () => {
      const data = { capacity: 60 } as any;
      controller.updateVehicle('v1', data, mockReq());
      expect(mockTransportService.updateVehicle).toHaveBeenCalledWith('v1', 'tenant-1', data);
    });
  });

  describe('deleteVehicle', () => {
    it('should call service with id and tenant_id', () => {
      controller.deleteVehicle('v1', mockReq());
      expect(mockTransportService.deleteVehicle).toHaveBeenCalledWith('v1', 'tenant-1');
    });
  });

  // ========== DRIVERS ==========
  describe('createDriver', () => {
    it('should call service with tenant_id merged into data', () => {
      const data = { name: 'John', license_number: 'DL123' } as any;
      controller.createDriver(data, mockReq());
      expect(mockTransportService.createDriver).toHaveBeenCalledWith({
        ...data,
        tenant_id: 'tenant-1',
      });
    });

    it('should throw BadRequestException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() => controller.createDriver({} as any, req)).toThrow(BadRequestException);
    });
  });

  describe('findAllDrivers', () => {
    it('should call service with tenant_id and filters', () => {
      controller.findAllDrivers(mockReq(), 'active', 'John');
      expect(mockTransportService.findAllDrivers).toHaveBeenCalledWith('tenant-1', {
        status: 'active',
        search: 'John',
      });
    });
  });

  describe('findDriver', () => {
    it('should call service with id and tenant_id', () => {
      controller.findDriver('d1', mockReq());
      expect(mockTransportService.findDriverById).toHaveBeenCalledWith('d1', 'tenant-1');
    });
  });

  describe('updateDriver', () => {
    it('should call service with id, tenant_id, and data', () => {
      const data = { phone: '+254700000000' } as any;
      controller.updateDriver('d1', data, mockReq());
      expect(mockTransportService.updateDriver).toHaveBeenCalledWith('d1', 'tenant-1', data);
    });
  });

  describe('deleteDriver', () => {
    it('should call service with id and tenant_id', () => {
      controller.deleteDriver('d1', mockReq());
      expect(mockTransportService.deleteDriver).toHaveBeenCalledWith('d1', 'tenant-1');
    });
  });

  // ========== DRIVER-VEHICLE ASSIGNMENTS ==========
  describe('assignDriverToVehicle', () => {
    it('should call service with driverId, vehicleId, and tenantId', () => {
      const data = { vehicleId: 'v1' } as any;
      controller.assignDriverToVehicle('d1', data, mockReq());
      expect(mockTransportService.assignDriverToVehicle).toHaveBeenCalledWith({
        driverId: 'd1',
        vehicleId: 'v1',
        tenantId: 'tenant-1',
      });
    });
  });

  describe('endDriverAssignment', () => {
    it('should call service with id and tenant_id', () => {
      controller.endDriverAssignment('a1', mockReq());
      expect(mockTransportService.endDriverAssignment).toHaveBeenCalledWith('a1', 'tenant-1');
    });
  });

  // ========== ROUTES ==========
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
      expect(() => controller.createRoute({} as any, req)).toThrow(BadRequestException);
    });
  });

  describe('findAllRoutes', () => {
    it('should call service with tenant_id and filters', () => {
      controller.findAllRoutes(mockReq(), 'KAA 123A', 'true');
      expect(mockTransportService.findAllRoutes).toHaveBeenCalledWith('tenant-1', {
        vehicleRegistration: 'KAA 123A',
        active: true,
      });
    });

    it('should parse active=false correctly', () => {
      controller.findAllRoutes(mockReq(), undefined, 'false');
      expect(mockTransportService.findAllRoutes).toHaveBeenCalledWith('tenant-1', {
        vehicleRegistration: undefined,
        active: false,
      });
    });

    it('should pass undefined for active when not true/false', () => {
      controller.findAllRoutes(mockReq(), undefined, undefined);
      expect(mockTransportService.findAllRoutes).toHaveBeenCalledWith('tenant-1', {
        vehicleRegistration: undefined,
        active: undefined,
      });
    });
  });

  describe('findRoute', () => {
    it('should call service with id and tenant_id', () => {
      controller.findRoute('r1', mockReq());
      expect(mockTransportService.findRouteById).toHaveBeenCalledWith('r1', 'tenant-1');
    });
  });

  describe('updateRoute', () => {
    it('should call service with id, tenant_id, and data', () => {
      const data = { name: 'Updated Route' } as any;
      controller.updateRoute('r1', data, mockReq());
      expect(mockTransportService.updateRoute).toHaveBeenCalledWith('r1', 'tenant-1', data);
    });
  });

  describe('deleteRoute', () => {
    it('should call service with id and tenant_id', () => {
      controller.deleteRoute('r1', mockReq());
      expect(mockTransportService.deleteRoute).toHaveBeenCalledWith('r1', 'tenant-1');
    });
  });

  // ========== ROUTE STOPS ==========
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
      expect(mockTransportService.updateRouteStop).toHaveBeenCalledWith('rs1', 'tenant-1', data);
    });
  });

  describe('deleteRouteStop', () => {
    it('should call service with id and tenant_id', () => {
      controller.deleteRouteStop('rs1', mockReq());
      expect(mockTransportService.deleteRouteStop).toHaveBeenCalledWith('rs1', 'tenant-1');
    });
  });

  describe('reorderStops', () => {
    it('should call service with routeId, stops array, and tenant_id', () => {
      const data = { stops: [{ id: 'rs1', order: 1 }, { id: 'rs2', order: 2 }] } as any;
      controller.reorderStops('r1', data, mockReq());
      expect(mockTransportService.reorderRouteStops).toHaveBeenCalledWith('r1', data.stops, 'tenant-1');
    });
  });

  // ========== STUDENT ASSIGNMENTS ==========
  describe('assignStudent', () => {
    it('should call service with data and tenantId', () => {
      const data = { studentId: 's1', routeId: 'r1', stopId: 'rs1' } as any;
      controller.assignStudent(data, mockReq());
      expect(mockTransportService.assignStudentToRoute).toHaveBeenCalledWith({
        ...data,
        tenantId: 'tenant-1',
      });
    });
  });

  describe('removeStudentAssignment', () => {
    it('should call service with id and tenant_id', () => {
      controller.removeStudentAssignment('sa1', mockReq());
      expect(mockTransportService.removeStudentFromRoute).toHaveBeenCalledWith('sa1', 'tenant-1');
    });
  });

  describe('findAssignments', () => {
    it('should call service with tenant_id and filters', () => {
      controller.findAssignments(mockReq(), 'r1', 's1', 'true');
      expect(mockTransportService.findStudentAssignments).toHaveBeenCalledWith('tenant-1', {
        routeId: 'r1',
        studentId: 's1',
        active: true,
      });
    });

    it('should parse active=false correctly', () => {
      controller.findAssignments(mockReq(), undefined, undefined, 'false');
      expect(mockTransportService.findStudentAssignments).toHaveBeenCalledWith('tenant-1', {
        routeId: undefined,
        studentId: undefined,
        active: false,
      });
    });

    it('should pass undefined for active when not specified', () => {
      controller.findAssignments(mockReq());
      expect(mockTransportService.findStudentAssignments).toHaveBeenCalledWith('tenant-1', {
        routeId: undefined,
        studentId: undefined,
        active: undefined,
      });
    });
  });

  // ========== STATS ==========
  describe('getStats', () => {
    it('should call service with tenant_id', () => {
      mockTransportService.getTransportStats.mockResolvedValue({ totalVehicles: 10 });
      controller.getStats(mockReq());
      expect(mockTransportService.getTransportStats).toHaveBeenCalledWith('tenant-1');
    });
  });

  // ========== Error propagation ==========
  describe('error propagation', () => {
    it('should propagate errors from findVehicleById', async () => {
      mockTransportService.findVehicleById.mockRejectedValue(new Error('Not found'));
      await expect(controller.findVehicle('bad-id', mockReq())).rejects.toThrow('Not found');
    });

    it('should propagate errors from deleteRoute', async () => {
      mockTransportService.deleteRoute.mockRejectedValue(new Error('Has assignments'));
      await expect(controller.deleteRoute('r1', mockReq())).rejects.toThrow('Has assignments');
    });
  });
});
