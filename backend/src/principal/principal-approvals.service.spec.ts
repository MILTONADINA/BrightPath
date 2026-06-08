import { Test, TestingModule } from '@nestjs/testing';
import { PrincipalApprovalsService } from './principal-approvals.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PrincipalApprovalsService', () => {
  let service: PrincipalApprovalsService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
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
    it('returns 0 when tenant is empty', () => {
      expect(service.expensesCount('')).toEqual({ count: 0 });
    });

    it('returns 0 (no expense table) for a real tenant', () => {
      expect(service.expensesCount('t-1')).toEqual({ count: 0 });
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
      expect(await service.counts('t-1')).toEqual({
        assessments: 3,
        expenses: 0,
        leaveRequests: 5,
      });
    });
  });
});
