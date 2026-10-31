import { AssignmentActiveFilter } from './dto/transport.dto';
import { transportRequest } from '../../test/fixtures/transport-request';
import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { TransportStudentAssignmentsController } from './transport-student-assignments.controller';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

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
    transportRequest({
      user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides },
    });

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

    it('refuses a missing tenant on the route branch with 403, never an empty tenant', () => {
      expect(() =>
        controller.assignStudent(
          { studentId: 's1', routeId: 'r1' },
          transportRequest(),
        ),
      ).toThrow(ForbiddenException);
      expect(mockTransportService.assignStudentToRoute).not.toHaveBeenCalled();
    });

    it.each([
      ['route', { studentId: 's1', routeId: 'r1' }],
      [
        'trip',
        { studentId: 's1', tripId: 't1', consentRef: 'c1', intentId: 'i1' },
      ],
    ])(
      'refuses a caller with no subject on the %s branch with 401, never an empty actor',
      (_branch, data) => {
        const req = transportRequest({
          user: { tenant_id: 'tenant-1', sub: '' },
        });
        expect(() => controller.assignStudent(data, req)).toThrow(
          UnauthorizedException,
        );
        expect(
          mockTransportService.assignStudentToRoute,
        ).not.toHaveBeenCalled();
        expect(mockTransportService.assignLearnerToTrip).not.toHaveBeenCalled();
      },
    );
  });

  describe('assignStudent trip branch', () => {
    const tripData = {
      studentId: 's1',
      tripId: 't1',
      consentRef: 'c1',
      intentId: 'i1',
    };

    it.each([
      ['no user', {}],
      ['no tenant_id', { user: { sub: 'user-1' } }],
    ])('refuses 403 before any service call with %s', (_l, req) => {
      expect(() =>
        controller.assignStudent(tripData, transportRequest(req)),
      ).toThrow(ForbiddenException);
      expect(mockTransportService.assignLearnerToTrip).not.toHaveBeenCalled();
    });

    it('answers 400 when consentRef or intentId is absent, never forwarding undefined', () => {
      expect(() =>
        controller.assignStudent(
          { studentId: 's1', tripId: 't1', intentId: 'i1' },
          mockReq(),
        ),
      ).toThrow(BadRequestException);
      expect(mockTransportService.assignLearnerToTrip).not.toHaveBeenCalled();
    });

    it('answers 400 when neither tripId nor routeId is given', () => {
      expect(() =>
        controller.assignStudent({ studentId: 's1' }, mockReq()),
      ).toThrow(BadRequestException);
      expect(mockTransportService.assignStudentToRoute).not.toHaveBeenCalled();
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
    it('should call service with tenant_id, filters and the page', () => {
      controller.findAssignments(mockReq(), {
        routeId: 'r1',
        studentId: 's1',
        active: AssignmentActiveFilter.TRUE,
        page: 2,
        limit: 10,
      });
      expect(mockTransportService.findStudentAssignments).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        {
          routeId: 'r1',
          studentId: 's1',
          active: true,
          page: 2,
          limit: 10,
        },
      );
    });

    it('should parse active=false correctly', () => {
      controller.findAssignments(mockReq(), {
        active: AssignmentActiveFilter.FALSE,
      });
      expect(mockTransportService.findStudentAssignments).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        expect.objectContaining({ active: false }),
      );
    });

    it('should pass undefined for active when not specified', () => {
      controller.findAssignments(mockReq(), {});
      expect(mockTransportService.findStudentAssignments).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        expect.objectContaining({ active: undefined }),
      );
    });

    it('refuses 403 before any service call when the session has no tenant', () => {
      expect(() => controller.findAssignments(transportRequest(), {})).toThrow(
        ForbiddenException,
      );
      expect(
        mockTransportService.findStudentAssignments,
      ).not.toHaveBeenCalled();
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

    it('refuses 403 with no service call when the user is missing', () => {
      jest.clearAllMocks();
      expect(() => controller.getStats(transportRequest())).toThrow(
        ForbiddenException,
      );
      expect(mockTransportService.getTransportStats).not.toHaveBeenCalled();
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
      };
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

    it.each([['empty subject', { user: { tenant_id: 'tenant-1', sub: '' } }]])(
      'refuses 401 and never ends the seat with an empty actor when the session has %s',
      (_label, req) => {
        expect(() =>
          controller.endTripAssignment('seat-1', transportRequest(req)),
        ).toThrow(UnauthorizedException);
        expect(mockTransportService.endTripAssignment).not.toHaveBeenCalled();
      },
    );

    it.each([
      ['no user', {}],
      ['no tenant_id', { user: { sub: 'user-1' } }],
      ['empty tenant_id', { user: { sub: 'user-1', tenant_id: '' } }],
    ])(
      'refuses 403 before any service call when the session has %s',
      (_label, req) => {
        expect(() =>
          controller.endTripAssignment('seat-1', transportRequest(req)),
        ).toThrow(ForbiddenException);
        expect(mockTransportService.endTripAssignment).not.toHaveBeenCalled();
      },
    );
  });
});
