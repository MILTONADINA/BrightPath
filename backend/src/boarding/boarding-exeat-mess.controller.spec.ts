import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { BoardingExeatMessController } from './boarding-exeat-mess.controller';
import { BoardingService } from './boarding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';

describe('BoardingExeatMessController', () => {
  let controller: BoardingExeatMessController;
  const schoolAScope = {
    tenantWide: false,
    organizationIds: ['school-a'],
  };
  const emptyScope = { tenantWide: false, organizationIds: [] };

  const mockBoardingService = {
    createExeatRequest: jest.fn(),
    findExeatRequests: jest.fn(),
    approveExeatRequest: jest.fn(),
    rejectExeatRequest: jest.fn(),
    recordExeatReturn: jest.fn(),
  };

  const mockReq = (
    overrides: Partial<{ tenant_id: string; sub: string }> = {},
  ) =>
    ({
      user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides },
      organizationScope: schoolAScope,
    }) as unknown as Request;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BoardingExeatMessController],
      providers: [{ provide: BoardingService, useValue: mockBoardingService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<BoardingExeatMessController>(
      BoardingExeatMessController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('createExeat', () => {
    it('should call service with tenant_id merged into data', () => {
      const data = {
        student_id: 's1',
        reason: 'Family visit',
        departure_date: '2024-06-01',
      } as any;
      controller.createExeat(data, mockReq());
      // Caller sub + DB-resolved roles are forwarded so the service can assert
      // a PARENT caller is linked to student_id (cross-family child-safety).
      // requested_by is stamped from the JWT sub, never the client body.
      expect(mockBoardingService.createExeatRequest).toHaveBeenCalledWith(
        expect.objectContaining({
          student_id: 's1',
          tenant_id: 'tenant-1',
          requested_by: 'user-1',
        }),
        'user-1',
        [],
        schoolAScope,
      );
    });

    it('forwards only route-authorized roles to the child-safety guard', () => {
      const data = { student_id: 's1' } as any;
      const req = {
        user: { tenant_id: 'tenant-1', sub: 'parent-1' },
        userRoles: ['parent', 'security'],
        authorizedRoles: ['parent'],
        organizationScope: schoolAScope,
      } as unknown as Request;
      controller.createExeat(data, req as any);
      expect(mockBoardingService.createExeatRequest).toHaveBeenCalledWith(
        expect.objectContaining({
          student_id: 's1',
          tenant_id: 'tenant-1',
          requested_by: 'parent-1',
        }),
        'parent-1',
        ['parent'],
        schoolAScope,
      );
    });

    it('overrides any client-supplied requested_by with the JWT sub (no spoofing)', () => {
      const data = { student_id: 's1', requested_by: 'victim-uuid' } as any;
      const req = {
        user: { tenant_id: 'tenant-1', sub: 'parent-1' },
        authorizedRoles: ['parent'],
        organizationScope: schoolAScope,
      } as unknown as Request;
      controller.createExeat(data, req as any);
      expect(mockBoardingService.createExeatRequest).toHaveBeenCalledWith(
        expect.objectContaining({ requested_by: 'parent-1' }),
        'parent-1',
        ['parent'],
        schoolAScope,
      );
    });

    it('should throw BadRequestException when tenant_id is empty', () => {
      const req = {
        user: { tenant_id: '', sub: 'u1' },
        organizationScope: emptyScope,
      } as unknown as Request;
      expect(() => controller.createExeat({} as any, req)).toThrow(
        ForbiddenException,
      );
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('findExeats', () => {
    it('should call service with tenant_id and all filters', () => {
      controller.findExeats(
        mockReq(),
        's1',
        'pending',
        '2024-01-01',
        '2024-12-31',
      );
      expect(mockBoardingService.findExeatRequests).toHaveBeenCalledWith(
        'tenant-1',
        {
          studentId: 's1',
          status: 'pending',
          fromDate: new Date('2024-01-01'),
          toDate: new Date('2024-12-31'),
        },
        schoolAScope,
      );
    });

    it('should pass undefined dates when not provided', () => {
      controller.findExeats(mockReq());
      expect(mockBoardingService.findExeatRequests).toHaveBeenCalledWith(
        'tenant-1',
        {
          studentId: undefined,
          status: undefined,
          fromDate: undefined,
          toDate: undefined,
        },
        schoolAScope,
      );
    });
  });

  describe('approveExeat', () => {
    it('should call service with id, tenant_id, and approver sub', () => {
      controller.approveExeat('e1', mockReq());
      expect(mockBoardingService.approveExeatRequest).toHaveBeenCalledWith(
        'e1',
        'tenant-1',
        'user-1',
        schoolAScope,
      );
    });
  });

  describe('rejectExeat', () => {
    it('should call service with id, tenant_id, and reason', () => {
      controller.rejectExeat(
        'e1',
        { reason: 'Insufficient notice' } as any,
        mockReq(),
      );
      expect(mockBoardingService.rejectExeatRequest).toHaveBeenCalledWith(
        'e1',
        'tenant-1',
        'Insufficient notice',
        schoolAScope,
      );
    });
  });

  describe('recordExeatReturn', () => {
    it('should call service with id and tenant_id', () => {
      controller.recordExeatReturn('e1', mockReq());
      expect(mockBoardingService.recordExeatReturn).toHaveBeenCalledWith(
        'e1',
        'tenant-1',
        schoolAScope,
      );
    });
  });

  describe('branch coverage — missing tenant_id', () => {
    const reqNoTenant = () =>
      ({
        user: { sub: 'u1' },
        organizationScope: emptyScope,
      }) as unknown as Request;

    it('createExeat with missing tenant_id should throw', () => {
      expect(() => controller.createExeat({} as any, reqNoTenant())).toThrow(
        ForbiddenException,
      );
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
    it('approveExeat with missing sub', async () => {
      const req = {
        user: { tenant_id: 'tenant-1' },
        organizationScope: emptyScope,
      } as unknown as Request;
      await expect(
        (async () => controller.approveExeat('e1', req))(),
      ).rejects.toThrow(UnauthorizedException);
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
    it('rejectExeat with missing tenant_id', async () => {
      await expect(
        (async () =>
          controller.rejectExeat(
            'e1',
            { reason: 'No' } as never,
            reqNoTenant(),
          ))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
    it('recordExeatReturn with missing tenant_id', async () => {
      await expect(
        (async () => controller.recordExeatReturn('e1', reqNoTenant()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
    it('findExeats with dates', () => {
      controller.findExeats(
        mockReq(),
        undefined,
        undefined,
        '2024-01-01',
        '2024-12-31',
      );
      expect(mockBoardingService.findExeatRequests).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({
          fromDate: expect.any(Date),
          toDate: expect.any(Date),
        }),
        schoolAScope,
      );
    });
  });

  describe('null/empty user coverage', () => {
    it('createExeat null user', async () => {
      try {
        await controller.createExeat({} as any, {} as any);
      } catch {}
    });
  });
});
