import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { SecondaryCareerAssessmentService } from './secondary-career-assessment.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('SecondaryCareerAssessmentService', () => {
  let service: SecondaryCareerAssessmentService;
  const tenantId = 'tenant-1';
  const userId = 'user-1';
  const profileWithTenant = { id: userId, tenant_id: tenantId };

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn() },
    students: { findFirst: jest.fn() },
    guardians: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    career_assessments: { findMany: jest.fn(), create: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecondaryCareerAssessmentService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<SecondaryCareerAssessmentService>(
      SecondaryCareerAssessmentService,
    );
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getCareerAssessments (R5-18 horizontal IDOR)', () => {
    it('throws Forbidden when the caller has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });

      await expect(
        service.getCareerAssessments(userId, 'stu-1'),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.career_assessments.findMany).not.toHaveBeenCalled();
    });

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

    it('lets staff (admin) read a student assessments without restriction', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      mockPrisma.career_assessments.findMany.mockResolvedValue([]);

      await service.getCareerAssessments(userId, 'any-student');

      expect(mockPrisma.career_assessments.findMany).toHaveBeenCalled();
    });
  });

  // R16-01 (sweep): createCareerAssessment is staff-only (@Roles ADMIN, TEACHER),
  // so a tenant-membership FK check on the client student_id is sufficient. The
  // applications/assessments list join leaks PII, so a foreign-tenant id 404s.
  describe('createCareerAssessment (R16-01 cross-tenant FK guard)', () => {
    it('throws Forbidden when the caller has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });

      await expect(
        service.createCareerAssessment(userId, {
          student_id: 'stu-1',
          assessment_type: 'aptitude',
        } as any),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.career_assessments.create).not.toHaveBeenCalled();
    });

    it('rejects a foreign-tenant student_id', async () => {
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

    it('creates for an in-tenant student', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrisma.career_assessments.create.mockResolvedValue({ id: 'ca-1' });

      const result = await service.createCareerAssessment(userId, {
        student_id: 'stu-1',
        assessment_type: 'aptitude',
      } as any);

      expect(result.id).toBe('ca-1');
      expect(mockPrisma.career_assessments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: tenantId,
            student_id: 'stu-1',
          }),
        }),
      );
    });

    it('persists counselor_notes/recommended_careers and the in-tenant staff id', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrisma.career_assessments.create.mockResolvedValue({ id: 'ca-1' });

      await service.createCareerAssessment(userId, {
        student_id: 'stu-1',
        assessment_type: 'counselor_session',
        counselor_notes: 'Discussed STEM pathways',
        recommended_careers: ['Engineer', 'Architect'],
      } as any);

      // staff lookup is tenant-scoped on the caller's user_id
      expect(mockPrisma.staff.findFirst).toHaveBeenCalledWith({
        where: { user_id: userId, tenant_id: tenantId },
        select: { id: true },
      });
      expect(mockPrisma.career_assessments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            counselor_notes: 'Discussed STEM pathways',
            recommended_careers: ['Engineer', 'Architect'],
            assessed_by: 'staff-1',
          }),
        }),
      );
    });

    it('parses a valid-JSON results string into a structured object', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrisma.career_assessments.create.mockResolvedValue({ id: 'ca-1' });

      await service.createCareerAssessment(userId, {
        student_id: 'stu-1',
        assessment_type: 'aptitude',
        results: '{"verbal":80,"numerical":92}',
      } as any);

      expect(mockPrisma.career_assessments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            results: { verbal: 80, numerical: 92 },
          }),
        }),
      );
    });

    it('wraps a non-JSON free-form results note instead of 500ing', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrisma.career_assessments.create.mockResolvedValue({ id: 'ca-1' });

      await expect(
        service.createCareerAssessment(userId, {
          student_id: 'stu-1',
          assessment_type: 'aptitude',
          results: 'Strong in sciences',
        } as any),
      ).resolves.toEqual({ id: 'ca-1' });

      expect(mockPrisma.career_assessments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            results: { note: 'Strong in sciences' },
          }),
        }),
      );
    });

    it('defaults results to {} when omitted', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrisma.career_assessments.create.mockResolvedValue({ id: 'ca-1' });

      await service.createCareerAssessment(userId, {
        student_id: 'stu-1',
        assessment_type: 'aptitude',
      } as any);

      expect(mockPrisma.career_assessments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ results: {} }),
        }),
      );
    });

    it('falls back to recommendations and null staff when fields absent', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.staff.findFirst.mockResolvedValue(null); // counselor has no staff row
      mockPrisma.career_assessments.create.mockResolvedValue({ id: 'ca-1' });

      await service.createCareerAssessment(userId, {
        student_id: 'stu-1',
        assessment_type: 'aptitude',
        recommendations: 'Pursue sciences',
      } as any);

      expect(mockPrisma.career_assessments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            recommended_careers: ['Pursue sciences'],
            counselor_notes: null,
            assessed_by: null,
          }),
        }),
      );
    });
  });
});
