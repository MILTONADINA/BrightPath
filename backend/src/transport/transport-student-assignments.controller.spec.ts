import { Test, TestingModule } from '@nestjs/testing';
import { TransportStudentAssignmentsController } from './transport-student-assignments.controller';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';

describe('TransportStudentAssignmentsController', () => {
  let controller: TransportStudentAssignmentsController;

  const mockTransportService = {
    assignStudentToRoute: jest.fn(),
    assignLearnerToTrip: jest.fn(),
    endTripAssignment: jest.fn(),
    removeStudentFromRoute: jest.fn(),
    findStudentAssignments: jest.fn(),
    getTransportStats: jest.fn(),
  };

  const mockReq = (
    overrides: Partial<{ tenant_id: string; sub: string }> = {},
  ) =>
    ({
      user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides },
    }) as unknown as Request;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TransportStudentAssignmentsController],
      providers: [
        { provide: TransportService, useValue: mockTransportService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get<TransportStudentAssignmentsController>(
      TransportStudentAssignmentsController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => expect(controller).toBeDefined());

  describe('assignStudent', () => {
    it('should call service with data and tenantId', () => {
      const data = { studentId: 's1', routeId: 'r1', stopId: 'rs1' } as any;
      controller.assignStudent(data, mockReq());
      expect(mockTransportService.assignStudentToRoute).toHaveBeenCalledWith(
        {
          ...data,
          tenantId: 'tenant-1',
        },
        'user-1',
      );
    });

    it('should use empty tenantId when user missing', () => {
      controller.assignStudent({ routeId: 'r1' } as any, {} as any);
      expect(mockTransportService.assignStudentToRoute).toHaveBeenCalledWith(
        expect.objectContaining({ tenantId: '' }),
        '',
      );
    });
  });

  describe('removeStudentAssignment', () => {
    it('should call service with id and tenant_id', () => {
      controller.removeStudentAssignment('sa1', mockReq());
      expect(mockTransportService.removeStudentFromRoute).toHaveBeenCalledWith(
        'sa1',
        'tenant-1',
        'user-1',
      );
    });
  });

  describe('findAssignments', () => {
    it('should call service with tenant_id and filters', () => {
      controller.findAssignments(mockReq(), 'r1', 's1', 'true');
      expect(mockTransportService.findStudentAssignments).toHaveBeenCalledWith(
        'tenant-1',
        { routeId: 'r1', studentId: 's1', active: true },
        'user-1',
      );
    });

    it('should parse active=false correctly', () => {
      controller.findAssignments(mockReq(), undefined, undefined, 'false');
      expect(mockTransportService.findStudentAssignments).toHaveBeenCalledWith(
        'tenant-1',
        { routeId: undefined, studentId: undefined, active: false },
        'user-1',
      );
    });

    it('should pass undefined for active when not specified', () => {
      controller.findAssignments(mockReq());
      expect(mockTransportService.findStudentAssignments).toHaveBeenCalledWith(
        'tenant-1',
        { routeId: undefined, studentId: undefined, active: undefined },
        'user-1',
      );
    });
  });

  describe('getStats', () => {
    it('should call service with tenant_id', () => {
      mockTransportService.getTransportStats.mockResolvedValue({
        totalVehicles: 10,
      });
      controller.getStats(mockReq());
      expect(mockTransportService.getTransportStats).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
    });

    it('should use empty tenantId when user missing', () => {
      controller.getStats({} as any);
      expect(mockTransportService.getTransportStats).toHaveBeenCalledWith(
        '',
        '',
      );
    });
  });

  describe('assignStudent (BPA-TRANSPORT trip assignment)', () => {
    it('routes a request with tripId to the serializable trip assignment', () => {
      mockTransportService.assignLearnerToTrip.mockReturnValue('assigned');
      const data = {
        studentId: 's1',
        tripId: 't1',
        consentRef: 'c1',
        intentId: 'i1',
      } as any;
      expect(controller.assignStudent(data, mockReq())).toBe('assigned');
      expect(mockTransportService.assignLearnerToTrip).toHaveBeenCalledWith(
        {
          tenantId: 'tenant-1',
          tripId: 't1',
          studentId: 's1',
          consentRef: 'c1',
          intentId: 'i1',
        },
        'user-1',
      );
      expect(mockTransportService.assignStudentToRoute).not.toHaveBeenCalled();
    });
  });

  describe('endTripAssignment (BPA-TRANSPORT seat lifecycle)', () => {
    it('ends the seat with the caller tenant and actor from the session', () => {
      mockTransportService.endTripAssignment.mockReturnValue('ended');
      expect(controller.endTripAssignment('seat-1', mockReq())).toBe('ended');
      expect(mockTransportService.endTripAssignment).toHaveBeenCalledWith(
        'seat-1',
        'tenant-1',
        'user-1',
      );
    });

    it('never takes the tenant or actor from the client when the session is empty', () => {
      controller.endTripAssignment('seat-1', {} as any);
      expect(mockTransportService.endTripAssignment).toHaveBeenCalledWith(
        'seat-1',
        '',
        '',
      );
    });
  });
});
