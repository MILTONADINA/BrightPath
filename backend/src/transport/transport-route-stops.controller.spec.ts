import { transportRequest } from '../../test/fixtures/transport-request';
import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { TransportRouteStopsController } from './transport-route-stops.controller';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('TransportRouteStopsController', () => {
  let controller: TransportRouteStopsController;

  const mockTransportService = {
    addRouteStop: jest.fn(),
    updateRouteStop: jest.fn(),
    deleteRouteStop: jest.fn(),
    reorderRouteStops: jest.fn(),
    publishRoute: jest.fn(),
    listRouteVersions: jest.fn(),
  };

  const mockReq = (
    overrides: Partial<{ tenant_id: string; sub: string }> = {},
  ) =>
    transportRequest({
      user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides },
    });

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

    it('refuses with 403 and no service call when the tenant is missing', () => {
      jest.clearAllMocks();
      const data = { stop_name: 'Stop 1', stop_order: 1 } as any;
      expect(() =>
        controller.addRouteStop(
          'r1',
          data,
          transportRequest({ user: { sub: 'u1' } }),
        ),
      ).toThrow(ForbiddenException);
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
    const reqNoTenant = () =>
      transportRequest(transportRequest({ user: { sub: 'u1' } }));

    it('updateRouteStop with missing tenant_id is a 403', () => {
      jest.clearAllMocks();
      expect(() => controller.updateRouteStop('s1', {}, reqNoTenant())).toThrow(
        ForbiddenException,
      );
      expect(mockTransportService.updateRouteStop).not.toHaveBeenCalled();
    });
    it('deleteRouteStop with missing tenant_id is a 403', () => {
      jest.clearAllMocks();
      expect(() => controller.deleteRouteStop('s1', reqNoTenant())).toThrow(
        ForbiddenException,
      );
      expect(mockTransportService.deleteRouteStop).not.toHaveBeenCalled();
    });
    it('reorderStops with missing tenant_id is a 403', () => {
      jest.clearAllMocks();
      expect(() =>
        controller.reorderStops('r1', { stops: [] }, reqNoTenant()),
      ).toThrow(ForbiddenException);
      expect(mockTransportService.reorderRouteStops).not.toHaveBeenCalled();
    });
  });

  describe('null/empty user coverage', () => {
    // A request with no user, or with an empty tenant/actor, must be refused
    // before any service (and so any service_role Prisma query) runs.
    async function expectRefusedWithoutServiceCall(
      invoke: () => unknown,
      refusal: abstract new (...args: never[]) => Error = ForbiddenException,
    ): Promise<void> {
      await expect((async () => invoke())()).rejects.toThrow(refusal);
      for (const fn of Object.values(mockTransportService)) {
        expect(fn).not.toHaveBeenCalled();
      }
    }

    it('updateRouteStop null user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.updateRouteStop('rs1', {} as any, {} as any),
      );
    });
    it('deleteRouteStop null user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.deleteRouteStop('rs1', {} as any),
      );
    });
    it('reorderStops null user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.reorderStops('r1', {} as any, {} as any),
      );
    });
  });

  describe('BPA-TRANSPORT route versions', () => {
    const authed = (tenant_id?: string) => ({
      user: { tenant_id, sub: 'u-1' },
    });

    it('publishRoute delegates route, tenant, intent and actor', () => {
      mockTransportService.publishRoute.mockReturnValue('v1');
      expect(
        controller.publishRoute('r1', { intent_id: 'i1' }, authed('tenant-1')),
      ).toBe('v1');
      expect(mockTransportService.publishRoute).toHaveBeenCalledWith(
        'r1',
        'tenant-1',
        'i1',
        'u-1',
      );
    });

    it('listRouteVersions delegates route, tenant, query and actor', () => {
      mockTransportService.listRouteVersions.mockReturnValue('page');
      expect(
        controller.listRouteVersions('r1', { limit: 5 }, authed('tenant-1')),
      ).toBe('page');
      expect(mockTransportService.listRouteVersions).toHaveBeenCalledWith(
        'r1',
        'tenant-1',
        { limit: 5 },
        'u-1',
      );
    });

    it.each([undefined, ''])(
      'publishRoute and listRouteVersions refuse 403 before any service call when the tenant is %p',
      (tenant) => {
        mockTransportService.publishRoute.mockClear();
        mockTransportService.listRouteVersions.mockClear();
        expect(() =>
          controller.publishRoute('r1', { intent_id: 'i1' }, authed(tenant)),
        ).toThrow(ForbiddenException);
        expect(() =>
          controller.listRouteVersions('r1', {}, authed(tenant)),
        ).toThrow(ForbiddenException);
        expect(mockTransportService.publishRoute).not.toHaveBeenCalled();
        expect(mockTransportService.listRouteVersions).not.toHaveBeenCalled();
      },
    );
  });
});
