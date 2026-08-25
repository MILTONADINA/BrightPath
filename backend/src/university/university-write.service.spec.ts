import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { UniversityWriteService } from './university-write.service';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';

describe('UniversityWriteService', () => {
  let service: UniversityWriteService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    courses: { findFirst: jest.fn() },
    academic_years: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    programs: { findFirst: jest.fn() },
    course_offerings: { create: jest.fn() },
    student_program_enrollments: { findFirst: jest.fn(), create: jest.fn() },
  };

  const USER = 'user-1';
  const TENANT = 'tenant-1';
  const ADMIN_CONTEXT = universityTestContext(TENANT, USER);

  const offeringDto = {
    course_id: 'c-1',
    academic_year_id: 'ay-1',
    semester: 1,
  };
  const enrollmentDto = {
    student_id: 's-1',
    program_id: 'p-1',
    admission_year: 2026,
    expected_completion_year: 2030,
    registration_number: '  REG-1  ',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityWriteService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(UniversityWriteService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('createCourseOffering', () => {
    it('requires tenant-wide authority for a resource with no school key', async () => {
      await expect(
        service.createCourseOffering(
          universityTestContext(TENANT, USER, 'admin', 'org-a'),
          offeringDto,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.course_offerings.create).not.toHaveBeenCalled();
    });

    it('uses the immutable request tenant without re-reading profiles', async () => {
      mockPrisma.courses.findFirst.mockResolvedValue(null);
      await expect(
        service.createCourseOffering(ADMIN_CONTEXT, offeringDto),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('throws NotFound when the course is not in tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.courses.findFirst.mockResolvedValue(null);
      await expect(
        service.createCourseOffering(ADMIN_CONTEXT, offeringDto),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrisma.courses.findFirst).toHaveBeenCalledWith({
        where: { id: 'c-1', tenant_id: TENANT },
        select: { id: true },
      });
    });

    it('throws NotFound when the academic year is not in tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.courses.findFirst.mockResolvedValue({ id: 'c-1' });
      mockPrisma.academic_years.findFirst.mockResolvedValue(null);
      await expect(
        service.createCourseOffering(ADMIN_CONTEXT, offeringDto),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('throws NotFound when a supplied lecturer is not in tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.courses.findFirst.mockResolvedValue({ id: 'c-1' });
      mockPrisma.academic_years.findFirst.mockResolvedValue({ id: 'ay-1' });
      mockPrisma.staff.findFirst.mockResolvedValue(null);
      await expect(
        service.createCourseOffering(ADMIN_CONTEXT, {
          ...offeringDto,
          lecturer_id: 'l-1',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrisma.staff.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'l-1',
          tenant_id: TENANT,
          deleted_at: null,
          employment_status: { in: ['active', 'probation', 'on_leave'] },
        },
        select: { id: true },
      });
    });

    it('creates a tenant-scoped offering with defaults for optional fields', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.courses.findFirst.mockResolvedValue({ id: 'c-1' });
      mockPrisma.academic_years.findFirst.mockResolvedValue({ id: 'ay-1' });
      mockPrisma.course_offerings.create.mockResolvedValue({ id: 'off-1' });

      const result = await service.createCourseOffering(
        ADMIN_CONTEXT,
        offeringDto,
      );

      expect(result).toEqual({ id: 'off-1' });
      expect(mockPrisma.staff.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.course_offerings.create).toHaveBeenCalledWith({
        data: {
          tenant_id: TENANT,
          course_id: 'c-1',
          academic_year_id: 'ay-1',
          semester: 1,
          lecturer_id: null,
          max_enrollment: null,
          current_enrollment: 0,
          venue: null,
          schedule_details: null,
          is_active: true,
        },
      });
    });

    it('persists supplied optional fields and trims text', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.courses.findFirst.mockResolvedValue({ id: 'c-1' });
      mockPrisma.academic_years.findFirst.mockResolvedValue({ id: 'ay-1' });
      mockPrisma.staff.findFirst.mockResolvedValue({ id: 'l-1' });
      mockPrisma.course_offerings.create.mockResolvedValue({ id: 'off-2' });

      await service.createCourseOffering(ADMIN_CONTEXT, {
        ...offeringDto,
        lecturer_id: 'l-1',
        max_enrollment: 40,
        venue: '  Hall A  ',
        schedule_details: '  Mon 9am  ',
        is_active: false,
      });

      expect(mockPrisma.course_offerings.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          lecturer_id: 'l-1',
          max_enrollment: 40,
          venue: 'Hall A',
          schedule_details: 'Mon 9am',
          is_active: false,
        }),
      });
      expect(mockPrisma.staff.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ deleted_at: null }),
        }),
      );
    });
  });

  describe('createEnrollment', () => {
    it('rejects a student outside the authorizing organization', async () => {
      mockPrisma.students.findFirst.mockResolvedValue({
        id: 's-1',
        organization_id: 'org-b',
      });
      await expect(
        service.createEnrollment(
          universityTestContext(TENANT, USER, 'admin', 'org-a'),
          enrollmentDto,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(
        mockPrisma.student_program_enrollments.create,
      ).not.toHaveBeenCalled();
    });

    it('throws NotFound when the student is not in tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.students.findFirst.mockResolvedValue(null);
      await expect(
        service.createEnrollment(ADMIN_CONTEXT, enrollmentDto),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrisma.students.findFirst).toHaveBeenCalledWith({
        where: {
          id: 's-1',
          tenant_id: TENANT,
          deleted_at: null,
          current_status: { in: ['active', 'enrolled'] },
        },
        select: { id: true, organization_id: true },
      });
    });

    it('throws NotFound when the program is not in tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.students.findFirst.mockResolvedValue({
        id: 's-1',
        organization_id: 'org-a',
      });
      mockPrisma.programs.findFirst.mockResolvedValue(null);
      await expect(
        service.createEnrollment(ADMIN_CONTEXT, enrollmentDto),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('throws Conflict on a duplicate registration number', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.students.findFirst.mockResolvedValue({
        id: 's-1',
        organization_id: 'org-a',
      });
      mockPrisma.programs.findFirst.mockResolvedValue({
        id: 'p-1',
        organization_id: 'org-a',
      });
      mockPrisma.student_program_enrollments.findFirst.mockResolvedValue({
        id: 'dup',
      });
      await expect(
        service.createEnrollment(ADMIN_CONTEXT, enrollmentDto),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(
        mockPrisma.student_program_enrollments.findFirst,
      ).toHaveBeenCalledWith({
        where: { tenant_id: TENANT, registration_number: 'REG-1' },
        select: { id: true },
      });
    });

    it('creates a trimmed, tenant-scoped enrollment with defaults', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.students.findFirst.mockResolvedValue({
        id: 's-1',
        organization_id: 'org-a',
      });
      mockPrisma.programs.findFirst.mockResolvedValue({
        id: 'p-1',
        organization_id: 'org-a',
      });
      mockPrisma.student_program_enrollments.findFirst.mockResolvedValue(null);
      mockPrisma.student_program_enrollments.create.mockResolvedValue({
        id: 'enr-1',
        cumulative_gpa: null,
      });

      const result = await service.createEnrollment(
        ADMIN_CONTEXT,
        enrollmentDto,
      );

      expect(result).toEqual({ id: 'enr-1', cumulative_gpa: null });
      expect(
        mockPrisma.student_program_enrollments.create,
      ).toHaveBeenCalledWith({
        data: {
          tenant_id: TENANT,
          student_id: 's-1',
          program_id: 'p-1',
          admission_year: 2026,
          expected_completion_year: 2030,
          registration_number: 'REG-1',
          current_year_level: 1,
          current_semester: 1,
          status: 'active',
        },
      });
    });

    it('honors supplied level/semester/status and numifies gpa', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.students.findFirst.mockResolvedValue({
        id: 's-1',
        organization_id: 'org-a',
      });
      mockPrisma.programs.findFirst.mockResolvedValue({
        id: 'p-1',
        organization_id: 'org-a',
      });
      mockPrisma.student_program_enrollments.findFirst.mockResolvedValue(null);
      mockPrisma.student_program_enrollments.create.mockResolvedValue({
        id: 'enr-2',
        cumulative_gpa: { toString: () => '3.5' },
      });

      const result = await service.createEnrollment(ADMIN_CONTEXT, {
        ...enrollmentDto,
        current_year_level: 2,
        current_semester: 3,
        status: 'deferred',
      });

      expect(result.cumulative_gpa).toBe(3.5);
      expect(
        mockPrisma.student_program_enrollments.create,
      ).toHaveBeenCalledWith({
        data: expect.objectContaining({
          current_year_level: 2,
          current_semester: 3,
          status: 'deferred',
        }),
      });
    });

    it('requires the destination program to share the student organization', async () => {
      mockPrisma.students.findFirst.mockResolvedValue({
        id: 's-1',
        organization_id: 'org-a',
      });
      mockPrisma.programs.findFirst.mockResolvedValue(null);
      await expect(
        service.createEnrollment(ADMIN_CONTEXT, enrollmentDto),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
      expect(
        mockPrisma.student_program_enrollments.create,
      ).not.toHaveBeenCalled();
    });
  });
});
