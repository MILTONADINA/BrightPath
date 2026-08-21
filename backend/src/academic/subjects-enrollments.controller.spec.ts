import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { SubjectsEnrollmentsController } from './subjects-enrollments.controller';
import { SubjectsEnrollmentsService } from './subjects-enrollments.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

describe('SubjectsEnrollmentsController', () => {
  let controller: SubjectsEnrollmentsController;

  const mockPrisma = {
    students: { findFirst: jest.fn() },
    student_course_enrollments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      delete: jest.fn(),
      create: jest.fn(),
    },
  };
  const mockEnrollments = { enroll: jest.fn() };
  const req = { user: { sub: 'u-1', tenant_id: 't-1' } } as never;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SubjectsEnrollmentsController],
      providers: [
        { provide: PrismaService, useValue: mockPrisma },
        { provide: SubjectsEnrollmentsService, useValue: mockEnrollments },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(SubjectsEnrollmentsController);
  });

  afterEach(() => jest.clearAllMocks());

  // ---- R5-07: cross-tenant read of any student's enrollments ----
  describe('getStudentEnrollments (R5-07)', () => {
    it('scopes the enrollment read by the caller tenant', async () => {
      mockPrisma.student_course_enrollments.findMany.mockResolvedValue([]);

      await controller.getStudentEnrollments(req, 's-1');

      expect(
        mockPrisma.student_course_enrollments.findMany,
      ).toHaveBeenCalledWith({
        where: { student_id: 's-1', tenant_id: 't-1' },
        include: { courses: true },
        take: 500,
      });
    });

    it('never queries without a tenant_id filter', async () => {
      mockPrisma.student_course_enrollments.findMany.mockResolvedValue([]);

      await controller.getStudentEnrollments(req, 's-foreign');

      const arg =
        mockPrisma.student_course_enrollments.findMany.mock.calls[0][0];
      // The bare { student_id } shape (the vulnerable form) must NOT be used.
      expect(arg.where).toHaveProperty('tenant_id', 't-1');
    });
  });

  // ---- R5-06: cross-tenant hard DELETE of any enrollment by id ----
  describe('withdrawStudent (R5-06)', () => {
    it('hard-deletes only after a tenant-scoped existence check', async () => {
      mockPrisma.student_course_enrollments.findFirst.mockResolvedValue({
        id: 'e-1',
      });
      mockPrisma.student_course_enrollments.delete.mockResolvedValue({
        id: 'e-1',
      });

      await controller.withdrawStudent(req, 'e-1');

      expect(
        mockPrisma.student_course_enrollments.findFirst,
      ).toHaveBeenCalledWith({
        where: { id: 'e-1', tenant_id: 't-1' },
        // grade/credits_earned are selected too: the delete is refused when
        // either is recorded (see enrollment-delete-guard).
        select: { id: true, grade: true, credits_earned: true },
      });
      expect(mockPrisma.student_course_enrollments.delete).toHaveBeenCalledWith(
        {
          where: { id: 'e-1' },
        },
      );
    });

    it('REGRESSION: refuses to erase an enrollment carrying a grade', async () => {
      // student_course_enrollments has NO deleted_at, and grade/credits_earned
      // feed cumulative GPA + the transcript. Deleting a graded row rewrites a
      // student's academic standing with no recovery path.
      mockPrisma.student_course_enrollments.findFirst.mockResolvedValue({
        id: 'e-1',
        grade: 'B+',
        credits_earned: null,
      });

      await expect(controller.withdrawStudent(req, 'e-1')).rejects.toThrow(
        /recorded grade B\+/,
      );
      expect(
        mockPrisma.student_course_enrollments.delete,
      ).not.toHaveBeenCalled();
    });

    it('REGRESSION: refuses when only credits were awarded', async () => {
      mockPrisma.student_course_enrollments.findFirst.mockResolvedValue({
        id: 'e-1',
        grade: null,
        credits_earned: 3.5,
      });

      await expect(controller.withdrawStudent(req, 'e-1')).rejects.toThrow(
        /3\.5 credit/,
      );
      expect(
        mockPrisma.student_course_enrollments.delete,
      ).not.toHaveBeenCalled();
    });

    it('points the caller at the withdraw route that keeps history', async () => {
      mockPrisma.student_course_enrollments.findFirst.mockResolvedValue({
        id: 'e-1',
        grade: 'A',
        credits_earned: 4,
      });
      await expect(controller.withdrawStudent(req, 'e-1')).rejects.toThrow(
        /withdraw/,
      );
    });

    it('still deletes an ungraded enrollment — the data-entry mistake path', async () => {
      mockPrisma.student_course_enrollments.findFirst.mockResolvedValue({
        id: 'e-1',
        grade: null,
        credits_earned: null,
      });
      mockPrisma.student_course_enrollments.delete.mockResolvedValue({
        id: 'e-1',
      });
      await controller.withdrawStudent(req, 'e-1');
      expect(mockPrisma.student_course_enrollments.delete).toHaveBeenCalled();
    });

    it('treats an empty-string grade as ungraded, not as a recorded mark', async () => {
      mockPrisma.student_course_enrollments.findFirst.mockResolvedValue({
        id: 'e-1',
        grade: '',
        credits_earned: null,
      });
      mockPrisma.student_course_enrollments.delete.mockResolvedValue({
        id: 'e-1',
      });
      await controller.withdrawStudent(req, 'e-1');
      expect(mockPrisma.student_course_enrollments.delete).toHaveBeenCalled();
    });

    it('404s and does NOT delete a foreign-tenant enrollment', async () => {
      // Enrollment belongs to another tenant -> tenant-scoped lookup misses.
      mockPrisma.student_course_enrollments.findFirst.mockResolvedValue(null);

      await expect(
        controller.withdrawStudent(req, 'e-foreign'),
      ).rejects.toThrow(NotFoundException);

      expect(
        mockPrisma.student_course_enrollments.delete,
      ).not.toHaveBeenCalled();
    });
  });

  // ---- R16-01: cross-tenant FK-on-create via the body studentId ----
  describe('enrollStudent (R16-01)', () => {
    it('delegates to the service with the caller tenant and body', async () => {
      mockEnrollments.enroll.mockResolvedValue({ id: 'enr-1' });

      const result = await controller.enrollStudent(req, {
        studentId: 's-1',
        courseId: 'c-1',
      } as never);

      expect(result).toEqual({ id: 'enr-1' });
      expect(mockEnrollments.enroll).toHaveBeenCalledWith('t-1', {
        studentId: 's-1',
        courseId: 'c-1',
      });
    });

    it('propagates a service NotFoundException (foreign / deleted student)', async () => {
      mockEnrollments.enroll.mockRejectedValue(
        new NotFoundException('Student not found'),
      );

      await expect(
        controller.enrollStudent(req, {
          studentId: 'foreign-stu',
          courseId: 'c-1',
        } as never),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
