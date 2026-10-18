import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { PrismaService } from '../prisma/prisma.service';
import { AcademicEnrollmentCreateService } from './academic-enrollment-create.service';
import { runAcademicSerialized } from './academic-parent-lock';
import { updateTermSafely } from './academic-term-write.helper';
import { updateAcademicYearSafely } from './academic-year-write.helper';
import { CourseMaterialsService } from './course-materials.service';
import { CoursesListQueryDto } from './dto/academic.dto';
import { ListSubjectsQueryDto } from './dto/list-subjects-query.dto';
import { ProgramPagesQueryDto } from './dto/program-pages-query.dto';
import { assertEnrollmentIsUngraded } from './enrollment-delete-guard';
import { ProgramPagesController } from './program-pages.controller';
import { ProgramsService } from './programs.service';
import { assertReportCardStudentAccess } from './report-cards/report-card-class-authz.helper';
import { ReportCardsService } from './report-cards/report-cards.service';
import { assertLiveProgramEnrollment } from './research-project-enrollment-guard';
import { subjectCreateData } from './subject-department-write.helper';

function enrollmentPrisma() {
  return {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-a' }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { role: 'registrar', organization_id: 'school-a' },
        ]),
    },
    students: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'student-a',
        organization_id: 'school-a',
      }),
    },
    classes: { findFirst: jest.fn() },
    enrollment_history: {
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
    },
    $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
    $transaction: jest.fn(),
  } as unknown as PrismaService;
}

