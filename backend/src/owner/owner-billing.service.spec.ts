import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { OwnerBillingService } from './owner-billing.service';
import { PrismaService } from '../prisma/prisma.service';

const T = 'tenant-1';

describe('OwnerBillingService', () => {
  let service: OwnerBillingService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      schools: { findFirst: jest.fn() },
      staff: { findMany: jest.fn(), findFirst: jest.fn(), count: jest.fn() },
      students: { count: jest.fn() },
      principal_transfer_requests: { create: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OwnerBillingService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(OwnerBillingService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('getEligiblePrincipals', () => {
    it('requires a tenant context', async () => {
      await expect(service.getEligiblePrincipals('s-1', '')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('404s when the school is not in the tenant', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce(null);
      await expect(service.getEligiblePrincipals('s-x', T)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('maps principal-eligible staff, defaulting blank profile fields', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce({
        id: 's-1',
        organization_id: 'org-1',
      });
      prisma.staff.findMany.mockResolvedValueOnce([
        { user_id: 'u-1', profiles: { full_name: 'Pat', email: 'p@x.io' } },
        { user_id: 'u-2', profiles: null },
      ]);
      const res = await service.getEligiblePrincipals('s-1', T);
      expect(res).toEqual([
        { id: 'u-1', full_name: 'Pat', email: 'p@x.io' },
        { id: 'u-2', full_name: '', email: '' },
      ]);
    });
  });

  describe('createPrincipalTransferRequest', () => {
    const dto = {
      schoolId: 's-1',
      requestedPrincipalId: 'new-1',
    } as any;

    it('requires a tenant context', async () => {
      await expect(
        service.createPrincipalTransferRequest(dto, ''),
      ).rejects.toThrow(ForbiddenException);
    });

    it('404s when the school is not in the tenant', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.createPrincipalTransferRequest(dto, T),
      ).rejects.toThrow(NotFoundException);
    });

    it('resolves the FROM principal from the school via the staff table', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce({
        id: 's-1',
        principal_id: 'profile-9',
      });
      prisma.staff.findFirst.mockResolvedValueOnce({ user_id: 'user-9' });
      prisma.principal_transfer_requests.create.mockResolvedValueOnce({
        id: 'req-1',
      });
      await service.createPrincipalTransferRequest(dto, T);
      expect(prisma.staff.findFirst).toHaveBeenCalledWith({
        where: { profile_id: 'profile-9', tenant_id: T },
        select: { user_id: true },
      });
      const data = prisma.principal_transfer_requests.create.mock.calls[0][0]
        .data;
      expect(data).toMatchObject({
        tenant_id: T,
        from_principal_id: 'user-9',
        to_principal_id: 'new-1',
        reason: 'Owner-initiated transfer',
        status: 'pending',
      });
      expect(data.effective_date).toBeInstanceOf(Date);
    });

    it('uses an explicit currentPrincipalId and supplied reason/date', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce({
        id: 's-1',
        principal_id: 'profile-9',
      });
      prisma.principal_transfer_requests.create.mockResolvedValueOnce({
        id: 'req-2',
      });
      await service.createPrincipalTransferRequest(
        {
          schoolId: 's-1',
          requestedPrincipalId: 'new-1',
          currentPrincipalId: 'cur-explicit',
          reason: 'Restructure',
          effectiveDate: '2026-09-01',
        } as any,
        T,
      );
      // explicit id short-circuits the staff lookup
      expect(prisma.staff.findFirst).not.toHaveBeenCalled();
      const data = prisma.principal_transfer_requests.create.mock.calls[0][0]
        .data;
      expect(data.from_principal_id).toBe('cur-explicit');
      expect(data.reason).toBe('Restructure');
      expect(data.effective_date).toEqual(new Date('2026-09-01'));
    });

    it('rejects when there is no principal to transfer from', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce({
        id: 's-1',
        principal_id: null,
      });
      await expect(
        service.createPrincipalTransferRequest(dto, T),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects when the school principal maps to no staff user', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce({
        id: 's-1',
        principal_id: 'profile-9',
      });
      prisma.staff.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.createPrincipalTransferRequest(dto, T),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getUsageMetrics', () => {
    it('requires a tenant context', async () => {
      await expect(service.getUsageMetrics('')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('returns live student/staff counts with storage 0', async () => {
      prisma.students.count.mockResolvedValueOnce(42);
      prisma.staff.count.mockResolvedValueOnce(7);
      const res = await service.getUsageMetrics(T);
      expect(res).toEqual({
        studentsCount: 42,
        staffCount: 7,
        storageUsedMb: 0,
      });
    });
  });
});
