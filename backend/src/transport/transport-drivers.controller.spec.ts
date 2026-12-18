import { transportRequest } from '../../test/fixtures/transport-request';
import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { TransportDriversController } from './transport-drivers.controller';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('TransportDriversController', () => {
  let controller: TransportDriversController;

  const mockTransportService = {
    createDriver: jest.fn(),
    findAllDrivers: jest.fn(),
    findDriverById: jest.fn(),
    updateDriver: jest.fn(),
    deleteDriver: jest.fn(),
  };

  const mockReq = (
    overrides: Partial<{ tenant_id: string; sub: string }> = {},
  ) =>
    transportRequest({
      user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides },
    });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TransportDriversController],
      providers: [
        { provide: TransportService, useValue: mockTransportService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<TransportDriversController>(
      TransportDriversController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // national_id (PII) is selected by findAllDrivers/findDriverById, so the GET
  // routes must NOT expose drivers to TEACHER — only ADMIN/PRINCIPAL, mirroring
  // the write-path gating.
  describe('@Roles metadata — driver-read PII protection', () => {
    it.each([
      ['findAllDrivers', TransportDriversController.prototype.findAllDrivers],
      ['findDriver', TransportDriversController.prototype.findDriver],
    ])('%s restricts to ADMIN/PRINCIPAL and excludes TEACHER', (_name, fn) => {
      const roles = Reflect.getMetadata(ROLES_KEY, fn);
      expect(roles).toEqual(
        expect.arrayContaining([UserRole.ADMIN, UserRole.PRINCIPAL]),
      );
      expect(roles).not.toContain(UserRole.TEACHER);
    });
  });

  describe('createDriver', () => {
    it('should call service with tenant_id merged into data', () => {
      const data = { name: 'John', license_number: 'DL123' } as any;
      controller.createDriver(data, mockReq());
      expect(mockTransportService.createDriver).toHaveBeenCalledWith(
        { ...data, tenant_id: 'tenant-1' },
        'user-1',
      );
    });

    it('should refuse 403 when tenant_id is empty', () => {
      const req = transportRequest({ user: { tenant_id: '', sub: 'u1' } });
      expect(() => controller.createDriver({} as any, req)).toThrow(
        ForbiddenException,
      );
    });
  });

  describe('findAllDrivers', () => {
    it('should call service with tenant_id and filters', () => {
      controller.findAllDrivers(mockReq(), {
        status: 'active',
        search: 'John',
        page: 2,
        limit: 25,
      });
      expect(mockTransportService.findAllDrivers).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        { status: 'active', search: 'John', page: 2, limit: 25 },
      );
    });

    it('should pass undefined filters when not provided', () => {
      controller.findAllDrivers(mockReq());
      expect(mockTransportService.findAllDrivers).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        { status: undefined, search: undefined, page: 1, limit: 50 },
      );
    });
  });

  describe('findDriver', () => {
    it('should call service with id and tenant_id', () => {
      controller.findDriver('d1', mockReq());
      expect(mockTransportService.findDriverById).toHaveBeenCalledWith(
        'd1',
        'tenant-1',
        'user-1',
      );
    });
  });

  describe('updateDriver', () => {
    it('should call service with id, tenant_id, and data', () => {
      const data = { phone: '+254700000000' } as any;
      controller.updateDriver('d1', data, mockReq());
      expect(mockTransportService.updateDriver).toHaveBeenCalledWith(
        'd1',
        'tenant-1',
        data,
        'user-1',
      );
    });
  });

  describe('deleteDriver', () => {
    it('should call service with id and tenant_id', () => {
      controller.deleteDriver('d1', mockReq());
      expect(mockTransportService.deleteDriver).toHaveBeenCalledWith(
        'd1',
        'tenant-1',
        'user-1',
      );
    });
  });

  // ========== Branch coverage ==========
  describe('branch coverage — missing tenant_id', () => {
    const reqNoTenant = () => transportRequest({ user: { sub: 'u1' } });

    it('createDriver with missing tenant_id is a 403', () => {
      expect(() => controller.createDriver({} as any, reqNoTenant())).toThrow(
        ForbiddenException,
      );
    });
    it('findAllDrivers with missing tenant_id is a 403', () => {
      jest.clearAllMocks();
      expect(() => controller.findAllDrivers(reqNoTenant())).toThrow(
        ForbiddenException,
      );
      expect(mockTransportService.findAllDrivers).not.toHaveBeenCalled();
    });
    it('findDriver with missing tenant_id is a 403', () => {
      jest.clearAllMocks();
      expect(() => controller.findDriver('d1', reqNoTenant())).toThrow(
        ForbiddenException,
      );
      expect(mockTransportService.findDriverById).not.toHaveBeenCalled();
    });
    it('updateDriver with missing tenant_id is a 403', () => {
      jest.clearAllMocks();
      expect(() => controller.updateDriver('d1', {}, reqNoTenant())).toThrow(
        ForbiddenException,
      );
      expect(mockTransportService.updateDriver).not.toHaveBeenCalled();
    });
    it('deleteDriver with missing tenant_id is a 403', () => {
      jest.clearAllMocks();
      expect(() => controller.deleteDriver('d1', reqNoTenant())).toThrow(
        ForbiddenException,
      );
      expect(mockTransportService.deleteDriver).not.toHaveBeenCalled();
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

    it('createDriver null user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.createDriver({} as any, {} as any),
      );
    });
    it('createDriver empty user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.createDriver({} as any, { user: {} } as any),
      );
    });
    it('findAllDrivers null user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.findAllDrivers({} as any),
      );
    });
    it('findDriver null user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.findDriver('d1', {} as any),
      );
    });
    it('updateDriver null user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.updateDriver('d1', {} as any, {} as any),
      );
    });
    it('deleteDriver null user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.deleteDriver('d1', {} as any),
      );
    });
  });
});
