import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrePrimaryMilestonesService } from './pre-primary-milestones.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RecordMilestoneProgressDto } from '../dto/institution.dto';

describe('PrePrimaryMilestonesService', () => {
  let service: PrePrimaryMilestonesService;
  const tenantId = 'tenant-1';
  const userId = 'user-1';
  const profileWithTenant = { id: userId, tenant_id: tenantId };

  const mockPrisma = {
    // SEC-F8-SIB: default caller is tenant-wide staff (role row, no school).
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    profiles: { findUnique: jest.fn() },
    // resolveTenantLocalDate -> resolveTenantTimezone reads tenants.timezone.
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    staff: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    developmental_milestones: { findFirst: jest.fn() },
    child_milestone_progress: {
      findFirst: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    },
  };

  const dto: RecordMilestoneProgressDto = {
    student_id: 'student-1',
    milestone_id: 'milestone-1',
    status: 'achieved',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PrePrimaryMilestonesService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<PrePrimaryMilestonesService>(
      PrePrimaryMilestonesService,
    );
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // R5-22 — cross-tenant write via an unvalidated body student_id.
  describe('recordMilestoneProgress (R5-22)', () => {
    it('throws NotFound and never upserts when the body student_id is foreign-tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      // Student does not belong to the caller's tenant -> scoped findFirst null.
      mockPrisma.students.findFirst.mockResolvedValue(null);

      await expect(
        service.recordMilestoneProgress(userId, dto),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrisma.students.findFirst).toHaveBeenCalledWith({
        where: { id: dto.student_id, tenant_id: tenantId, deleted_at: null },
        select: { id: true },
      });
      // Neither the lookup, update, nor create may run for a foreign student.
      expect(
        mockPrisma.child_milestone_progress.findFirst,
      ).not.toHaveBeenCalled();
      expect(mockPrisma.child_milestone_progress.update).not.toHaveBeenCalled();
      expect(mockPrisma.child_milestone_progress.create).not.toHaveBeenCalled();
    });

    it('throws NotFound and never upserts when the body milestone_id is foreign-tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      // Student is in-tenant, but the milestone belongs to another tenant.
      mockPrisma.students.findFirst.mockResolvedValue({ id: dto.student_id });
      mockPrisma.developmental_milestones.findFirst.mockResolvedValue(null);

      await expect(
        service.recordMilestoneProgress(userId, dto),
      ).rejects.toThrow(NotFoundException);

      expect(
        mockPrisma.developmental_milestones.findFirst,
      ).toHaveBeenCalledWith({
        where: { id: dto.milestone_id, tenant_id: tenantId },
        select: { id: true },
      });
      // No progress write may reach a foreign milestone.
      expect(
        mockPrisma.child_milestone_progress.findFirst,
      ).not.toHaveBeenCalled();
      expect(mockPrisma.child_milestone_progress.update).not.toHaveBeenCalled();
      expect(mockPrisma.child_milestone_progress.create).not.toHaveBeenCalled();
    });

    it('updates an existing progress row resolved tenant-scoped for an in-tenant student', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrisma.students.findFirst.mockResolvedValue({ id: dto.student_id });
      mockPrisma.developmental_milestones.findFirst.mockResolvedValue({
        id: dto.milestone_id,
      });
      mockPrisma.child_milestone_progress.findFirst.mockResolvedValue({
        id: 'progress-1',
      });
      mockPrisma.child_milestone_progress.update.mockResolvedValue({
        id: 'progress-1',
      });

      await service.recordMilestoneProgress(userId, dto);

      // The existing-row lookup is tenant-scoped (not a bare composite key).
      expect(
        mockPrisma.child_milestone_progress.findFirst,
      ).toHaveBeenCalledWith({
        where: {
          student_id: dto.student_id,
          milestone_id: dto.milestone_id,
          tenant_id: tenantId,
        },
      });
      expect(mockPrisma.child_milestone_progress.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'progress-1', tenant_id: tenantId },
        }),
      );
    });

    it('creates a new progress row when none exists for an in-tenant student', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrisma.students.findFirst.mockResolvedValue({ id: dto.student_id });
      mockPrisma.developmental_milestones.findFirst.mockResolvedValue({
        id: dto.milestone_id,
      });
      mockPrisma.child_milestone_progress.findFirst.mockResolvedValue(null);
      mockPrisma.child_milestone_progress.create.mockResolvedValue({
        id: 'progress-new',
      });

      await service.recordMilestoneProgress(userId, dto);

      expect(mockPrisma.staff.findFirst).toHaveBeenCalledWith({
        where: { user_id: userId, tenant_id: tenantId },
      });
      expect(mockPrisma.child_milestone_progress.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: tenantId,
            student_id: dto.student_id,
            milestone_id: dto.milestone_id,
          }),
        }),
      );
    });

    it('stores null assessed_by when the recorder has no staff row', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      // No staff row linked to this user -> must not fall back to the auth id.
      mockPrisma.staff.findFirst.mockResolvedValue(null);
      mockPrisma.students.findFirst.mockResolvedValue({ id: dto.student_id });
      mockPrisma.developmental_milestones.findFirst.mockResolvedValue({
        id: dto.milestone_id,
      });
      mockPrisma.child_milestone_progress.findFirst.mockResolvedValue(null);
      mockPrisma.child_milestone_progress.create.mockResolvedValue({
        id: 'progress-new',
      });

      await service.recordMilestoneProgress(userId, dto);

      expect(mockPrisma.child_milestone_progress.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ assessed_by: null }),
        }),
      );
    });

    // observed_date is @db.Date — the fallback must store the TENANT-LOCAL
    // calendar day (via resolveTenantLocalDate), not the raw UTC instant which
    // truncates to the previous UTC day near tenant-local midnight.
    describe('observed_date @db.Date tenant-local stamping', () => {
      // 22:30 UTC = 01:30 the NEXT day in Africa/Nairobi (UTC+3): the UTC
      // calendar day (07-24) and the tenant-local day (07-25) DIFFER, so a raw
      // new Date() fallback is caught red-handed.
      const nearMidnightUtc = new Date('2026-07-24T22:30:00Z');

      const arrangeInTenantStudentAndMilestone = () => {
        mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
        mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
        mockPrisma.students.findFirst.mockResolvedValue({ id: dto.student_id });
        mockPrisma.developmental_milestones.findFirst.mockResolvedValue({
          id: dto.milestone_id,
        });
      };

      beforeEach(() => {
        jest.useFakeTimers({ now: nearMidnightUtc });
      });

      afterEach(() => {
        jest.useRealTimers();
      });

      it('create path: stamps the tenant-local calendar day, not the UTC instant, when observed_date is omitted', async () => {
        arrangeInTenantStudentAndMilestone();
        mockPrisma.child_milestone_progress.findFirst.mockResolvedValue(null);
        mockPrisma.child_milestone_progress.create.mockResolvedValue({
          id: 'progress-new',
        });

        await service.recordMilestoneProgress(userId, dto);

        // Timezone must be resolved for THIS tenant.
        expect(mockPrisma.tenants.findUnique).toHaveBeenCalledWith({
          where: { id: tenantId },
          select: { timezone: true },
        });
        // Tenant-local (Nairobi) day is 2026-07-25; the raw instant would have
        // truncated to 2026-07-24 in the @db.Date column.
        expect(mockPrisma.child_milestone_progress.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ observed_date: '2026-07-25' }),
          }),
        );
      });

      it('update path: stamps the tenant-local calendar day when observed_date is omitted', async () => {
        arrangeInTenantStudentAndMilestone();
        mockPrisma.child_milestone_progress.findFirst.mockResolvedValue({
          id: 'progress-1',
        });
        mockPrisma.child_milestone_progress.update.mockResolvedValue({
          id: 'progress-1',
        });

        await service.recordMilestoneProgress(userId, dto);

        expect(mockPrisma.child_milestone_progress.update).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { id: 'progress-1', tenant_id: tenantId },
            data: expect.objectContaining({ observed_date: '2026-07-25' }),
          }),
        );
      });

      it('honors an explicit client-supplied observed_date without a timezone lookup', async () => {
        arrangeInTenantStudentAndMilestone();
        mockPrisma.child_milestone_progress.findFirst.mockResolvedValue(null);
        mockPrisma.child_milestone_progress.create.mockResolvedValue({
          id: 'progress-new',
        });

        await service.recordMilestoneProgress(userId, {
          ...dto,
          observed_date: '2026-07-01',
        });

        expect(mockPrisma.child_milestone_progress.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              observed_date: new Date('2026-07-01'),
            }),
          }),
        );
        // No fallback -> no tenant timezone resolution.
        expect(mockPrisma.tenants.findUnique).not.toHaveBeenCalled();
      });
    });

    it('throws Forbidden when the caller has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });

      await expect(
        service.recordMilestoneProgress(userId, dto),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.students.findFirst).not.toHaveBeenCalled();
    });
  });
});
