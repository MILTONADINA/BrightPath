import { AssignDriverToVehicleDto } from './dto/transport.dto';
import { requestFixture } from '../../test/request-fixture';
import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { TransportAssignmentsController } from './transport-assignments.controller';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';

describe('TransportAssignmentsController', () => {
  let controller: TransportAssignmentsController;

  const mockTransportService = {
    assignDriverToVehicle: jest.fn(),
    endDriverAssignment: jest.fn(),
  };

  const mockReq = (
    overrides: Partial<{ tenant_id: string; sub: string }> = {},
  ) =>
    ({
      user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides },
    }) as unknown as Request;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TransportAssignmentsController],
      providers: [
        { provide: TransportService, useValue: mockTransportService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get<TransportAssignmentsController>(
      TransportAssignmentsController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => expect(controller).toBeDefined());

  describe('assignDriverToVehicle', () => {
    it('should call service with driverId, vehicleId, and tenantId', () => {
      const data = { vehicleId: 'v1' } as any;
      controller.assignDriverToVehicle('d1', data, mockReq());
      expect(mockTransportService.assignDriverToVehicle).toHaveBeenCalledWith(
        {
          driverId: 'd1',
          vehicleId: 'v1',
          tenantId: 'tenant-1',
        },
        'user-1',
      );
    });

    it('should use empty tenantId when user missing', async () => {
      await expect(async () =>
        controller.assignDriverToVehicle(
          'd1',
          Object.assign(new AssignDriverToVehicleDto(), { vehicleId: 'v1' }),
          requestFixture({}),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTransportService.assignDriverToVehicle).not.toHaveBeenCalled();
    });

    it('should use empty tenantId when user present but tenant_id nullish', async () => {
      const req = { user: { sub: 'u1' } } as unknown as Request;
      await expect(async () =>
        controller.assignDriverToVehicle(
          'd1',
          Object.assign(new AssignDriverToVehicleDto(), { vehicleId: 'v1' }),
          req,
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTransportService.assignDriverToVehicle).not.toHaveBeenCalled();
    });
  });

  describe('endDriverAssignment', () => {
    it('should call service with id and tenant_id', () => {
      controller.endDriverAssignment('a1', mockReq());
      expect(mockTransportService.endDriverAssignment).toHaveBeenCalledWith(
        'a1',
        'tenant-1',
        'user-1',
      );
    });

    it('should use empty tenantId when user missing', async () => {
      await expect(async () =>
        controller.endDriverAssignment('a1', requestFixture({})),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTransportService.endDriverAssignment).not.toHaveBeenCalled();
    });

    it('should use empty tenantId when user present but tenant_id nullish', async () => {
      const req = { user: { sub: 'u1' } } as unknown as Request;
      await expect(async () =>
        controller.endDriverAssignment('a1', req),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTransportService.endDriverAssignment).not.toHaveBeenCalled();
    });
  });
});
