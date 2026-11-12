import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Request } from 'express';
import { BoardingExeatReviewController } from './boarding-exeat-review.controller';
import { BoardingExeatService } from './boarding-exeat.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { BOARDING_WELFARE_MANAGE_ROLES } from './boarding-welfare.access';

describe('BoardingExeatReviewController', () => {
  let controller: BoardingExeatReviewController;
  const schoolAScope = { tenantWide: false, organizationIds: ['school-a'] };
  const emptyScope = { tenantWide: false, organizationIds: [] };
  const DECIDE_INTENT_ID = 'intent-decide-leave-10';
  const CUSTODY_SNAPSHOT_REF = 'a'.repeat(64);

  const mockExeat = {
    approveExeatRequest: jest.fn(),
    rejectExeatRequest: jest.fn(),
    recordCustodyReview: jest.fn(),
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
      controllers: [BoardingExeatReviewController],
      providers: [{ provide: BoardingExeatService, useValue: mockExeat }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(BoardingExeatReviewController);
  });

  afterEach(() => jest.clearAllMocks());

  describe('decideLeave (POST /boarding/leave-requests/:id/decision)', () => {
    it('BP-BOARDING-LEAVE-APPROVE-001: APPROVE calls the service with id, tenant_id, and approver sub', () => {
      controller.decideLeave(
        'e1',
        {
          decision: 'APPROVE',
          intent_id: DECIDE_INTENT_ID,
          custody_snapshot_ref: CUSTODY_SNAPSHOT_REF,
        },
        mockReq(),
      );
      expect(mockExeat.approveExeatRequest).toHaveBeenCalledWith(
        'e1',
        'tenant-1',
        'user-1',
        schoolAScope,
        {
          intentId: DECIDE_INTENT_ID,
          custodySnapshotRef: CUSTODY_SNAPSHOT_REF,
        },
      );
    });

    it('approveExeat with missing sub throws Unauthorized and calls nothing', async () => {
      const req = {
        user: { tenant_id: 'tenant-1' },
        organizationScope: emptyScope,
      } as unknown as Request;
      await expect(
        (async () =>
          controller.decideLeave(
            'e1',
            {
              decision: 'APPROVE',
              intent_id: DECIDE_INTENT_ID,
              custody_snapshot_ref: CUSTODY_SNAPSHOT_REF,
            },
            req,
          ))(),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockExeat.approveExeatRequest).not.toHaveBeenCalled();
    });
  });

  describe('decideLeave REJECT', () => {
    it('BP-BOARDING-LEAVE-APPROVE-001: REJECT calls the service with id, tenant_id, and reason', () => {
      controller.decideLeave(
        'e1',
        {
          decision: 'REJECT',
          reason: 'Insufficient notice',
          intent_id: DECIDE_INTENT_ID,
        },
        mockReq(),
      );
      expect(mockExeat.rejectExeatRequest).toHaveBeenCalledWith(
        'e1',
        'tenant-1',
        'user-1',
        'Insufficient notice',
        schoolAScope,
        { intentId: DECIDE_INTENT_ID, custodySnapshotRef: null },
      );
    });

    it('decideLeave REJECT with missing tenant_id throws Forbidden and calls nothing', async () => {
      const req = {
        user: { sub: 'u1' },
        organizationScope: emptyScope,
      } as unknown as Request;
      await expect(
        (async () =>
          controller.decideLeave(
            'e1',
            { decision: 'REJECT', reason: 'No', intent_id: DECIDE_INTENT_ID },
            req,
          ))(),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExeat.rejectExeatRequest).not.toHaveBeenCalled();
    });
  });

  describe('BP-BOARDING-LEAVE-APPROVE-AC-001 routes', () => {
    it('BP-BOARDING-LEAVE-APPROVE-AC-001: custody review passes the reviewer reason to the service', () => {
      controller.recordCustodyReview(
        'e1',
        { reason: 'Guardian dispute closed' },
        mockReq(),
      );
      expect(mockExeat.recordCustodyReview).toHaveBeenCalledWith(
        'e1',
        'tenant-1',
        'Guardian dispute closed',
        schoolAScope,
      );
    });

    it('BP-BOARDING-LEAVE-APPROVE-AC-001: leave decisions are restricted to the manage roles, so a parent cannot grant or appeal leave', () => {
      const routes = [controller.decideLeave, controller.recordCustodyReview];
      for (const route of routes) {
        const roles = Reflect.getMetadata(ROLES_KEY, route) as string[];
        expect(roles).toEqual([...BOARDING_WELFARE_MANAGE_ROLES]);
        expect(roles).not.toContain(UserRole.PARENT);
      }
    });
  });
});
