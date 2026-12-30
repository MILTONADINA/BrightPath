import { transportRequest } from '../../test/fixtures/transport-request';
import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { TransportRoutesController } from './transport-routes.controller';
import { TransportCreationController } from './transport-creation.controller';
import { TransportService } from './transport.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('TransportRoutesController', () => {
  let controller: TransportRoutesController;
  let creation: TransportCreationController;

  const mockTransportService = {
    createRoute: jest.fn(),
    findAllRoutes: jest.fn(),
    findAssignedRoutePage: jest.fn(),
    findRouteById: jest.fn(),
    updateRoute: jest.fn(),
    deleteRoute: jest.fn(),
  };

  // organization_id is resolved server-side from the caller's tenant when the
  // client omits it (resolveTenantOrganizationId → organizations.findFirst).
  const mockPrisma = {
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: 'org-1' }) },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: 'org-1' }]),
    },
    driver_vehicle_assignments: { findMany: jest.fn() },
  };

  const mockReq = (
    overrides: Partial<{ tenant_id: string; sub: string }> = {},
  ) =>
    transportRequest({
      user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides },
      userRoles: ['admin'],
      // The real guard always publishes the roles that authorized the route.
      authorizedRoles: ['admin'],
    });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TransportRoutesController, TransportCreationController],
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

    controller = module.get<TransportRoutesController>(
      TransportRoutesController,
    );
    creation = module.get<TransportCreationController>(
      TransportCreationController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  describe('createRoute', () => {
    it('should call service with tenant_id + server-resolved organization_id', async () => {
      const data = { route_name: 'Route A' } as any;
      await creation.createRoute(data, mockReq());
      expect(mockTransportService.createRoute).toHaveBeenCalledWith(
        { ...data, organization_id: 'org-1', tenant_id: 'tenant-1' },
        'user-1',
      );
    });

    it('should use a client-supplied organization_id when present', async () => {
      const data = { route_name: 'Route A', organization_id: 'org-x' } as any;
      await creation.createRoute(data, mockReq());
      expect(mockPrisma.organizations.findFirst).not.toHaveBeenCalled();
      expect(mockTransportService.createRoute).toHaveBeenCalledWith(
        expect.objectContaining({ organization_id: 'org-x' }),
        'user-1',
      );
    });

    it('should refuse 403 when tenant_id is empty', async () => {
      const req = transportRequest({ user: { tenant_id: '', sub: 'u1' } });
      await expect(creation.createRoute({} as any, req)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('findAllRoutes', () => {
    it('should call service with tenant_id and filters', () => {
      controller.findAllRoutes(mockReq(), {
        vehicleRegistration: 'KAA 123A',
        active: true,
      });
      expect(mockTransportService.findAllRoutes).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        { vehicleRegistration: 'KAA 123A', active: true },
      );
    });

    it('should parse active=false correctly', () => {
      controller.findAllRoutes(mockReq(), { active: false });
      expect(mockTransportService.findAllRoutes).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        { active: false },
      );
    });

    it('should pass undefined for active when not true/false', () => {
      controller.findAllRoutes(mockReq());
      expect(mockTransportService.findAllRoutes).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        {},
      );
    });

    it('returns only a DRIVER caller’s assigned routes without a roster', async () => {
      mockPrisma.driver_vehicle_assignments.findMany.mockResolvedValue([
        { vehicle_id: 'vehicle-own', route_id: 'route-own-tag' },
      ]);
      mockTransportService.findAssignedRoutePage.mockResolvedValue({
        data: [{ id: 'route-own-tag' }],
        meta: { total: 1, limit: 25, hasMore: false, nextCursor: null },
      });
      const driverReq = transportRequest({
        user: { tenant_id: 'tenant-1', sub: 'driver-user' },
        userRoles: ['driver'],
        authorizedRoles: ['driver'],
      });

      await expect(controller.findAllRoutes(driverReq)).resolves.toMatchObject({
        data: [{ id: 'route-own-tag' }],
      });
      expect(mockTransportService.findAllRoutes).not.toHaveBeenCalled();
      expect(mockTransportService.findAssignedRoutePage).toHaveBeenCalledWith(
        'tenant-1',
        ['route-own-tag'],
        {},
      );
    });
  });

  it('declares TRANSPORT_OFFICER and DRIVER on route reads only', () => {
    const readRoles = Reflect.getMetadata(
      ROLES_KEY,
      TransportRoutesController.prototype.findAllRoutes,
    );
    const writeRoles = Reflect.getMetadata(
      ROLES_KEY,
      TransportRoutesController.prototype.updateRoute,
    );
    expect(readRoles).toEqual(
      expect.arrayContaining([UserRole.TRANSPORT_OFFICER, UserRole.DRIVER]),
    );
    expect(writeRoles).not.toContain(UserRole.DRIVER);
    expect(writeRoles).not.toContain(UserRole.TRANSPORT_OFFICER);
  });

  describe('findRoute', () => {
    it('should call service with id and tenant_id (staff → roster included)', () => {
      controller.findRoute('r1', mockReq());
      expect(mockTransportService.findRouteById).toHaveBeenCalledWith(
        'r1',
        'tenant-1',
        true,
        'user-1',
      );
    });

    // Child-safety IDOR fix: a parent-only caller must NOT get the full student
    // roster of a route — findRouteById is called with includeRoster=false so a
    // parent sees the route + stops only, never other families' children.
    it('excludes the roster for a parent-only caller (includeRoster=false)', () => {
      const parentReq = transportRequest({
        user: { tenant_id: 'tenant-1', sub: 'p1' },
        userRoles: ['parent'],
      });
      controller.findRoute('r1', parentReq);
      expect(mockTransportService.findRouteById).toHaveBeenCalledWith(
        'r1',
        'tenant-1',
        false,
        'p1',
      );
    });

    it('includes the roster for a teacher caller', () => {
      const teacherReq = transportRequest({
        user: { tenant_id: 'tenant-1', sub: 't1' },
        userRoles: ['teacher'],
      });
      controller.findRoute('r1', teacherReq);
      expect(mockTransportService.findRouteById).toHaveBeenCalledWith(
        'r1',
        'tenant-1',
        true,
        't1',
      );
    });
  });

  describe('findRoute — driver-only caller', () => {
    const driverReq = () =>
      transportRequest({
        user: { tenant_id: 'tenant-1', sub: 'd1' },
        userRoles: ['driver'],
        authorizedRoles: ['driver'],
      });
    const assigned = (routeId: string) =>
      mockPrisma.driver_vehicle_assignments.findMany.mockResolvedValueOnce([
        {
          id: 'a1',
          vehicle_id: 'v1',
          route_id: routeId,
          created_at: new Date('2026-01-01T00:00:00Z'),
        },
      ]);

    it('reads a route the driver is assigned to', async () => {
      assigned('r1');
      await controller.findRoute('r1', driverReq());
      expect(mockTransportService.findRouteById).toHaveBeenCalledWith(
        'r1',
        'tenant-1',
        false,
        'd1',
      );
    });

    it('refuses a route outside the driver assignment before any read', async () => {
      assigned('other-route');
      await expect(controller.findRoute('r1', driverReq())).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockTransportService.findRouteById).not.toHaveBeenCalled();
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
        'user-1',
      );
    });
  });

  describe('deleteRoute', () => {
    it('should call service with id and tenant_id', () => {
      controller.deleteRoute('r1', mockReq());
      expect(mockTransportService.deleteRoute).toHaveBeenCalledWith(
        'r1',
        'tenant-1',
        'user-1',
      );
    });
  });

  describe('branch coverage — missing tenant_id', () => {
    const reqNoTenant = () => transportRequest({ user: { sub: 'u1' } });

    it('createRoute with missing tenant_id is a 403', async () => {
      await expect(
        creation.createRoute({} as any, reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
    });
    it('findAllRoutes with missing tenant_id is a 403', async () => {
      jest.clearAllMocks();
      await expect(controller.findAllRoutes(reqNoTenant())).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockTransportService.findAllRoutes).not.toHaveBeenCalled();
    });
    it('findAllRoutes with active=true', () => {
      controller.findAllRoutes(mockReq(), { active: true });
      expect(mockTransportService.findAllRoutes).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        { active: true },
      );
    });
    it('findAllRoutes passes the validated query object', () => {
      controller.findAllRoutes(mockReq(), {});
      expect(mockTransportService.findAllRoutes).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        {},
      );
    });
    it('findRoute with missing tenant_id is a 403', async () => {
      jest.clearAllMocks();
      await expect(
        (async () => controller.findRoute('r1', reqNoTenant()))(),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTransportService.findRouteById).not.toHaveBeenCalled();
    });
    it('updateRoute with missing tenant_id is a 403', async () => {
      jest.clearAllMocks();
      await expect(
        (async () => controller.updateRoute('r1', {}, reqNoTenant()))(),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTransportService.updateRoute).not.toHaveBeenCalled();
    });
    it('deleteRoute with missing tenant_id is a 403', async () => {
      jest.clearAllMocks();
      await expect(
        (async () => controller.deleteRoute('r1', reqNoTenant()))(),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTransportService.deleteRoute).not.toHaveBeenCalled();
    });
  });

  describe('null/empty user coverage', () => {
    // A request with no user, or with an empty tenant/actor, must be refused
    // before any service (and so any service_role Prisma query) runs.
    async function expectRefusedWithoutServiceCall(
      invoke: () => unknown,
      refusal:
        | typeof ForbiddenException
        | typeof UnauthorizedException = ForbiddenException,
    ): Promise<void> {
      await expect((async () => invoke())()).rejects.toThrow(refusal);
      for (const fn of [
        ...Object.values(mockTransportService),
        ...Object.values(mockPrisma).flatMap((model) => Object.values(model)),
      ]) {
        expect(fn).not.toHaveBeenCalled();
      }
    }

    it('createRoute null user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        creation.createRoute({} as any, {} as any),
      );
    });
    it('findAllRoutes null user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.findAllRoutes({} as any),
      );
    });
    it('findRoute null user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.findRoute('r1', {} as any),
      );
    });
    it('updateRoute null user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.updateRoute('r1', {} as any, {} as any),
      );
    });
    it('deleteRoute null user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.deleteRoute('r1', {} as any),
      );
    });
  });
});
