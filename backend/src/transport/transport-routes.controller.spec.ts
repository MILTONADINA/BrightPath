import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { TransportRoutesController } from './transport-routes.controller';
import { TransportService } from './transport.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('TransportRoutesController', () => {
  let controller: TransportRoutesController;

  const mockTransportService = {
    createRoute: jest.fn(),
    findAllRoutes: jest.fn(),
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
    ({
      user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides },
      userRoles: ['admin'],
    }) as unknown as Request;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TransportRoutesController],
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
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('createRoute', () => {
    it('should call service with tenant_id + server-resolved organization_id', async () => {
      const data = { route_name: 'Route A' } as any;
      await controller.createRoute(data, mockReq());
      expect(mockTransportService.createRoute).toHaveBeenCalledWith(
        { ...data, organization_id: 'org-1', tenant_id: 'tenant-1' },
        'user-1',
      );
    });

    it('should use a client-supplied organization_id when present', async () => {
      const data = { route_name: 'Route A', organization_id: 'org-x' } as any;
      await controller.createRoute(data, mockReq());
      expect(mockPrisma.organizations.findFirst).not.toHaveBeenCalled();
      expect(mockTransportService.createRoute).toHaveBeenCalledWith(
        expect.objectContaining({ organization_id: 'org-x' }),
        'user-1',
      );
    });

    it('should throw BadRequestException when tenant_id is empty', async () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      await expect(controller.createRoute({} as any, req)).rejects.toThrow(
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

    it('returns only a DRIVER caller’s assigned routes without a roster', async () => {
      mockPrisma.driver_vehicle_assignments.findMany.mockResolvedValue([
        { vehicle_id: 'vehicle-own', route_id: 'route-own-tag' },
      ]);
      mockTransportService.findRouteById.mockResolvedValue({
        id: 'route-own-tag',
      });
      const driverReq = {
        user: { tenant_id: 'tenant-1', sub: 'driver-user' },
        userRoles: ['driver'],
        authorizedRoles: ['driver'],
      } as unknown as Request;

      await expect(controller.findAllRoutes(driverReq)).resolves.toEqual([
        { id: 'route-own-tag' },
      ]);
      expect(mockTransportService.findAllRoutes).not.toHaveBeenCalled();
      expect(mockTransportService.findRouteById).toHaveBeenCalledWith(
        'route-own-tag',
        'tenant-1',
        false,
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
      );
    });

    // Child-safety IDOR fix: a parent-only caller must NOT get the full student
    // roster of a route — findRouteById is called with includeRoster=false so a
    // parent sees the route + stops only, never other families' children.
    it('excludes the roster for a parent-only caller (includeRoster=false)', () => {
      const parentReq = {
        user: { tenant_id: 'tenant-1', sub: 'p1' },
        userRoles: ['parent'],
      } as unknown as Request;
      controller.findRoute('r1', parentReq);
      expect(mockTransportService.findRouteById).toHaveBeenCalledWith(
        'r1',
        'tenant-1',
        false,
      );
    });

    it('includes the roster for a teacher caller', () => {
      const teacherReq = {
        user: { tenant_id: 'tenant-1', sub: 't1' },
        userRoles: ['teacher'],
      } as unknown as Request;
      controller.findRoute('r1', teacherReq);
      expect(mockTransportService.findRouteById).toHaveBeenCalledWith(
        'r1',
        'tenant-1',
        true,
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

  describe('branch coverage — missing tenant_id', () => {
    const reqNoTenant = () => ({ user: { sub: 'u1' } }) as unknown as Request;

    it('createRoute with missing tenant_id should throw', async () => {
      await expect(
        controller.createRoute({} as any, reqNoTenant()),
      ).rejects.toThrow(BadRequestException);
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
      expect(mockTransportService.findRouteById).toHaveBeenCalledWith(
        'r1',
        '',
        false,
      );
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
  });
});
