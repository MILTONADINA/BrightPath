import { Test, TestingModule } from '@nestjs/testing';
import { PrincipalController } from './principal.controller';
import { PrincipalService } from './principal.service';
import { PrincipalApprovalsService } from './principal-approvals.service';
import { PrincipalHodService } from './principal-hod.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('PrincipalController', () => {
  let controller: PrincipalController;

  const mockPrincipal = {
    resolveTenantId: jest.fn(),
    recipientCounts: jest.fn(),
    systemAlerts: jest.fn(),
  };
  const mockApprovals = {
    counts: jest.fn(),
    countsForUser: jest.fn(),
    assessmentsCount: jest.fn(),
    assessmentsCountForUser: jest.fn(),
    expensesCount: jest.fn(),
    leaveRequestsCount: jest.fn(),
    leaveRequestsCountForUser: jest.fn(),
  };
  const mockHod = {
    orphanedHods: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PrincipalController],
      providers: [
        { provide: PrincipalService, useValue: mockPrincipal },
        { provide: PrincipalApprovalsService, useValue: mockApprovals },
        { provide: PrincipalHodService, useValue: mockHod },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<PrincipalController>(PrincipalController);
    mockPrincipal.resolveTenantId.mockResolvedValue('tenant-1');
  });

  afterEach(() => jest.clearAllMocks());

  const organizationScope = {
    tenantWide: false,
    organizationIds: ['school-1'],
  };
  const req = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    organizationScope,
  } as never;

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('recipientCounts', () => {
    it('resolves tenant from JWT and returns counts', async () => {
      mockPrincipal.recipientCounts.mockResolvedValue({
        staff: 1,
        students: 2,
        parents: 3,
      });
      const result = await controller.recipientCounts(req, {});
      expect(mockPrincipal.resolveTenantId).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
      expect(mockPrincipal.recipientCounts).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual({ staff: 1, students: 2, parents: 3 });
    });

    it('handles a request with no user (?? fallback)', async () => {
      mockPrincipal.recipientCounts.mockResolvedValue({
        staff: 0,
        students: 0,
        parents: 0,
      });
      await controller.recipientCounts({} as never, {});
      expect(mockPrincipal.resolveTenantId).toHaveBeenCalledWith(
        undefined,
        undefined,
      );
    });
  });

  describe('approvalCounts', () => {
    it('returns aggregated counts', async () => {
      mockApprovals.countsForUser.mockResolvedValue({
        assessments: 1,
        expenses: 0,
        leaveRequests: 2,
      });
      const result = await controller.approvalCounts(req, {});
      expect(mockApprovals.countsForUser).toHaveBeenCalledWith('user-1');
      expect(result).toEqual({ assessments: 1, expenses: 0, leaveRequests: 2 });
    });

    it('handles a request with no user (?? fallback)', async () => {
      mockApprovals.countsForUser.mockResolvedValue({
        assessments: 0,
        expenses: 0,
        leaveRequests: 0,
      });
      await controller.approvalCounts({} as never, {});
      expect(mockApprovals.countsForUser).toHaveBeenCalledWith('');
    });
  });

  describe('assessmentsCount', () => {
    it('returns the assessment count', async () => {
      mockApprovals.assessmentsCountForUser.mockResolvedValue({ count: 4 });
      const result = await controller.assessmentsCount(req, {});
      expect(mockApprovals.assessmentsCountForUser).toHaveBeenCalledWith(
        'user-1',
      );
      expect(result).toEqual({ count: 4 });
    });

    it('handles a request with no user (?? fallback)', async () => {
      mockApprovals.assessmentsCountForUser.mockResolvedValue({ count: 0 });
      await controller.assessmentsCount({} as never, {});
      expect(mockApprovals.assessmentsCountForUser).toHaveBeenCalledWith('');
    });
  });

  describe('expensesCount', () => {
    it('returns the expense count', async () => {
      mockApprovals.expensesCount.mockReturnValue({ count: 0 });
      const result = await controller.expensesCount(req, {});
      expect(mockApprovals.expensesCount).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual({ count: 0 });
    });

    it('handles a request with no user (?? fallback)', async () => {
      mockApprovals.expensesCount.mockReturnValue({ count: 0 });
      await controller.expensesCount({} as never, {});
      expect(mockPrincipal.resolveTenantId).toHaveBeenCalledWith(
        undefined,
        undefined,
      );
    });
  });

  describe('leaveRequestsCount', () => {
    it('returns the leave-request count', async () => {
      mockApprovals.leaveRequestsCountForUser.mockResolvedValue({ count: 2 });
      const result = await controller.leaveRequestsCount(req, {});
      expect(mockApprovals.leaveRequestsCountForUser).toHaveBeenCalledWith(
        'user-1',
      );
      expect(result).toEqual({ count: 2 });
    });

    it('handles a request with no user (?? fallback)', async () => {
      mockApprovals.leaveRequestsCountForUser.mockResolvedValue({ count: 0 });
      await controller.leaveRequestsCount({} as never, {});
      expect(mockApprovals.leaveRequestsCountForUser).toHaveBeenCalledWith('');
    });
  });

  describe('systemAlerts', () => {
    it('returns the alerts list', async () => {
      mockPrincipal.systemAlerts.mockResolvedValue([]);
      const result = await controller.systemAlerts(req, {});
      expect(mockPrincipal.systemAlerts).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
      expect(result).toEqual([]);
    });

    it('handles a request with no user (?? fallback)', async () => {
      mockPrincipal.systemAlerts.mockResolvedValue([]);
      await controller.systemAlerts({} as never, {});
      expect(mockPrincipal.resolveTenantId).toHaveBeenCalledWith(
        undefined,
        undefined,
      );
    });
  });

  describe('orphanedHods', () => {
    it('returns the orphaned HODs list', async () => {
      const page = {
        items: [{ user_id: 'u1' }],
        total: 1,
        hasMore: false,
        nextCursor: null,
      };
      mockHod.orphanedHods.mockResolvedValue(page);
      const result = await controller.orphanedHods(req, {
        cursor: '00000000-0000-4000-8000-000000000012',
        limit: 25,
      });
      expect(mockHod.orphanedHods).toHaveBeenCalledWith(
        'tenant-1',
        organizationScope,
        {
          cursor: '00000000-0000-4000-8000-000000000012',
          limit: 25,
        },
      );
      expect(result).toEqual(page);
    });

    it('handles a request with no user (?? fallback)', async () => {
      mockHod.orphanedHods.mockResolvedValue([]);
      await controller.orphanedHods({} as never, {});
      expect(mockPrincipal.resolveTenantId).toHaveBeenCalledWith(
        undefined,
        undefined,
      );
    });
  });
});
