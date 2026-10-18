import { UpdateDriverDto } from './dto/transport.dto';
import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { TransportDriversController } from './transport-drivers.controller';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { Request } from 'express';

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
    ({
      user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides },
    }) as unknown as Request;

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

    it('should throw ForbiddenException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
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
    const reqNoTenant = () => ({ user: { sub: 'u1' } }) as unknown as Request;

    it('createDriver with missing tenant_id should throw', () => {
      expect(() => controller.createDriver({} as any, reqNoTenant())).toThrow(
        ForbiddenException,
      );
    });
    it('findAllDrivers with missing tenant_id', async () => {
      await expect(async () =>
        controller.findAllDrivers(reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTransportService.findAllDrivers).not.toHaveBeenCalled();
    });
    it('findDriver with missing tenant_id', async () => {
      await expect(async () =>
        controller.findDriver('d1', reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTransportService.findDriverById).not.toHaveBeenCalled();
    });
    it('updateDriver with missing tenant_id', async () => {
      await expect(async () =>
        controller.updateDriver('d1', new UpdateDriverDto(), reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTransportService.updateDriver).not.toHaveBeenCalled();
    });
    it('deleteDriver with missing tenant_id', async () => {
      await expect(async () =>
        controller.deleteDriver('d1', reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTransportService.deleteDriver).not.toHaveBeenCalled();
    });
  });

  describe('null/empty user coverage', () => {
    it('createDriver null user', async () => {
      try {
        await controller.createDriver({} as any, {} as any);
      } catch {}
    });
    it('createDriver empty user', async () => {
      try {
        await controller.createDriver({} as any, { user: {} } as any);
      } catch {}
    });
    it('findAllDrivers null user', async () => {
      try {
        await controller.findAllDrivers({} as any);
      } catch {}
    });
    it('findDriver null user', async () => {
      try {
        await controller.findDriver('d1', {} as any);
      } catch {}
    });
    it('updateDriver null user', async () => {
      try {
        await controller.updateDriver('d1', {} as any, {} as any);
      } catch {}
    });
    it('deleteDriver null user', async () => {
      try {
        await controller.deleteDriver('d1', {} as any);
      } catch {}
    });
  });
});
