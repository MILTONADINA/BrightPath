import { UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrincipalApprovalsService } from './principal-approvals.service';
import { PrismaService } from '../prisma/prisma.service';
import { WORK_LEAVE_GRANTS } from '../common/capabilities/work-and-leave.capabilities';

describe('PrincipalApprovalsService', () => {
  let service: PrincipalApprovalsService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn(), findFirst: jest.fn() },
    $queryRaw: jest.fn(),
    assessments: { count: jest.fn() },
    leave_requests: { count: jest.fn() },
  };
  const grants = { scopeFor: jest.fn() };

  beforeEach(async () => {
    grants.scopeFor.mockResolvedValue({
      tenantWide: false,
      organizationIds: ['school-a-tag'],
    });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PrincipalApprovalsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: WORK_LEAVE_GRANTS, useValue: grants },
      ],
    }).compile();
    service = module.get<PrincipalApprovalsService>(PrincipalApprovalsService);
  });

  afterEach(() => jest.clearAllMocks());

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
    it('refuses an empty tenant instead of answering an uncounted zero', async () => {
      await expect(service.assessmentsCount('')).rejects.toThrow(
        ForbiddenException,
      );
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
    it('refuses an empty tenant instead of answering an uncounted zero', async () => {
      await expect(service.expensesCount('')).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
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
    it('refuses an empty tenant instead of answering an uncounted zero', async () => {
      await expect(service.leaveRequestsCount('')).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockPrisma.leave_requests.count).not.toHaveBeenCalled();
    });

    it('counts pending leave requests', async () => {
      mockPrisma.leave_requests.count.mockResolvedValue(2);
      expect(await service.leaveRequestsCount('t-1')).toEqual({ count: 2 });
      expect(mockPrisma.leave_requests.count).toHaveBeenCalledWith({
        where: {
          tenant_id: 't-1',
          provenance: 'NATIVE',
          policy_version_id: { not: null },
          state: { in: ['REQUESTED', 'APPEALED'] },
        },
      });
    });
  });

  describe('counts', () => {
    it('refuses an empty tenant instead of answering three uncounted zeros', async () => {
      await expect(service.counts('')).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.assessments.count).not.toHaveBeenCalled();
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
      expect(mockPrisma.leave_requests.count).not.toHaveBeenCalled();
    });

    it('aggregates assessment, expense and leave counts', async () => {
      mockPrisma.assessments.count.mockResolvedValue(3);
      mockPrisma.leave_requests.count.mockResolvedValue(5);
      mockPrisma.$queryRaw.mockResolvedValue([{ count: 2 }]);
      expect(await service.counts('t-1')).toEqual({
        assessments: 3,
        expenses: 2,
        leaveRequests: 5,
      });
    });
  });

  describe('caller-scoped counts', () => {
    it('refuses a tenant change between role and leave-grant resolution before reading counts', async () => {
      mockPrisma.profiles.findUnique
        .mockReset()
        .mockResolvedValueOnce({ tenant_id: 'tenant-1' })
        .mockResolvedValueOnce({ tenant_id: 'tenant-2' });
      mockPrisma.user_roles.findFirst.mockResolvedValue({ id: 'role-1' });
      mockPrisma.user_roles.findMany.mockResolvedValue([]);
      grants.scopeFor.mockResolvedValue({
        tenantWide: true,
        organizationIds: [],
      });
      mockPrisma.assessments.count.mockResolvedValue(1);
      mockPrisma.leave_requests.count.mockResolvedValue(1);
      mockPrisma.$queryRaw.mockResolvedValue([{ count: 1 }]);
      await expect(service.countsForUser('caller-1')).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'WORK_LEAVE.CAPABILITY.NOT_GRANTED',
        }),
      });
      expect(mockPrisma.assessments.count).not.toHaveBeenCalled();
      expect(mockPrisma.leave_requests.count).not.toHaveBeenCalled();
    });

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
      mockPrisma.leave_requests.count.mockResolvedValue(3);
      mockPrisma.$queryRaw.mockResolvedValue([{ count: 1 }]);

      await expect(service.countsForUser('principal-a-tag')).resolves.toEqual({
        assessments: 2,
        expenses: null,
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
      expect(mockPrisma.leave_requests.count).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-two-school-tag',
          provenance: 'NATIVE',
          policy_version_id: { not: null },
          state: { in: ['REQUESTED', 'APPEALED'] },
          organization_id: { in: ['school-a-tag'] },
        },
      });
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('preserves tenant-wide counts for a tenant owner', async () => {
      grants.scopeFor.mockResolvedValue({
        tenantWide: true,
        organizationIds: [],
      });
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
      mockPrisma.leave_requests.count.mockResolvedValue(8);
      mockPrisma.$queryRaw.mockResolvedValue([{ count: 6 }]);

      const result = await service.countsForUser('owner-tag');

      expect(result.assessments).toBe(7);
      expect(
        mockPrisma.assessments.count.mock.calls[0][0].where,
      ).not.toHaveProperty('classes');
      expect(
        mockPrisma.leave_requests.count.mock.calls[0][0].where,
      ).not.toHaveProperty('organization_id');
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
      grants.scopeFor.mockResolvedValue({
        tenantWide: false,
        organizationIds: ['school-a-tag', 'school-b-tag'],
      });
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
      mockPrisma.leave_requests.count.mockResolvedValue(5);

      await service.countsForUser('multi-school-principal-tag');

      expect(
        mockPrisma.assessments.count.mock.calls[0][0].where.classes,
      ).toEqual({
        is: {
          organization_id: { in: ['school-a-tag', 'school-b-tag'] },
        },
      });
      expect(
        mockPrisma.leave_requests.count.mock.calls[0][0].where.organization_id,
      ).toEqual({ in: ['school-a-tag', 'school-b-tag'] });
    });
  });
});
