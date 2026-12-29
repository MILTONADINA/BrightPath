import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { BoardingPlacementsController } from './boarding-placements.controller';
import { BoardingService } from './boarding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PlacementRoomSchoolGuard } from './placement-room-school.guard';
import { ROLES_KEY } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { Request } from 'express';

describe('US-06.2 placements contract (BP-BOARDING-PLACE-001)', () => {
  let controller: BoardingPlacementsController;
  const schoolAScope = { tenantWide: false, organizationIds: ['school-a'] };

  const mockBoardingService = {
    allocateBed: jest.fn(),
    endBedAllocation: jest.fn(),
  };

  const mockReq = (tenantId = 'tenant-1') =>
    ({
      user: { tenant_id: tenantId, sub: 'user-1' },
      organizationScope: schoolAScope,
    }) as unknown as Request;

  const placementBody = {
    learner_id: '6f1c2b1e-0000-4000-8000-000000000001',
    room_id: '6f1c2b1e-0000-4000-8000-000000000002',
    bed_number: 'B2',
    start_date: '2026-01-15',
    reason: 'Lives too far for day travel',
    review_note: 'Reviewed by the house matron',
    intent_id: '6f1c2b1e-0000-4000-8000-000000000003',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BoardingPlacementsController],
      providers: [{ provide: BoardingService, useValue: mockBoardingService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(PlacementRoomSchoolGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get<BoardingPlacementsController>(
      BoardingPlacementsController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('POST placements passes the reviewed placement to the allocation write with tenant, actor and scope', () => {
    controller.placeLearner(placementBody as never, mockReq());
    expect(mockBoardingService.allocateBed).toHaveBeenCalledWith({
      studentId: placementBody.learner_id,
      roomId: placementBody.room_id,
      bedNumber: 'B2',
      startDate: new Date('2026-01-15'),
      placementReason: 'Lives too far for day travel',
      safeguardingReviewNote: 'Reviewed by the house matron',
      intentId: placementBody.intent_id,
      tenantId: 'tenant-1',
      actorId: 'user-1',
      organizationScope: schoolAScope,
    });
  });

  it('POST placements refuses with 403 and runs no write when the JWT has no tenant', () => {
    expect(() =>
      controller.placeLearner(placementBody as never, mockReq('')),
    ).toThrow(ForbiddenException);
    expect(mockBoardingService.allocateBed).not.toHaveBeenCalled();
  });

  it('POST placements carries no role list: BOARDING_PLACE for the dormitory is the authority (BP-BOARDING-PLACE-001)', () => {
    const roles = new Reflector().get<string[]>(
      ROLES_KEY,
      BoardingPlacementsController.prototype.placeLearner,
    );
    const skipped = new Reflector().get<boolean>(
      SKIP_ROLES_KEY,
      BoardingPlacementsController.prototype.placeLearner,
    );
    expect(roles).toBeUndefined();
    expect(skipped).toBe(true);
  });

  it('POST placements/:id/end ends the placement and keeps its history', () => {
    controller.endPlacement(
      '6f1c2b1e-0000-4000-8000-000000000004',
      { end_date: '2026-06-30' },
      mockReq(),
    );
    expect(mockBoardingService.endBedAllocation).toHaveBeenCalledWith(
      '6f1c2b1e-0000-4000-8000-000000000004',
      'tenant-1',
      new Date('2026-06-30'),
      schoolAScope,
      'user-1',
    );
  });
});
