import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { SecondaryUniversityService } from './secondary-university.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('SecondaryUniversityService', () => {
  let service: SecondaryUniversityService;
  const tenantId = 'tenant-1';
  const userId = 'user-1';
  const profileWithTenant = { id: userId, tenant_id: tenantId };

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn() },
    students: { findFirst: jest.fn() },
    guardians: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    university_applications: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    },
    career_assessments: { findMany: jest.fn(), create: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecondaryUniversityService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<SecondaryUniversityService>(
      SecondaryUniversityService,
    );
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // R5-02 — cross-tenant write IDOR on the bare-id update.
  describe('updateUniversityApplication (R5-02)', () => {
    it('resolves the application tenant-scoped before updating', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.university_applications.findFirst.mockResolvedValue({
        student_id: 'stu-1',
      });
      // Staff caller: resolveRestrictedRoles returns admin, guard no-ops.
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      mockPrisma.university_applications.update.mockResolvedValue({
        id: 'app-1',
        status: 'accepted',
      });

      await service.updateUniversityApplication(userId, 'app-1', {
        status: 'accepted',
        notes: 'ok',
      });

      expect(mockPrisma.university_applications.findFirst).toHaveBeenCalledWith(
        {
          where: { id: 'app-1', tenant_id: tenantId },
          select: { student_id: true },
        },
      );
      expect(mockPrisma.university_applications.update).toHaveBeenCalledWith({
        where: { id: 'app-1' },
        data: { status: 'accepted', notes: 'ok' },
      });
    });

    // R62 — within-tenant horizontal write IDOR: a STUDENT cannot overwrite a
    // peer's in-tenant application even after the tenant-scoped findFirst.
    it('forbids a STUDENT updating a non-owned in-tenant application', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.university_applications.findFirst.mockResolvedValue({
        student_id: 'other-student',
      });
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      // Not their own students row, and no guardian link.
      mockPrisma.students.findFirst.mockResolvedValue(null);
      mockPrisma.guardians.findFirst.mockResolvedValue(null);

      await expect(
        service.updateUniversityApplication(userId, 'peer-app', {
          status: 'rejected',
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.university_applications.update).not.toHaveBeenCalled();
    });

    it('allows a STUDENT updating their own application', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.university_applications.findFirst.mockResolvedValue({
        student_id: 'self-student',
      });
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      // students.findFirst by {id, profile_id} resolves -> self.
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'self-student' });
      mockPrisma.university_applications.update.mockResolvedValue({
        id: 'own-app',
        status: 'submitted',
      });

      await service.updateUniversityApplication(userId, 'own-app', {
        status: 'submitted',
      });

      expect(mockPrisma.university_applications.update).toHaveBeenCalled();
    });

    it('throws NotFound and never updates a foreign-tenant application (IDOR)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      // Cross-tenant row: tenant-scoped findFirst returns null.
      mockPrisma.university_applications.findFirst.mockResolvedValue(null);

      await expect(
        service.updateUniversityApplication(userId, 'foreign-app', {
          status: 'rejected',
        }),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrisma.university_applications.update).not.toHaveBeenCalled();
    });

    it('throws Forbidden when the caller has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });

      await expect(
        service.updateUniversityApplication(userId, 'app-1', {
          status: 'accepted',
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockPrisma.university_applications.findFirst,
      ).not.toHaveBeenCalled();
    });
  });

  // R5-18 — in-tenant horizontal IDOR for STUDENT/PARENT callers.
  describe('getUniversityApplications (R5-18)', () => {
    it('forbids a STUDENT caller who supplies a non-owned studentId', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      // Not their own students row, and no guardian link.
      mockPrisma.students.findFirst.mockResolvedValue(null);
      mockPrisma.guardians.findFirst.mockResolvedValue(null);

      await expect(
        service.getUniversityApplications(userId, 'other-student'),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockPrisma.university_applications.findMany,
      ).not.toHaveBeenCalled();
    });

    it('forbids a STUDENT/PARENT caller who supplies no studentId (would leak all)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'parent' }]);

      await expect(
        service.getUniversityApplications(userId, undefined),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockPrisma.university_applications.findMany,
      ).not.toHaveBeenCalled();
    });

    it('allows a STUDENT reading their own applications', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      // students.findFirst by {id, profile_id} resolves -> self.
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'self-student' });
      mockPrisma.university_applications.findMany.mockResolvedValue([]);

      await service.getUniversityApplications(userId, 'self-student');

      expect(mockPrisma.university_applications.findMany).toHaveBeenCalled();
    });

    it('lets staff (admin) read tenant-wide without a studentId', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      mockPrisma.university_applications.findMany.mockResolvedValue([]);

      await service.getUniversityApplications(userId);

      // Staff are not forced to supply a studentId; the parent-child guard is a
      // no-op for them.
      expect(mockPrisma.university_applications.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: tenantId } }),
      );
    });
  });

  describe('getCareerAssessments (R5-18)', () => {
    it('forbids a STUDENT reading another student assessments', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      mockPrisma.students.findFirst.mockResolvedValue(null);
      mockPrisma.guardians.findFirst.mockResolvedValue(null);

      await expect(
        service.getCareerAssessments(userId, 'other-student'),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.career_assessments.findMany).not.toHaveBeenCalled();
    });

    it('allows a PARENT reading their linked child assessments', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'parent' }]);
      // not self...
      mockPrisma.students.findFirst.mockResolvedValue(null);
      // ...but linked guardian.
      mockPrisma.guardians.findFirst.mockResolvedValue({ id: 'guardian-1' });
      mockPrisma.career_assessments.findMany.mockResolvedValue([]);

      await service.getCareerAssessments(userId, 'my-child');

      expect(mockPrisma.career_assessments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: tenantId, student_id: 'my-child' },
        }),
      );
    });
  });

  // R16-01 (sweep): the two write methods stamp the caller tenant onto a row
  // referencing a client-supplied student_id; the applications list join leaks
  // PII, so a foreign-tenant id must 404 before the write.
  describe('write-path FK guard (R16-01)', () => {
    it('createUniversityApplication rejects a foreign-tenant student_id', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue(null);

      await expect(
        service.createUniversityApplication(userId, {
          student_id: 'foreign-stu',
          university_name: 'X',
        } as any),
      ).rejects.toThrow('not found');
      expect(mockPrisma.university_applications.create).not.toHaveBeenCalled();
    });

    it('createUniversityApplication defaults to self (userId) with no student_id guard call', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.staff.findFirst.mockResolvedValue(null);
      mockPrisma.university_applications.create.mockResolvedValue({
        id: 'ua-1',
      });

      const result = await service.createUniversityApplication(userId, {
        university_name: 'X',
      } as any);

      expect(result.id).toBe('ua-1');
      // No client student_id supplied -> no FK guard lookup.
      expect(mockPrisma.students.findFirst).not.toHaveBeenCalled();
    });

    it('createCareerAssessment rejects a foreign-tenant student_id', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue(null);

      await expect(
        service.createCareerAssessment(userId, {
          student_id: 'foreign-stu',
          assessment_type: 'aptitude',
        } as any),
      ).rejects.toThrow('not found');
      expect(mockPrisma.career_assessments.create).not.toHaveBeenCalled();
    });

    it('createCareerAssessment creates for an in-tenant student', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.career_assessments.create.mockResolvedValue({ id: 'ca-1' });

      const result = await service.createCareerAssessment(userId, {
        student_id: 'stu-1',
        assessment_type: 'aptitude',
      } as any);

      expect(result.id).toBe('ca-1');
      expect(mockPrisma.career_assessments.create).toHaveBeenCalled();
    });
  });
});
