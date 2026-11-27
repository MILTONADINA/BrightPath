import { UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrincipalApprovalsService } from './principal-approvals.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PrincipalApprovalsService', () => {
  let service: PrincipalApprovalsService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn(), findFirst: jest.fn() },
    $queryRaw: jest.fn(),
    assessments: { count: jest.fn() },
    staff_leave_requests: { count: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PrincipalApprovalsService,
        { provide: PrismaService, useValue: mockPrisma },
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

    it('refuses with a 401 when no tenant and no user', async () => {
      await expect(
        service.resolveTenantId(undefined, undefined),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('looks up profile tenant when only userId given', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-2' });
      expect(await service.resolveTenantId(undefined, 'u-1')).toBe('t-2');
    });

    it('refuses with a 403 when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);
      await expect(service.resolveTenantId(undefined, 'u-1')).rejects.toThrow(
        ForbiddenException,
      );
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
      expect(await service.leaveRequestsCount('')).toEqual({ count: 0 });
      expect(mockPrisma.staff_leave_requests.count).not.toHaveBeenCalled();
    });

    it('counts pending leave requests', async () => {
      mockPrisma.staff_leave_requests.count.mockResolvedValue(2);
      expect(await service.leaveRequestsCount('t-1')).toEqual({ count: 2 });
      expect(mockPrisma.staff_leave_requests.count).toHaveBeenCalledWith({
        where: { tenant_id: 't-1', status: 'pending' },
      });
    });
  });

  describe('counts', () => {
    it('returns zeros when tenant is empty', async () => {
      expect(await service.counts('')).toEqual({
        assessments: 0,
        expenses: 0,
        leaveRequests: 0,
      });
    });

    it('aggregates assessment, expense and leave counts', async () => {
      mockPrisma.assessments.count.mockResolvedValue(3);
      mockPrisma.staff_leave_requests.count.mockResolvedValue(5);
      mockPrisma.$queryRaw.mockResolvedValue([{ count: 2 }]);
      expect(await service.counts('t-1')).toEqual({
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
        { organization_id: 'school-a-tag' },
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
          status: 'pending',
          staff: { is: { organization_id: { in: ['school-a-tag'] } } },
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
      mockPrisma.user_roles.findMany.mockResolvedValue([]);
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
        { organization_id: 'school-a-tag' },
        { organization_id: 'school-b-tag' },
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
      expect(
        mockPrisma.staff_leave_requests.count.mock.calls[0][0].where.staff,
      ).toEqual({
        is: {
          organization_id: { in: ['school-a-tag', 'school-b-tag'] },
        },
      });
    });
  });
});
