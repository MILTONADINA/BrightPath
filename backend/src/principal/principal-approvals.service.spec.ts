import { Test, TestingModule } from '@nestjs/testing';
import { PrincipalApprovalsService } from './principal-approvals.service';
import { PrismaService } from '../prisma/prisma.service';
import { WorkLeaveException } from '../staff/dto/work-and-leave.dto';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service';

describe('PrincipalApprovalsService', () => {
  let service: PrincipalApprovalsService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn(), findFirst: jest.fn() },
    $queryRaw: jest.fn(),
    assessments: { count: jest.fn() },
    staff_leave_requests: { count: jest.fn() },
  };

  const mockFlags = { isEnabled: jest.fn() };

  beforeEach(async () => {
    mockFlags.isEnabled.mockResolvedValue(true);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PrincipalApprovalsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: FeatureFlagsService, useValue: mockFlags },
      ],
    }).compile();
    service = module.get<PrincipalApprovalsService>(PrincipalApprovalsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('resolveTenantId', () => {
    it('returns the JWT tenant id when present', async () => {
      expect(await service.resolveTenantId('t-1', 'u-1')).toBe('t-1');
    });

    it('returns empty string when no tenant and no user', async () => {
      expect(await service.resolveTenantId(undefined, undefined)).toBe('');
    });

    it('looks up profile tenant when only userId given', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-2' });
      expect(await service.resolveTenantId(undefined, 'u-1')).toBe('t-2');
    });

    it('returns empty string when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);
      expect(await service.resolveTenantId(undefined, 'u-1')).toBe('');
    });
  });

  describe('assessmentsCount', () => {
    it('returns 0 when tenant is empty', async () => {
      expect(await service.assessmentsCount('')).toEqual({ count: 0 });
      expect(mockPrisma.assessments.count).not.toHaveBeenCalled();
    });

    it('counts unpublished pending/submitted assessments', async () => {
      mockPrisma.assessments.count.mockResolvedValue(4);
      expect(await service.assessmentsCount('t-1')).toEqual({ count: 4 });
      expect(mockPrisma.assessments.count).toHaveBeenCalledWith({
        where: {
          tenant_id: 't-1',
          is_published: false,
          status: { in: ['pending', 'submitted'] },
        },
      });
    });
  });

  describe('expensesCount', () => {
    it('returns 0 when tenant is empty', async () => {
      await expect(service.expensesCount('')).resolves.toEqual({ count: 0 });
    });

    it('counts the real tenant-scoped applied expense table', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ count: 4 }]);
      await expect(service.expensesCount('t-1')).resolves.toEqual({ count: 4 });
      const sql = mockPrisma.$queryRaw.mock.calls[0][0] as {
        strings: string[];
        values: unknown[];
      };
      expect(sql.strings.join(' ')).toContain('public.expense_approvals');
      expect(sql.strings.join(' ')).toContain("status = 'pending'");
      expect(sql.values).toEqual(['t-1']);
    });
  });

  describe('leaveRequestsCount', () => {
    it('returns 0 when tenant is empty', async () => {
      expect(await service.leaveRequestsCount('', ['o-1'])).toEqual({
        count: 0,
      });
      expect(mockPrisma.staff_leave_requests.count).not.toHaveBeenCalled();
    });

    it('counts pending leave requests', async () => {
      mockPrisma.staff_leave_requests.count.mockResolvedValue(2);
      expect(await service.leaveRequestsCount('t-1', ['o-1'])).toEqual({
        count: 2,
      });
      expect(mockPrisma.staff_leave_requests.count).toHaveBeenCalledWith({
        where: {
          tenant_id: 't-1',
          organization_id: { in: ['o-1'] },
          status: 'pending',
        },
      });
    });

    it('counts nothing when the caller manages no leaf', async () => {
      expect(await service.leaveRequestsCount('t-1', [])).toEqual({
        count: 0,
      });
      expect(mockPrisma.staff_leave_requests.count).not.toHaveBeenCalled();
    });
  });

  describe('counts', () => {
    it('returns zeros when tenant is empty', async () => {
      expect(await service.counts('', null, [])).toEqual({
        assessments: 0,
        expenses: 0,
        leaveRequests: 0,
      });
    });

    it('aggregates assessment, expense and leave counts', async () => {
      mockPrisma.assessments.count.mockResolvedValue(3);
      mockPrisma.staff_leave_requests.count.mockResolvedValue(5);
      mockPrisma.$queryRaw.mockResolvedValue([{ count: 2 }]);
      expect(await service.counts('t-1', null, ['o-1'])).toEqual({
        assessments: 3,
        expenses: 2,
        leaveRequests: 5,
      });
    });
  });

  describe('caller-scoped counts', () => {
    it('counts only the principal’s server-bound organization', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-two-school-tag',
        organization_id: 'school-a-tag',
        school_id: null,
      });
      mockPrisma.user_roles.findFirst.mockResolvedValue(null);
      mockPrisma.user_roles.findMany.mockResolvedValue([
        { organization_id: 'school-a-tag', role: 'hod' },
      ]);
      mockPrisma.assessments.count.mockResolvedValue(2);
      mockPrisma.staff_leave_requests.count.mockResolvedValue(3);
      mockPrisma.$queryRaw.mockResolvedValue([{ count: 1 }]);

      await expect(service.countsForUser('principal-a-tag')).resolves.toEqual({
        assessments: 2,
        expenses: 0,
        leaveRequests: 3,
      });
      expect(mockPrisma.assessments.count).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-two-school-tag',
          classes: {
            is: { organization_id: { in: ['school-a-tag'] } },
          },
          is_published: false,
          status: { in: ['pending', 'submitted'] },
        },
      });
      expect(mockPrisma.staff_leave_requests.count).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-two-school-tag',
          organization_id: { in: ['school-a-tag'] },
          status: 'pending',
        },
      });
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('preserves tenant-wide counts for a tenant owner', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-network-tag',
        organization_id: 'school-a-tag',
        school_id: null,
      });
      mockPrisma.user_roles.findFirst
        .mockResolvedValueOnce({ id: 'tenant-grant-tag' })
        .mockResolvedValueOnce(null);
      mockPrisma.user_roles.findMany.mockResolvedValue([
        { organization_id: 'school-a-tag', role: 'hod' },
      ]);
      mockPrisma.assessments.count.mockResolvedValue(7);
      mockPrisma.staff_leave_requests.count.mockResolvedValue(8);
      mockPrisma.$queryRaw.mockResolvedValue([{ count: 6 }]);

      const result = await service.countsForUser('owner-tag');

      expect(result.assessments).toBe(7);
      expect(
        mockPrisma.assessments.count.mock.calls[0][0].where,
      ).not.toHaveProperty('classes');
      expect(
        mockPrisma.staff_leave_requests.count.mock.calls[0][0].where,
      ).not.toHaveProperty('staff');
    });

    describe('the leave count matches the list it badges', () => {
      const principalWithLeaf = () => {
        mockPrisma.profiles.findUnique.mockResolvedValue({
          tenant_id: 'tenant-two-school-tag',
          organization_id: 'school-a-tag',
          school_id: null,
        });
        mockPrisma.user_roles.findFirst.mockResolvedValue(null);
        mockPrisma.user_roles.findMany.mockResolvedValue([
          { organization_id: 'school-a-tag', role: 'hod' },
        ]);
        mockPrisma.assessments.count.mockResolvedValue(2);
        mockPrisma.staff_leave_requests.count.mockResolvedValue(3);
      };

      it('answers 404 and counts nothing while the HR flag is off', async () => {
        principalWithLeaf();
        mockFlags.isEnabled.mockResolvedValue(false);

        const refusal = await service
          .leaveRequestsCountForUser('principal-a-tag')
          .catch((e: unknown) => e);
        expect(refusal).toBeInstanceOf(WorkLeaveException);
        expect((refusal as WorkLeaveException).getStatus()).toBe(404);
        expect(mockPrisma.staff_leave_requests.count).not.toHaveBeenCalled();
      });

      it('answers 503 when the HR flag cannot be read', async () => {
        principalWithLeaf();
        mockFlags.isEnabled.mockRejectedValue(new Error('down'));

        const refusal = await service
          .leaveRequestsCountForUser('principal-a-tag')
          .catch((e: unknown) => e);
        expect(refusal).toBeInstanceOf(WorkLeaveException);
        expect((refusal as WorkLeaveException).getStatus()).toBe(503);
        expect(mockPrisma.staff_leave_requests.count).not.toHaveBeenCalled();
      });

      it('shows zero leave in the combined counts while the HR flag is off', async () => {
        principalWithLeaf();
        mockFlags.isEnabled.mockResolvedValue(false);

        await expect(
          service.countsForUser('principal-a-tag'),
        ).resolves.toMatchObject({ assessments: 2, leaveRequests: 0 });
        expect(mockPrisma.staff_leave_requests.count).not.toHaveBeenCalled();
      });

      it('counts nothing when the principal holds no manager role in any leaf', async () => {
        principalWithLeaf();
        mockPrisma.user_roles.findMany
          .mockResolvedValueOnce([
            { organization_id: 'school-a-tag', role: 'hod' },
          ])
          .mockResolvedValueOnce([]);

        await expect(
          service.leaveRequestsCountForUser('principal-a-tag'),
        ).resolves.toEqual({ count: 0 });
        expect(mockPrisma.staff_leave_requests.count).not.toHaveBeenCalled();
      });
    });

    it('fails distinctly when no accepted approval scope exists', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-two-school-tag',
        organization_id: 'school-a-tag',
      });
      mockPrisma.user_roles.findFirst.mockResolvedValue(null);
      mockPrisma.user_roles.findMany.mockResolvedValue([]);

      await expect(service.countsForUser('unscoped-tag')).rejects.toThrow(
        'approval scope is unavailable',
      );
      expect(mockPrisma.assessments.count).not.toHaveBeenCalled();
    });

    it('counts all schools from the caller’s qualifying leadership rows', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-network-tag',
        organization_id: null,
      });
      mockPrisma.user_roles.findFirst.mockResolvedValue(null);
      mockPrisma.user_roles.findMany.mockResolvedValue([
        { organization_id: 'school-a-tag', role: 'hod' },
        { organization_id: 'school-b-tag', role: 'hod' },
      ]);
      mockPrisma.assessments.count.mockResolvedValue(4);
      mockPrisma.staff_leave_requests.count.mockResolvedValue(5);

      await service.countsForUser('multi-school-principal-tag');

      expect(
        mockPrisma.assessments.count.mock.calls[0][0].where.classes,
      ).toEqual({
        is: {
          organization_id: { in: ['school-a-tag', 'school-b-tag'] },
        },
      });
      // the request's own school is the boundary; the staff member's current
      // school (which moves on a transfer) is not part of the predicate
      const leaveWhere =
        mockPrisma.staff_leave_requests.count.mock.calls[0][0].where;
      expect(leaveWhere).not.toHaveProperty('staff');
      expect(leaveWhere.organization_id).toEqual({
        in: ['school-a-tag', 'school-b-tag'],
      });
    });
  });
});