describe('academic coverage contracts', () => {
  describe('DTO coercion and controller delegation', () => {
    it('coerces bounded subject, course, and program page query values', async () => {
      const subjects = plainToInstance(ListSubjectsQueryDto, {
        page: '2',
        limit: '100',
        isActive: 'false',
      });
      const courses = plainToInstance(CoursesListQueryDto, {
        page: '3',
        limit: '25',
      });
      const programs = plainToInstance(ProgramPagesQueryDto, {
        page: '4',
        limit: '50',
      });

      expect(await validate(subjects)).toHaveLength(0);
      expect(subjects).toMatchObject({ page: 2, limit: 100, isActive: false });
      expect(await validate(courses)).toHaveLength(0);
      expect(courses).toMatchObject({ page: 3, limit: 25 });
      expect(await validate(programs)).toHaveLength(0);
      expect(programs).toMatchObject({ page: 4, limit: 50 });
    });

    it('forwards the authenticated subject and validated page query unchanged', async () => {
      const pages = {
        findPage: jest.fn().mockResolvedValue({ data: [{ id: 'program-a' }] }),
      };
      const controller = new ProgramPagesController(pages as never);
      const query = { organizationId: 'school-a', page: 2, limit: 50 };

      await expect(
        controller.findPage(
          { user: { sub: 'user-a', tenant_id: 'tenant-a' } } as never,
          query,
        ),
      ).resolves.toEqual({ data: [{ id: 'program-a' }] });
      expect(pages.findPage).toHaveBeenCalledWith('user-a', query);
    });
  });

  describe('school-paired enrollment writes', () => {
    it('rejects a student and destination class from different schools', async () => {
      const prisma = enrollmentPrisma();
      (prisma.classes.findFirst as jest.Mock).mockResolvedValue({
        id: 'class-b',
        organization_id: 'school-b',
        capacity: null,
      });
      const service = new AcademicEnrollmentCreateService(prisma);

      await expect(
        service.create('user-a', {
          student_id: 'student-a',
          class_id: 'class-b',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.enrollment_history.create).not.toHaveBeenCalled();
    });

    it('rejects a transfer source class outside the student school', async () => {
      const prisma = enrollmentPrisma();
      (prisma.classes.findFirst as jest.Mock)
        .mockResolvedValueOnce({
          id: 'class-a',
          organization_id: 'school-a',
          capacity: null,
        })
        .mockResolvedValueOnce({
          id: 'class-b',
          organization_id: 'school-b',
          capacity: null,
        });
      const service = new AcademicEnrollmentCreateService(prisma);

      await expect(
        service.create('user-a', {
          student_id: 'student-a',
          class_id: 'class-a',
          transfer_from_class_id: 'class-b',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.enrollment_history.create).not.toHaveBeenCalled();
    });
  });

  describe('serialized academic parent failures', () => {
    it('maps a serializable transaction conflict to a retryable domain conflict', async () => {
      const prisma = {
        $transaction: jest.fn().mockRejectedValue({ code: 'P2034' }),
      } as unknown as PrismaService;

      await expect(
        runAcademicSerialized(prisma, jest.fn()),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('404s an update when the term snapshot has disappeared', async () => {
      const prisma = {
        terms: { findFirst: jest.fn().mockResolvedValue(null) },
      } as unknown as PrismaService;

      await expect(
        updateTermSafely(prisma, 'term-a', 'tenant-a', { name: 'Changed' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('404s when a term disappears after its parent locks are acquired', async () => {
      const prisma: any = {
        terms: {
          findFirst: jest
            .fn()
            .mockResolvedValueOnce({ academic_year_id: 'year-a' })
            .mockResolvedValueOnce(null),
        },
        academic_years: { findFirst: jest.fn() },
        $queryRaw: jest.fn().mockResolvedValue([{ id: 'locked' }]),
      };
      prisma.$transaction = jest.fn((operation) => operation(prisma));

      await expect(
        updateTermSafely(prisma, 'term-a', 'tenant-a', { name: 'Changed' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
    });

    it('404s when an academic year disappears after its row lock', async () => {
      const prisma: any = {
        academic_years: { findFirst: jest.fn().mockResolvedValue(null) },
        terms: { findFirst: jest.fn() },
        $queryRaw: jest.fn().mockResolvedValue([{ id: 'locked' }]),
      };
      prisma.$transaction = jest.fn((operation) => operation(prisma));

      await expect(
        updateAcademicYearSafely(prisma, 'year-a', 'tenant-a', {
          name: 'Changed',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('object and relationship guards', () => {
    it('requires an existing enrollment before evaluating recorded grades', async () => {
      const prisma = {
        student_course_enrollments: {
          findFirst: jest.fn().mockResolvedValue(null),
        },
      } as unknown as PrismaService;

      await expect(
        assertEnrollmentIsUngraded(prisma, 'enrollment-a', 'tenant-a'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects a live program enrollment whose student and program schools differ', async () => {
      const prisma = {
        student_program_enrollments: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'enrollment-a',
            students: { organization_id: 'school-a' },
            programs: { organization_id: 'school-b' },
          }),
        },
      } as unknown as PrismaService;

      await expect(
        assertLiveProgramEnrollment(prisma, 'tenant-a', 'enrollment-a'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a subject write referencing a missing tenant department', async () => {
      const prisma = {
        departments: { findFirst: jest.fn().mockResolvedValue(null) },
      } as unknown as PrismaService;

      await expect(
        subjectCreateData(prisma, 'tenant-a', {
          name: 'Science',
          code: 'SCI',
          department_id: 'missing-department',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('404s a program update before resolving actor scope when the row is absent', async () => {
      const prisma = {
        programs: { findFirst: jest.fn().mockResolvedValue(null) },
      } as unknown as PrismaService;
      const service = new ProgramsService(prisma);

      await expect(
        service.update(
          'program-a',
          'tenant-a',
          { program_name: 'Changed' },
          'admin-a',
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('denies a teacher report read when the academic-year enrollment is absent', async () => {
      const prisma = {
        students: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'student-a',
            profile_id: 'student-user-a',
            organization_id: 'school-a',
          }),
        },
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue([
              { role: 'teacher', organization_id: 'school-a' },
            ]),
        },
        terms: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ academic_year_id: 'year-a' }),
        },
        student_enrollments: { findFirst: jest.fn().mockResolvedValue(null) },
      } as unknown as PrismaService;

      await expect(
        assertReportCardStudentAccess(
          prisma,
          'tenant-a',
          'student-a',
          'term-a',
          'teacher-a',
          ['teacher'] as never,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('404s a bulk report-card run when its authorized roster term vanished', async () => {
      const prisma = {
        student_enrollments: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'enrollment-a',
              student_id: 'student-a',
              students: { id: 'student-a' },
              class_sections: { name: 'A' },
            },
          ]),
        },
        terms: { findFirst: jest.fn().mockResolvedValue(null) },
      } as unknown as PrismaService;
      const service = new ReportCardsService(prisma, {} as never);

      await expect(
        service.generateBulkReportCards('class-a', 'term-a', 'tenant-a'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('course-material role-row contracts', () => {
    function materialPrisma(roleRows: unknown[] = []) {
      return {
        classes: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'class-a',
            organization_id: 'school-a',
          }),
        },
        user_roles: { findMany: jest.fn().mockResolvedValue(roleRows) },
        course_materials: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'material-a',
            organization_id: 'school-a',
            uploaded_by: 'teacher-a',
            file_url: null,
          }),
          create: jest.fn(),
        },
      } as unknown as PrismaService;
    }

    it('requires one authorizing role row before creating class material', async () => {
      const prisma = materialPrisma();
      const service = new CourseMaterialsService(prisma, {} as never);

      await expect(
        service.create(
          { title: 'Notes', class_id: 'class-a' },
          'tenant-a',
          'teacher-a',
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.course_materials.create).not.toHaveBeenCalled();
    });

    it('requires caller identity before deleting material', async () => {
      const prisma = materialPrisma();
      const service = new CourseMaterialsService(prisma, {} as never);

      await expect(
        service.remove('material-a', 'tenant-a'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('requires an authorizing role row before deleting material', async () => {
      const prisma = materialPrisma();
      const service = new CourseMaterialsService(prisma, {} as never);

      await expect(
        service.remove('material-a', 'tenant-a', 'teacher-a'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
