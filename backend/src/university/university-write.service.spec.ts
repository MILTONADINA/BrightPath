import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { UniversityWriteService } from './university-write.service';
import { PrismaService } from '../prisma/prisma.service';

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
  const ADMIN_ROLES = ['admin'];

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
    it('throws NotFound when caller has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);
      await expect(
        service.createCourseOffering(USER, offeringDto, ADMIN_ROLES),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrisma.course_offerings.create).not.toHaveBeenCalled();
    });

    it('treats null tenant_id as no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      await expect(
        service.createCourseOffering(USER, offeringDto, ADMIN_ROLES),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('throws NotFound when the course is not in tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.courses.findFirst.mockResolvedValue(null);
      await expect(
        service.createCourseOffering(USER, offeringDto, ADMIN_ROLES),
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
        service.createCourseOffering(USER, offeringDto, ADMIN_ROLES),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('throws NotFound when a supplied lecturer is not in tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.courses.findFirst.mockResolvedValue({ id: 'c-1' });
      mockPrisma.academic_years.findFirst.mockResolvedValue({ id: 'ay-1' });
      mockPrisma.staff.findFirst.mockResolvedValue(null);
      await expect(
        service.createCourseOffering(
          USER,
          { ...offeringDto, lecturer_id: 'l-1' },
          ADMIN_ROLES,
        ),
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
        USER,
        offeringDto,
        ADMIN_ROLES,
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

      await service.createCourseOffering(
        USER,
        {
          ...offeringDto,
          lecturer_id: 'l-1',
          max_enrollment: 40,
          venue: '  Hall A  ',
          schedule_details: '  Mon 9am  ',
          is_active: false,
        },
        ADMIN_ROLES,
      );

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
    it('throws NotFound when caller has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);
      await expect(
        service.createEnrollment(USER, enrollmentDto, ADMIN_ROLES),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(
        mockPrisma.student_program_enrollments.create,
      ).not.toHaveBeenCalled();
    });

    it('throws NotFound when the student is not in tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.students.findFirst.mockResolvedValue(null);
      await expect(
        service.createEnrollment(USER, enrollmentDto, ADMIN_ROLES),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrisma.students.findFirst).toHaveBeenCalledWith({
        where: {
          id: 's-1',
          tenant_id: TENANT,
          deleted_at: null,
          current_status: { in: ['active', 'enrolled'] },
        },
        select: { id: true },
      });
    });

    it('throws NotFound when the program is not in tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.students.findFirst.mockResolvedValue({ id: 's-1' });
      mockPrisma.programs.findFirst.mockResolvedValue(null);
      await expect(
        service.createEnrollment(USER, enrollmentDto, ADMIN_ROLES),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('throws Conflict on a duplicate registration number', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.students.findFirst.mockResolvedValue({ id: 's-1' });
      mockPrisma.programs.findFirst.mockResolvedValue({ id: 'p-1' });
      mockPrisma.student_program_enrollments.findFirst.mockResolvedValue({
        id: 'dup',
      });
      await expect(
        service.createEnrollment(USER, enrollmentDto, ADMIN_ROLES),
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
      mockPrisma.students.findFirst.mockResolvedValue({ id: 's-1' });
      mockPrisma.programs.findFirst.mockResolvedValue({ id: 'p-1' });
      mockPrisma.student_program_enrollments.findFirst.mockResolvedValue(null);
      mockPrisma.student_program_enrollments.create.mockResolvedValue({
        id: 'enr-1',
        cumulative_gpa: null,
      });

      const result = await service.createEnrollment(
        USER,
        enrollmentDto,
        ADMIN_ROLES,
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
      mockPrisma.students.findFirst.mockResolvedValue({ id: 's-1' });
      mockPrisma.programs.findFirst.mockResolvedValue({ id: 'p-1' });
      mockPrisma.student_program_enrollments.findFirst.mockResolvedValue(null);
      mockPrisma.student_program_enrollments.create.mockResolvedValue({
        id: 'enr-2',
        cumulative_gpa: { toString: () => '3.5' },
      });

      const result = await service.createEnrollment(
        USER,
        {
          ...enrollmentDto,
          current_year_level: 2,
          current_semester: 3,
          status: 'deferred',
        },
        ADMIN_ROLES,
      );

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

    it('rejects department-chair enrollment before reading tenant data', async () => {
      await expect(
        service.createEnrollment(USER, enrollmentDto, ['department_chair']),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
      expect(
        mockPrisma.student_program_enrollments.create,
      ).not.toHaveBeenCalled();
    });
  });
});
