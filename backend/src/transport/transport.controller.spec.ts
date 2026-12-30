import { transportRequest } from '../../test/fixtures/transport-request';
import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { TransportController } from './transport.controller';
import { TransportCreationController } from './transport-creation.controller';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { TRANSPORT_VEHICLE_DETAIL_ROLES } from './transport-read-organization-scope.helper';
import { ListTransportVehiclesQueryDto } from './dto/list-transport-vehicles-query.dto';

const vehicleQuery = (
  over: Partial<ListTransportVehiclesQueryDto> = {},
): ListTransportVehiclesQueryDto =>
  Object.assign(new ListTransportVehiclesQueryDto(), over);

describe('TransportController', () => {
  let controller: TransportController;
  let creation: TransportCreationController;

  const mockTransportService = {
    createVehicle: jest.fn(),
    findAllVehicles: jest.fn(),
    findVehicleById: jest.fn(),
    updateVehicle: jest.fn(),
    deleteVehicle: jest.fn(),
  };
  const mockPrisma = {
    driver_vehicle_assignments: { findMany: jest.fn() },
  };

  const mockReq = (
    overrides: Partial<{ tenant_id: string; sub: string }> = {},
  ) =>
    transportRequest({
      user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides },
      // The real guard always publishes the roles that authorized the route.
      authorizedRoles: ['admin'],
    });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TransportController, TransportCreationController],
      providers: [
        { provide: TransportService, useValue: mockTransportService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<TransportController>(TransportController);
    creation = module.get<TransportCreationController>(
      TransportCreationController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  // ========== VEHICLES ==========
  describe('createVehicle', () => {
    it('should call service with tenant_id merged into data', () => {
      const data = { registration: 'KAA 123A', capacity: 50 } as any;
      creation.createVehicle(data, mockReq());
      expect(mockTransportService.createVehicle).toHaveBeenCalledWith(
        { ...data, tenant_id: 'tenant-1' },
        'user-1',
      );
    });

    it('should refuse 403 when tenant_id is empty', () => {
      const req = transportRequest({ user: { tenant_id: '', sub: 'u1' } });
      expect(() => creation.createVehicle({} as any, req)).toThrow(
        ForbiddenException,
      );
    });
  });

  describe('findAllVehicles', () => {
    it('should call service with tenant_id and filters', () => {
      controller.findAllVehicles(
        mockReq(),
        vehicleQuery({ status: 'active', search: 'bus' }),
      );
      expect(mockTransportService.findAllVehicles).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        {
          status: 'active',
          search: 'bus',
          serviceDue: false,
          page: 1,
          limit: 100,
        },
      );
    });

    it('should pass undefined filters when not provided', () => {
      controller.findAllVehicles(mockReq());
      expect(mockTransportService.findAllVehicles).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        {
          status: undefined,
          search: undefined,
          serviceDue: false,
          page: 1,
          limit: 100,
        },
      );
    });

    // The portal's "vehicles due service" view sends ?serviceDue=true. The param
    // was undeclared here, so it was dropped and the endpoint answered with the
    // ENTIRE fleet — every vehicle looked overdue for service.
    it('forwards ?serviceDue=true as a real filter', () => {
      controller.findAllVehicles(mockReq(), vehicleQuery({ serviceDue: true }));
      expect(mockTransportService.findAllVehicles).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        {
          status: undefined,
          search: undefined,
          serviceDue: true,
          page: 1,
          limit: 100,
        },
      );
    });

    it('treats ?serviceDue=false as unfiltered', () => {
      controller.findAllVehicles(
        mockReq(),
        vehicleQuery({ serviceDue: false }),
      );
      expect(mockTransportService.findAllVehicles).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        {
          status: undefined,
          search: undefined,
          serviceDue: false,
          page: 1,
          limit: 100,
        },
      );
    });

    it('forwards page and limit to the service', () => {
      controller.findAllVehicles(
        mockReq(),
        vehicleQuery({ page: 3, limit: 25 }),
      );
      expect(mockTransportService.findAllVehicles).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        expect.objectContaining({ page: 3, limit: 25 }),
      );
    });

    const driverReq = () =>
      transportRequest({
        user: { tenant_id: 'tenant-1', sub: 'driver-user' },
        userRoles: ['driver'],
        authorizedRoles: ['driver'],
      });

    // The driver list is the ordinary list read (documented item shape,
    // registration order, filters, paging) restricted to the assigned ids.
    it('lists a DRIVER caller’s assigned vehicles through the ordinary list read', async () => {
      mockPrisma.driver_vehicle_assignments.findMany.mockResolvedValue([
        { vehicle_id: 'vehicle-own-tag', route_id: 'route-own-tag' },
      ]);
      mockTransportService.findAllVehicles.mockResolvedValue([
        { id: 'vehicle-own-tag' },
      ]);

      const result = await controller.findAllVehicles(
        driverReq(),
        vehicleQuery({ status: 'active', page: 2, limit: 25 }),
      );

      expect(result).toEqual([{ id: 'vehicle-own-tag' }]);
      expect(mockTransportService.findVehicleById).not.toHaveBeenCalled();
      expect(mockTransportService.findAllVehicles).toHaveBeenCalledWith(
        'tenant-1',
        'driver-user',
        {
          status: 'active',
          search: undefined,
          serviceDue: false,
          page: 2,
          limit: 25,
          ids: ['vehicle-own-tag'],
        },
        TRANSPORT_VEHICLE_DETAIL_ROLES,
      );
    });

    it('scopes a DRIVER with no assignments to an empty id set, never the whole fleet', async () => {
      mockPrisma.driver_vehicle_assignments.findMany.mockResolvedValue([]);
      await controller.findAllVehicles(driverReq());
      expect(mockTransportService.findAllVehicles).toHaveBeenCalledWith(
        'tenant-1',
        'driver-user',
        expect.objectContaining({ ids: [] }),
        TRANSPORT_VEHICLE_DETAIL_ROLES,
      );
    });

    it('preserves tenant-wide catalog read for TRANSPORT_OFFICER', async () => {
      const req = transportRequest({
        user: { tenant_id: 'tenant-1', sub: 'officer-user' },
        authorizedRoles: ['transport_officer'],
      });
      await controller.findAllVehicles(req);
      expect(mockTransportService.findAllVehicles).toHaveBeenCalled();
      expect(
        mockPrisma.driver_vehicle_assignments.findMany,
      ).not.toHaveBeenCalled();
    });
  });

  it('declares the narrow transport roles on vehicle reads', () => {
    const listRoles = Reflect.getMetadata(
      ROLES_KEY,
      TransportController.prototype.findAllVehicles,
    );
    expect(listRoles).toEqual(
      expect.arrayContaining([UserRole.TRANSPORT_OFFICER, UserRole.DRIVER]),
    );
    expect(listRoles).not.toContain(UserRole.STUDENT);
  });

  describe('findVehicle', () => {
    it('should call service with id and tenant_id', () => {
      controller.findVehicle('v1', mockReq());
      expect(mockTransportService.findVehicleById).toHaveBeenCalledWith(
        'v1',
        'tenant-1',
        'user-1',
      );
    });
  });

  describe('findVehicle — driver-only caller', () => {
    const driverReq = () =>
      transportRequest({
        user: { tenant_id: 'tenant-1', sub: 'd1' },
        authorizedRoles: ['driver'],
      });
    const assigned = (vehicleId: string) =>
      mockPrisma.driver_vehicle_assignments.findMany.mockResolvedValueOnce([
        {
          id: 'a1',
          vehicle_id: vehicleId,
          route_id: null,
          created_at: new Date('2026-01-01T00:00:00Z'),
        },
      ]);

    it('reads a vehicle the driver is assigned to', async () => {
      assigned('v1');
      await controller.findVehicle('v1', driverReq());
      expect(mockTransportService.findVehicleById).toHaveBeenCalledWith(
        'v1',
        'tenant-1',
        'd1',
      );
    });

    it('refuses a vehicle outside the driver assignment before any read', async () => {
      assigned('other-vehicle');
      await expect(controller.findVehicle('v1', driverReq())).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockTransportService.findVehicleById).not.toHaveBeenCalled();
    });
  });

  describe('updateVehicle', () => {
    it('should call service with id, tenant_id, and data', () => {
      const data = { capacity: 60 } as any;
      controller.updateVehicle('v1', data, mockReq());
      expect(mockTransportService.updateVehicle).toHaveBeenCalledWith(
        'v1',
        'tenant-1',
        data,
        'user-1',
      );
    });
  });

  describe('deleteVehicle', () => {
    it('should call service with id and tenant_id', () => {
      controller.deleteVehicle('v1', mockReq());
      expect(mockTransportService.deleteVehicle).toHaveBeenCalledWith(
        'v1',
        'tenant-1',
        'user-1',
      );
    });
  });

  // ========== Branch coverage ==========
  describe('branch coverage — missing tenant_id', () => {
    const reqNoTenant = () => transportRequest({ user: { sub: 'u1' } });

    it('createVehicle with missing tenant_id is a 403', () => {
      expect(() => creation.createVehicle({} as any, reqNoTenant())).toThrow(
        ForbiddenException,
      );
    });
    it('findAllVehicles with missing tenant_id is a 403', async () => {
      jest.clearAllMocks();
      await expect(controller.findAllVehicles(reqNoTenant())).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockTransportService.findAllVehicles).not.toHaveBeenCalled();
    });
    it('findVehicle with missing tenant_id is a 403', async () => {
      jest.clearAllMocks();
      await expect(
        (async () => controller.findVehicle('v1', reqNoTenant()))(),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTransportService.findVehicleById).not.toHaveBeenCalled();
    });
    it('updateVehicle with missing tenant_id is a 403', async () => {
      jest.clearAllMocks();
      await expect(
        (async () => controller.updateVehicle('v1', {}, reqNoTenant()))(),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTransportService.updateVehicle).not.toHaveBeenCalled();
    });
    it('deleteVehicle with missing tenant_id is a 403', async () => {
      jest.clearAllMocks();
      await expect(
        (async () => controller.deleteVehicle('v1', reqNoTenant()))(),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTransportService.deleteVehicle).not.toHaveBeenCalled();
    });
  });

  describe('null/empty user coverage', () => {
    // A request with no user, or with an empty tenant/actor, must be refused
    // before any service (and so any service_role Prisma query) runs.
    async function expectRefusedWithoutServiceCall(
      invoke: () => unknown,
      refusal: new (...args: never[]) => Error = ForbiddenException,
    ): Promise<void> {
      await expect((async () => invoke())()).rejects.toThrow(refusal);
      for (const fn of [
        ...Object.values(mockTransportService),
        ...Object.values(mockPrisma).flatMap((model) =>
          typeof model === 'function' ? [model] : Object.values(model),
        ),
      ]) {
        expect(fn).not.toHaveBeenCalled();
      }
    }

    it('createVehicle null user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        creation.createVehicle({} as any, {} as any),
      );
    });
    it('createVehicle empty user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        creation.createVehicle({} as any, { user: {} } as any),
      );
    });
    it('findAllVehicles null user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.findAllVehicles({} as any),
      );
    });
    it('findVehicle null user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.findVehicle('v1', {} as any),
      );
    });
    it('updateVehicle null user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.updateVehicle('v1', {} as any, {} as any),
      );
    });
    it('deleteVehicle null user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.deleteVehicle('v1', {} as any),
      );
    });
  });
});
