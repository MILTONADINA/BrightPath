import { Test, TestingModule } from '@nestjs/testing';
import { PATH_METADATA } from '@nestjs/common/constants';
import { Request } from 'express';
import { BoardingLeaveReviewController } from './boarding-leave-review.controller';
import { BoardingExeatService } from './boarding-exeat.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { BOARDING_WELFARE_MANAGE_ROLES } from './boarding-welfare.access';

/**
 * BP-BOARDING-LEAVE-APPROVE-001 (US-06.5 / FR-005): appeal and correction are
 * served on /boarding/leave-decisions/{id}/... (spec API table, no /exeats
 * alias) and each passes the actor, base_version and intent to the service.
 */
describe('BoardingLeaveReviewController (BP-BOARDING-LEAVE-APPROVE-001)', () => {
  let controller: BoardingLeaveReviewController;
  const schoolAScope = { tenantWide: false, organizationIds: ['school-a'] };
  const INTENT = 'intent-appeal-route-01';

  const mockExeat = { reviewLeaveDecision: jest.fn() };

  const mockReq = (sub = 'user-2') =>
    ({
      user: { tenant_id: 'tenant-1', sub },
      organizationScope: schoolAScope,
    }) as unknown as Request;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BoardingLeaveReviewController],
      providers: [{ provide: BoardingExeatService, useValue: mockExeat }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(BoardingLeaveReviewController);
  });

  afterEach(() => jest.clearAllMocks());

  it('BP-BOARDING-LEAVE-APPROVE-AC-001: appeal is served on /leave-decisions/:id/appeal and passes actor, base_version and intent', () => {
    expect(
      Reflect.getMetadata(PATH_METADATA, controller.appealLeaveDecision),
    ).toBe('leave-decisions/:id/appeal');

    controller.appealLeaveDecision(
      'e1',
      { reason: 'Notice given', base_version: 1, intent_id: INTENT },
      mockReq(),
    );

    expect(mockExeat.reviewLeaveDecision).toHaveBeenCalledWith(
      {
        id: 'e1',
        tenantId: 'tenant-1',
        actorId: 'user-2',
        kind: 'APPEAL',
        reason: 'Notice given',
        baseVersion: 1,
        intentId: INTENT,
      },
      schoolAScope,
    );
  });

  it('BP-BOARDING-LEAVE-APPROVE-AC-001: correction is served on /leave-decisions/:id/correction with kind CORRECTION', () => {
    expect(
      Reflect.getMetadata(PATH_METADATA, controller.correctLeaveDecision),
    ).toBe('leave-decisions/:id/correction');

    controller.correctLeaveDecision(
      'e1',
      { reason: 'Wrong leave', base_version: 2, intent_id: INTENT },
      mockReq(),
    );

    expect(mockExeat.reviewLeaveDecision).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'CORRECTION', baseVersion: 2 }),
      schoolAScope,
    );
  });

  it('BP-BOARDING-LEAVE-APPROVE-AC-001: a missing actor is refused before any write', () => {
    const req = {
      user: { tenant_id: 'tenant-1' },
      organizationScope: schoolAScope,
    } as unknown as Request;

    expect(() =>
      controller.appealLeaveDecision(
        'e1',
        { reason: 'Notice', base_version: 1, intent_id: INTENT },
        req,
      ),
    ).toThrow();
    expect(mockExeat.reviewLeaveDecision).not.toHaveBeenCalled();
  });

  it('BP-BOARDING-LEAVE-APPROVE-AC-001: appeal and correction are restricted to the manage roles, so a parent cannot appeal leave', () => {
    for (const route of [
      controller.appealLeaveDecision,
      controller.correctLeaveDecision,
    ]) {
      const roles = Reflect.getMetadata(ROLES_KEY, route) as string[];
      expect(roles).toEqual([...BOARDING_WELFARE_MANAGE_ROLES]);
      expect(roles).not.toContain(UserRole.PARENT);
    }
  });
});
