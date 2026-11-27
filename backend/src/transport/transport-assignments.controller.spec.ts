import { transportRequest } from '../../test/fixtures/transport-request';
import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { TransportAssignmentsController } from './transport-assignments.controller';
import { TransportService } from './transport.service';
import { TransportIncidentsService } from './transport-incidents.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('TransportAssignmentsController', () => {
  let controller: TransportAssignmentsController;

  const mockTransportService = {
    assignDriverToVehicle: jest.fn(),
    endDriverAssignment: jest.fn(),
  };

  const mockIncidents = {
    record: jest.fn(),
    list: jest.fn(),
    escalate: jest.fn(),
  };

  const mockReq = (
    overrides: Partial<{ tenant_id: string; sub: string }> = {},
  ) =>
    transportRequest({
      user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides },
    });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TransportAssignmentsController],
      providers: [
        { provide: TransportService, useValue: mockTransportService },
        { provide: TransportIncidentsService, useValue: mockIncidents },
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

    it('refuses 403 with no service call when the user is missing', () => {
      jest.clearAllMocks();
      expect(() =>
        controller.assignDriverToVehicle(
          'd1',
          { vehicleId: 'v1' },
          transportRequest(),
        ),
      ).toThrow(ForbiddenException);
      expect(mockTransportService.assignDriverToVehicle).not.toHaveBeenCalled();
    });

    it('refuses 403 with no service call when tenant_id is nullish', () => {
      jest.clearAllMocks();
      const req = transportRequest({ user: { sub: 'u1' } });
      expect(() =>
        controller.assignDriverToVehicle('d1', { vehicleId: 'v1' }, req),
      ).toThrow(ForbiddenException);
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

    it('refuses 403 with no service call when the user is missing', () => {
      jest.clearAllMocks();
      expect(() =>
        controller.endDriverAssignment('a1', transportRequest()),
      ).toThrow(ForbiddenException);
      expect(mockTransportService.endDriverAssignment).not.toHaveBeenCalled();
    });

    it('refuses 403 with no service call when tenant_id is nullish', () => {
      jest.clearAllMocks();
      const req = transportRequest({ user: { sub: 'u1' } });
      expect(() => controller.endDriverAssignment('a1', req)).toThrow(
        ForbiddenException,
      );
      expect(mockTransportService.endDriverAssignment).not.toHaveBeenCalled();
    });
  });

  describe('BPA-TRANSPORT incidents', () => {
    const authed = (sub = 'u-9') => ({ user: { sub, tenant_id: 'tenant-1' } });
    const actor = (userId: string) => ({ tenantId: 'tenant-1', userId });

    it('recordIncident delegates the actor and body to the incidents service', () => {
      mockIncidents.record.mockReturnValue('recorded');
      const dto = {
        id: 'i1',
        trip_id: 't1',
        kind: 'delay',
        captured_at: '2026-10-12T06:40:00Z',
      };
      expect(controller.recordIncident(authed(), dto)).toBe('recorded');
      expect(mockIncidents.record).toHaveBeenCalledWith(actor('u-9'), dto);
    });

    it('listIncidents delegates the actor and query', () => {
      mockIncidents.list.mockReturnValue('page');
      expect(controller.listIncidents(authed(), { limit: 5 })).toBe('page');
      expect(mockIncidents.list).toHaveBeenCalledWith(actor('u-9'), {
        limit: 5,
      });
    });

    it('escalateIncident delegates the actor, incident id and body', () => {
      mockIncidents.escalate.mockReturnValue('escalated');
      const dto = {
        intent_id: 'e1',
        authority_class: 'school_leadership',
        reason: 'r',
      };
      expect(controller.escalateIncident(authed('u-2'), 'i1', dto)).toBe(
        'escalated',
      );
      expect(mockIncidents.escalate).toHaveBeenCalledWith(
        actor('u-2'),
        'i1',
        dto,
      );
    });
  });
});
