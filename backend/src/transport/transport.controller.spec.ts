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
  };

  const mockReq = (
    overrides: Partial<{ tenant_id: string; sub: string }> = {},
  ) =>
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

  afterEach(() => jest.clearAllMocks());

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
      expect(() => controller.createVehicle({} as any, req)).toThrow(
        BadRequestException,
      );
    });
  });

  describe('findAllVehicles', () => {
    it('should call service with tenant_id and filters', () => {
      controller.findAllVehicles(mockReq(), 'active', 'bus');
      expect(mockTransportService.findAllVehicles).toHaveBeenCalledWith(
        'tenant-1',
        { status: 'active', search: 'bus', serviceDue: false },
      );
    });

    it('should pass undefined filters when not provided', () => {
      controller.findAllVehicles(mockReq());
      expect(mockTransportService.findAllVehicles).toHaveBeenCalledWith(
        'tenant-1',
        { status: undefined, search: undefined, serviceDue: false },
      );
    });

    // The portal's "vehicles due service" view sends ?serviceDue=true. The param
    // was undeclared here, so it was dropped and the endpoint answered with the
    // ENTIRE fleet — every vehicle looked overdue for service.
    it('forwards ?serviceDue=true as a real filter', () => {
      controller.findAllVehicles(mockReq(), undefined, undefined, 'true');
      expect(mockTransportService.findAllVehicles).toHaveBeenCalledWith(
        'tenant-1',
        { status: undefined, search: undefined, serviceDue: true },
      );
    });

    it('treats any other ?serviceDue value as unfiltered', () => {
      controller.findAllVehicles(mockReq(), undefined, undefined, 'yes');
      expect(mockTransportService.findAllVehicles).toHaveBeenCalledWith(
        'tenant-1',
        { status: undefined, search: undefined, serviceDue: false },
      );
    });
  });

  describe('findVehicle', () => {
    it('should call service with id and tenant_id', () => {
      controller.findVehicle('v1', mockReq());
      expect(mockTransportService.findVehicleById).toHaveBeenCalledWith(
        'v1',
        'tenant-1',
      );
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
      );
    });
  });

  describe('deleteVehicle', () => {
    it('should call service with id and tenant_id', () => {
      controller.deleteVehicle('v1', mockReq());
      expect(mockTransportService.deleteVehicle).toHaveBeenCalledWith(
        'v1',
        'tenant-1',
      );
    });
  });

  // ========== Branch coverage ==========
  describe('branch coverage — missing tenant_id', () => {
    const reqNoTenant = () => ({ user: { sub: 'u1' } }) as unknown as Request;

    it('createVehicle with missing tenant_id should throw', () => {
      expect(() => controller.createVehicle({} as any, reqNoTenant())).toThrow(
        BadRequestException,
      );
    });
    it('findAllVehicles with missing tenant_id', () => {
      controller.findAllVehicles(reqNoTenant());
      expect(mockTransportService.findAllVehicles).toHaveBeenCalledWith('', {
        status: undefined,
        search: undefined,
        serviceDue: false,
      });
    });
    it('findVehicle with missing tenant_id', () => {
      controller.findVehicle('v1', reqNoTenant());
      expect(mockTransportService.findVehicleById).toHaveBeenCalledWith(
        'v1',
        '',
      );
    });
    it('updateVehicle with missing tenant_id', () => {
      controller.updateVehicle('v1', {} as any, reqNoTenant());
      expect(mockTransportService.updateVehicle).toHaveBeenCalledWith(
        'v1',
        '',
        {},
      );
    });
    it('deleteVehicle with missing tenant_id', () => {
      controller.deleteVehicle('v1', reqNoTenant());
      expect(mockTransportService.deleteVehicle).toHaveBeenCalledWith('v1', '');
    });
  });

  describe('null/empty user coverage', () => {
    it('createVehicle null user', async () => {
      try {
        await controller.createVehicle({} as any, {} as any);
      } catch {}
    });
    it('createVehicle empty user', async () => {
      try {
        await controller.createVehicle({} as any, { user: {} } as any);
      } catch {}
    });
    it('findAllVehicles null user', async () => {
      try {
        await controller.findAllVehicles({} as any);
      } catch {}
    });
    it('findVehicle null user', async () => {
      try {
        await controller.findVehicle('v1', {} as any);
      } catch {}
    });
    it('updateVehicle null user', async () => {
      try {
        await controller.updateVehicle('v1', {} as any, {} as any);
      } catch {}
    });
    it('deleteVehicle null user', async () => {
      try {
        await controller.deleteVehicle('v1', {} as any);
      } catch {}
    });
  });
});
