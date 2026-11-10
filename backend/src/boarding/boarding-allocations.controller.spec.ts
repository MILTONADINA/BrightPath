import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { BoardingAllocationsController } from './boarding-allocations.controller';
import { BoardingService } from './boarding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY } from '../auth/roles.decorator';
import { Request } from 'express';

describe('BoardingAllocationsController', () => {
  let controller: BoardingAllocationsController;
  const schoolAScope = {
    tenantWide: false,
    organizationIds: ['school-a'],
  };
  const emptyScope = { tenantWide: false, organizationIds: [] };

  const mockBoardingService = {
    allocateBed: jest.fn(),
    endBedAllocation: jest.fn(),
    findBedAllocations: jest.fn(),
    transitionAllocationStatus: jest.fn(),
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
      controllers: [BoardingAllocationsController],
      providers: [{ provide: BoardingService, useValue: mockBoardingService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get<BoardingAllocationsController>(
      BoardingAllocationsController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => expect(controller).toBeDefined());

  it('should allow WARDEN and MATRON to allocate beds (matches the approve path)', () => {
    const roles = new Reflector().get<string[]>(
      ROLES_KEY,
      BoardingAllocationsController.prototype.allocateBed,
    );
    expect(roles).toEqual(
      expect.arrayContaining(['admin', 'principal', 'warden', 'matron']),
    );
  });

  describe('allocateBed', () => {
    it('should call service with parsed startDate and tenantId', () => {
      const data = {
        student_id: 's1',
        room_id: 'r1',
        bed_number: 'B1',
        startDate: '2024-01-15',
      } as any;
      controller.allocateBed(data, mockReq());
      expect(mockBoardingService.allocateBed).toHaveBeenCalledWith({
        ...data,
        startDate: new Date('2024-01-15'),
        tenantId: 'tenant-1',
        // FR-012: the actor is passed so the placement records allocated_by.
        actorId: 'user-1',
        organizationScope: schoolAScope,
      });
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      const data = {
        student_id: 's1',
        room_id: 'r1',
        bed_number: 'B1',
        startDate: '2024-01-15',
      } as any;
      await expect(
        (async () =>
          controller.allocateBed(data, {
            user: { tenant_id: '' },
            organizationScope: emptyScope,
          } as never))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('endAllocation', () => {
    it('should call service with id, tenant_id, and parsed endDate', () => {
      controller.endAllocation(
        'a1',
        { endDate: '2024-06-30' } as any,
        mockReq(),
      );
      expect(mockBoardingService.endBedAllocation).toHaveBeenCalledWith(
        'a1',
        'tenant-1',
        new Date('2024-06-30'),
        schoolAScope,
      );
    });
  });

  describe('updateAllocationStatus', () => {
    it('should call service with id, tenant_id, and target status', () => {
      controller.updateAllocationStatus(
        'a1',
        { status: 'active' } as any,
        mockReq(),
      );
      expect(
        mockBoardingService.transitionAllocationStatus,
      ).toHaveBeenCalledWith('a1', 'tenant-1', 'active', schoolAScope);
    });

    it('should pass rejected status through', () => {
      controller.updateAllocationStatus(
        'a1',
        { status: 'rejected' } as any,
        mockReq(),
      );
      expect(
        mockBoardingService.transitionAllocationStatus,
      ).toHaveBeenCalledWith('a1', 'tenant-1', 'rejected', schoolAScope);
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      await expect(
        (async () =>
          controller.updateAllocationStatus(
            'a1',
            { status: 'active' } as never,
            {} as never,
          ))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('findAllocations', () => {
    it('should call service with tenant_id and all filters', () => {
      controller.findAllocations(mockReq(), 'r1', 's1', 'active', 'ada', 50);
      expect(mockBoardingService.findBedAllocations).toHaveBeenCalledWith(
        'tenant-1',
        {
          roomId: 'r1',
          studentId: 's1',
          status: 'active',
          search: 'ada',
          limit: 50,
          after: undefined,
        },
        schoolAScope,
      );
    });

    it('should pass undefined filters when not provided', () => {
      controller.findAllocations(mockReq());
      expect(mockBoardingService.findBedAllocations).toHaveBeenCalledWith(
        'tenant-1',
        {
          roomId: undefined,
          studentId: undefined,
          status: undefined,
          search: undefined,
          limit: undefined,
          after: undefined,
        },
        schoolAScope,
      );
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      await expect(
        (async () => controller.findAllocations({} as never))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });
});
