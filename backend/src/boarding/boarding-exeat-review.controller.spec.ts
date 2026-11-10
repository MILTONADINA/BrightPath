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

  const mockExeat = {
    approveExeatRequest: jest.fn(),
    rejectExeatRequest: jest.fn(),
    recordCustodyReview: jest.fn(),
    appealRejectedExeat: jest.fn(),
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

  describe('approveExeat', () => {
    it('should call service with id, tenant_id, and approver sub', () => {
      controller.approveExeat('e1', mockReq());
      expect(mockExeat.approveExeatRequest).toHaveBeenCalledWith(
        'e1',
        'tenant-1',
        'user-1',
        schoolAScope,
      );
    });

    it('approveExeat with missing sub throws Unauthorized and calls nothing', async () => {
      const req = {
        user: { tenant_id: 'tenant-1' },
        organizationScope: emptyScope,
      } as unknown as Request;
      await expect(
        (async () => controller.approveExeat('e1', req))(),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockExeat.approveExeatRequest).not.toHaveBeenCalled();
    });
  });

  describe('rejectExeat', () => {
    it('should call service with id, tenant_id, and reason', () => {
      controller.rejectExeat(
        'e1',
        { reason: 'Insufficient notice' } as never,
        mockReq(),
      );
      expect(mockExeat.rejectExeatRequest).toHaveBeenCalledWith(
        'e1',
        'tenant-1',
        'Insufficient notice',
        schoolAScope,
      );
    });

    it('rejectExeat with missing tenant_id throws Forbidden and calls nothing', async () => {
      const req = {
        user: { sub: 'u1' },
        organizationScope: emptyScope,
      } as unknown as Request;
      await expect(
        (async () =>
          controller.rejectExeat('e1', { reason: 'No' } as never, req))(),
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

    it('BP-BOARDING-LEAVE-APPROVE-AC-001: appeal passes the appeal reason to the service', () => {
      controller.appealExeat('e1', { reason: 'Notice given' }, mockReq());
      expect(mockExeat.appealRejectedExeat).toHaveBeenCalledWith(
        'e1',
        'tenant-1',
        'Notice given',
        schoolAScope,
      );
    });

    it('BP-BOARDING-LEAVE-APPROVE-AC-001: leave decisions are restricted to the manage roles, so a parent cannot grant or appeal leave', () => {
      const routes = [
        controller.approveExeat,
        controller.rejectExeat,
        controller.recordCustodyReview,
        controller.appealExeat,
      ];
      for (const route of routes) {
        const roles = Reflect.getMetadata(ROLES_KEY, route) as string[];
        expect(roles).toEqual([...BOARDING_WELFARE_MANAGE_ROLES]);
        expect(roles).not.toContain(UserRole.PARENT);
      }
    });
  });
});
