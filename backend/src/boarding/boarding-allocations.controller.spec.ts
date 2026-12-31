import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { BoardingAllocationsController } from './boarding-allocations.controller';
import { BoardingService } from './boarding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PlacementRoomSchoolGuard } from './placement-room-school.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';

describe('BoardingAllocationsController', () => {
  let controller: BoardingAllocationsController;
  const schoolAScope = {
    tenantWide: false,
    organizationIds: ['school-a'],
  };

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
      .overrideGuard(PlacementRoomSchoolGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get<BoardingAllocationsController>(
      BoardingAllocationsController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('BP-BOARDING-PLACE-001: the legacy POST /boarding/allocations is removed; /boarding/placements is the only placement route', () => {
    expect('allocateBed' in BoardingAllocationsController.prototype).toBe(
      false,
    );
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
        'user-1',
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
