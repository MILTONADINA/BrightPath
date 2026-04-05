import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { TransportService } from './transport.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TransportService', () => {
  let service: TransportService;

  const mockPrismaService = {
    transport_vehicles: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
    },
    transport_drivers: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
    },
    transport_routes: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
    },
    route_stops: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
    },
    transport_assignments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    driver_vehicle_assignments: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn((updates) => Promise.resolve(updates)),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TransportService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<TransportService>(TransportService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ========== VEHICLES ==========
  describe('createVehicle', () => {
    it('should create a vehicle', async () => {
      const data = {
        vehicle_registration: 'KAA 123A',
        make: 'Toyota',
        model: 'HiAce',
        capacity: 30,
        status: 'active',
        tenant_id: 'tenant-1',
      };
      const expected = { id: 'v-1', ...data };
      mockPrismaService.transport_vehicles.create.mockResolvedValue(expected);

      const result = await service.createVehicle(data as any);

      expect(result).toEqual(expected);
      expect(mockPrismaService.transport_vehicles.create).toHaveBeenCalledWith({ data });
    });
  });

  describe('findAllVehicles', () => {
    it('should return vehicles for a tenant', async () => {
      const vehicles = [{ id: 'v-1', vehicle_registration: 'KAA 123A' }];
      mockPrismaService.transport_vehicles.findMany.mockResolvedValue(vehicles);

      const result = await service.findAllVehicles('tenant-1');

      expect(result).toEqual(vehicles);
      expect(mockPrismaService.transport_vehicles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1' },
        }),
      );
    });

    it('should apply status filter', async () => {
      mockPrismaService.transport_vehicles.findMany.mockResolvedValue([]);

      await service.findAllVehicles('tenant-1', { status: 'active' });

      expect(mockPrismaService.transport_vehicles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'active' }),
        }),
      );
    });

    it('should apply search filter', async () => {
      mockPrismaService.transport_vehicles.findMany.mockResolvedValue([]);

      await service.findAllVehicles('tenant-1', { search: 'Toyota' });

      expect(mockPrismaService.transport_vehicles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ OR: expect.any(Array) }),
        }),
      );
    });
  });

  describe('deleteVehicle', () => {
    it('should delete a vehicle after verifying it exists', async () => {
      const vehicle = { id: 'v-1', tenant_id: 'tenant-1', driver_vehicle_assignments: [] };
      mockPrismaService.transport_vehicles.findFirst.mockResolvedValue(vehicle);
      mockPrismaService.transport_vehicles.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.deleteVehicle('v-1', 'tenant-1');

      expect(result).toEqual({ count: 1 });
    });

    it('should throw NotFoundException when vehicle not found', async () => {
      mockPrismaService.transport_vehicles.findFirst.mockResolvedValue(null);

      await expect(service.deleteVehicle('bad-id', 'tenant-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ========== DRIVERS ==========
  describe('createDriver', () => {
    it('should create a driver', async () => {
      const data = {
        first_name: 'John',
        last_name: 'Doe',
        phone: '+254700000000',
        license_number: 'DL-001',
        tenant_id: 'tenant-1',
      };
      const expected = { id: 'd-1', ...data };
      mockPrismaService.transport_drivers.create.mockResolvedValue(expected);

      const result = await service.createDriver(data as any);

      expect(result).toEqual(expected);
      expect(mockPrismaService.transport_drivers.create).toHaveBeenCalledWith({ data });
    });
  });

  describe('findAllDrivers', () => {
    it('should return drivers for a tenant', async () => {
      const drivers = [{ id: 'd-1', first_name: 'John' }];
      mockPrismaService.transport_drivers.findMany.mockResolvedValue(drivers);

      const result = await service.findAllDrivers('tenant-1');

      expect(result).toEqual(drivers);
      expect(mockPrismaService.transport_drivers.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1' },
        }),
      );
    });

    it('should apply search filter with OR conditions', async () => {
      mockPrismaService.transport_drivers.findMany.mockResolvedValue([]);

      await service.findAllDrivers('tenant-1', { search: 'John' });

      expect(mockPrismaService.transport_drivers.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ OR: expect.any(Array) }),
        }),
      );
    });
  });

  describe('deleteDriver', () => {
    it('should delete a driver after verifying it exists', async () => {
      const driver = { id: 'd-1', tenant_id: 'tenant-1', driver_vehicle_assignments: [] };
      mockPrismaService.transport_drivers.findFirst.mockResolvedValue(driver);
      mockPrismaService.transport_drivers.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.deleteDriver('d-1', 'tenant-1');

      expect(result).toEqual({ count: 1 });
    });

    it('should throw NotFoundException when driver not found', async () => {
      mockPrismaService.transport_drivers.findFirst.mockResolvedValue(null);

      await expect(service.deleteDriver('bad-id', 'tenant-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ========== ROUTES ==========
  describe('createRoute', () => {
    it('should create a route', async () => {
      const data = {
        route_name: 'Route A',
        vehicle_registration: 'KAA 123A',
        is_active: true,
        tenant_id: 'tenant-1',
      };
      const expected = { id: 'r-1', ...data };
      mockPrismaService.transport_routes.create.mockResolvedValue(expected);

      const result = await service.createRoute(data as any);

      expect(result).toEqual(expected);
      expect(mockPrismaService.transport_routes.create).toHaveBeenCalledWith({ data });
    });
  });

  describe('findAllRoutes', () => {
    it('should return routes for a tenant', async () => {
      const routes = [{ id: 'r-1', route_name: 'Route A' }];
      mockPrismaService.transport_routes.findMany.mockResolvedValue(routes);

      const result = await service.findAllRoutes('tenant-1');

      expect(result).toEqual(routes);
    });

    it('should filter by active status', async () => {
      mockPrismaService.transport_routes.findMany.mockResolvedValue([]);

      await service.findAllRoutes('tenant-1', { active: true });

      expect(mockPrismaService.transport_routes.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ is_active: true }),
        }),
      );
    });

    it('should filter by vehicle registration', async () => {
      mockPrismaService.transport_routes.findMany.mockResolvedValue([]);

      await service.findAllRoutes('tenant-1', { vehicleRegistration: 'KAA 123A' });

      expect(mockPrismaService.transport_routes.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ vehicle_registration: 'KAA 123A' }),
        }),
      );
    });
  });

  describe('deleteRoute', () => {
    it('should delete a route after verifying it exists', async () => {
      const route = { id: 'r-1', tenant_id: 'tenant-1', route_stops: [], transport_assignments: [] };
      mockPrismaService.transport_routes.findFirst.mockResolvedValue(route);
      mockPrismaService.transport_routes.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.deleteRoute('r-1', 'tenant-1');

      expect(result).toEqual({ count: 1 });
    });

    it('should throw NotFoundException when route not found', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue(null);

      await expect(service.deleteRoute('bad-id', 'tenant-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ========== ROUTE STOPS ==========
  describe('addRouteStop', () => {
    it('should create a route stop', async () => {
      const data = { route_id: 'r-1', stop_name: 'Stop A', stop_order: 1, tenant_id: 'tenant-1' };
      const expected = { id: 's-1', ...data };
      mockPrismaService.route_stops.create.mockResolvedValue(expected);

      const result = await service.addRouteStop(data as any);

      expect(result).toEqual(expected);
      expect(mockPrismaService.route_stops.create).toHaveBeenCalledWith({ data });
    });
  });

  describe('deleteRouteStop', () => {
    it('should delete a route stop after verifying ownership', async () => {
      const stop = { id: 's-1', route_id: 'r-1' };
      mockPrismaService.route_stops.findFirst.mockResolvedValue(stop);
      mockPrismaService.route_stops.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.deleteRouteStop('s-1', 'tenant-1');

      expect(result).toEqual({ count: 1 });
    });

    it('should throw NotFoundException when route stop not found', async () => {
      mockPrismaService.route_stops.findFirst.mockResolvedValue(null);

      await expect(service.deleteRouteStop('bad-id', 'tenant-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ========== DRIVER-VEHICLE ASSIGNMENTS ==========
  describe('assignDriverToVehicle', () => {
    it('should end existing assignment and create new one', async () => {
      mockPrismaService.driver_vehicle_assignments.updateMany.mockResolvedValue({ count: 1 });
      const newAssignment = {
        id: 'dva-1',
        driver_id: 'd-1',
        vehicle_id: 'v-1',
        assignment_date: expect.any(Date),
        tenant_id: 'tenant-1',
      };
      mockPrismaService.driver_vehicle_assignments.create.mockResolvedValue(newAssignment);

      const result = await service.assignDriverToVehicle({
        driverId: 'd-1',
        vehicleId: 'v-1',
        tenantId: 'tenant-1',
      });

      expect(mockPrismaService.driver_vehicle_assignments.updateMany).toHaveBeenCalledWith({
        where: { driver_id: 'd-1', end_date: null },
        data: { end_date: expect.any(Date) },
      });
      expect(result).toEqual(newAssignment);
    });
  });

  // ========== STUDENT ASSIGNMENTS ==========
  describe('assignStudentToRoute', () => {
    it('should assign student when no existing assignment', async () => {
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue(null);
      const assignment = { id: 'ta-1', student_id: 's-1', route_id: 'r-1' };
      mockPrismaService.transport_assignments.create.mockResolvedValue(assignment);

      const result = await service.assignStudentToRoute({
        studentId: 's-1',
        routeId: 'r-1',
        tenantId: 'tenant-1',
      });

      expect(result).toEqual(assignment);
    });

    it('should throw BadRequestException when student already assigned', async () => {
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue({
        id: 'ta-existing',
        is_active: true,
      });

      await expect(
        service.assignStudentToRoute({
          studentId: 's-1',
          routeId: 'r-1',
          tenantId: 'tenant-1',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ========== STATS ==========
  describe('getTransportStats', () => {
    it('should return aggregated transport statistics', async () => {
      mockPrismaService.transport_vehicles.count
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(8);
      mockPrismaService.transport_drivers.count
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(4);
      mockPrismaService.transport_routes.count
        .mockResolvedValueOnce(3)
        .mockResolvedValueOnce(2);
      mockPrismaService.transport_assignments.count.mockResolvedValue(50);

      const result = await service.getTransportStats('tenant-1');

      expect(result).toEqual({
        totalVehicles: 10,
        activeVehicles: 8,
        totalDrivers: 5,
        activeDrivers: 4,
        totalRoutes: 3,
        activeRoutes: 2,
        studentsUsingTransport: 50,
      });
    });
  });
});
