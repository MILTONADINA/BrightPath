import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { TeacherService } from './teacher.service';
import { TeacherClassesService } from './teacher-classes.service';
import { fixture, type DeepPartial } from '../auth/refusal-proof.spec-helper';
import { TeacherAssessmentsService } from './teacher-assessments.service';
import { TeacherLmsService } from './teacher-lms.service';
import { TeacherGradesService } from './teacher-grades.service';
import { TeacherGradesReadsService } from './teacher-grades-reads.service';
import { GradesOwnershipService } from '../grades/grades-ownership.service';
import { AuditService } from '../audit/audit.service';
import { TeacherStudentsService } from './teacher-students.service';
import { TeacherParentsService } from './teacher-parents.service';
import { PrismaService } from '../prisma/prisma.service';
import { teacherCallerFromRequest } from './teacher-caller';
import { assertCallerOwnsClass } from './teacher-class-ownership';
import { loadEffectiveTeachingAssignments } from './teacher-effective-assignment.helper';
import { staffedAt } from './teaching-assignee.spec-helper';

describe('TeacherService', () => {
  let service: TeacherService;

  const mockPrismaService: any = {
    $queryRaw: jest.fn().mockResolvedValue([
      {
        id: 'assessment-1',
        status: 'draft',
        max_marks: 100,
        max_marks_exact: '100',
      },
    ]),
    $executeRaw: jest.fn().mockResolvedValue(1),
    staff: {
      findFirst: jest.fn(),
    },
    // R70-09: getTimetable/getDashboard now resolve the tenant timezone via
    // tenants.findUnique; null → 'UTC' so the weekday matches the UTC test env.
    tenants: {
      findUnique: jest.fn().mockResolvedValue(null),
    },
    timetable_entries: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      groupBy: jest.fn(),
      count: jest.fn(),
    },
    student_enrollments: {
      // saveGrades resolveEnrolledSections maps each student → their section.
      // Echo the requested ids back under class-1 so the happy path resolves.
      findMany: jest.fn().mockImplementation(({ where }: any) => {
        const ids = where.student_id?.in ?? [];
        return Promise.resolve(
          ids.map((id: string) => ({
            student_id: id,
            class_section_id: 'class-1',
            term_id: 'term-1',
            class_sections: {
              classes: { organization_id: 'organization-1' },
              class_id: 'class-1',
            },
          })),
        );
      }),
      count: jest.fn(),
    },
    lms_assignments: {
      findMany: jest.fn(),
      create: jest.fn(),
      count: jest.fn(),
    },
    assignment_submissions: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
    grades: {
      findMany: jest.fn(),
      // getAnalyticsPerformance aggregates over the FULL set (no row cap) via
      // two grouped queries: _avg marks_obtained + total _count, and a
      // gte-50 filtered _count for the pass fraction.
      groupBy: jest.fn().mockResolvedValue([]),
      upsert: jest.fn(),
      count: jest.fn(),
      // saveGrades pre-checks for verified grades (assertNoVerifiedGrades).
      findFirst: jest.fn().mockResolvedValue(null),
    },
    assessments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      deleteMany: jest.fn(),
      updateMany: jest.fn(),
    },
    terms: {
      findFirst: jest.fn(),
    },
    subjects: {
      findFirst: jest.fn(),
    },
    class_sections: {
      findFirst: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
    },
    user_roles: {
      findMany: jest.fn().mockResolvedValue([
        { role: 'teacher', organization_id: null },
        { role: 'admin', organization_id: null },
      ]),
    },
    // R12-04 sibling: createHomework FK-validates class_id (classes) + subject_id.
    classes: {
      findFirst: jest.fn(),
    },
    student_guardians: {
      findMany: jest.fn(),
    },
    guardians: {
      findMany: jest.fn(),
    },
    // R16-01: saveGrades FK-guards every student_id. Echo the requested ids back
    // (all owned) so the existing happy-path saveGrades test reaches the upsert.
    students: {
      findMany: jest.fn().mockImplementation(({ where }: any) => {
        const ids = where.id?.in ?? [];
        return Promise.resolve(ids.map((id: string) => ({ id })));
      }),
    },
    // Object-level authz (R88): saveGrades/deleteAssessment derive teacher
    // ownership from class_subjects.teacher_id. Default: assigned (truthy).
    class_subjects: {
      findFirst: jest.fn().mockResolvedValue({ id: 'cs-1' }),
      findMany: jest.fn().mockResolvedValue([{ class_section_id: 'class-1' }]),
    },
    course_materials: { count: jest.fn().mockResolvedValue(0) },
    // deleteAssessment now routes through deleteAssessmentWithoutGrades, which
    // holds SELECT ... FOR UPDATE on the assessment across the grade count and
    // the delete — a grade committed in between was previously cascade-erased
    // while both requests reported success. Individual tests override this to
    // exercise the array form.
    $transaction: jest.fn((arg: unknown) =>
      typeof arg === 'function'
        ? (arg as (tx: unknown) => unknown)(mockPrismaService)
        : Promise.all(arg as Promise<unknown>[]),
    ),
  };
  staffedAt(mockPrismaService, 'organization-1', 'school-a', 'school-b');

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TeacherService,
        TeacherClassesService,
        TeacherAssessmentsService,
        TeacherLmsService,
        TeacherGradesService,
        TeacherGradesReadsService,
        TeacherStudentsService,
        TeacherParentsService,
        GradesOwnershipService,
        { provide: AuditService, useValue: { log: jest.fn() } },
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<TeacherService>(TeacherService);
    mockPrismaService.assessments.findFirst.mockReset().mockResolvedValue(null);
    mockPrismaService.$queryRaw.mockReset().mockResolvedValue([
      {
        id: 'assessment-1',
        status: 'draft',
        max_marks: 100,
        max_marks_exact: '100',
      },
    ]);
    mockPrismaService.$executeRaw.mockReset().mockResolvedValue(1);
    mockPrismaService.$transaction.mockImplementation((arg: unknown) =>
      typeof arg === 'function'
        ? (arg as (tx: unknown) => unknown)(mockPrismaService)
        : Promise.all(arg as Promise<unknown>[]),
    );
    // R16-01: re-establish the saveGrades FK-guard default (cleared in afterEach):
    // echo the requested student ids back so all are treated as in-tenant.
    mockPrismaService.students.findMany.mockImplementation(({ where }: any) => {
      const ids = where.id?.in ?? [];
      return Promise.resolve(ids.map((id: string) => ({ id })));
    });
    // saveGrades resolveEnrolledSections: echo requested student ids → section
    // (re-established after afterEach clears implementations).
    mockPrismaService.student_enrollments.findMany.mockImplementation(
      ({ where }: any) => {
        const ids = where.student_id?.in ?? [];
        return Promise.resolve(
          ids.map((id: string) => ({
            student_id: id,
            class_section_id: 'class-1',
            term_id: 'term-1',
            class_sections: {
              classes: { organization_id: 'organization-1' },
              class_id: 'class-1',
            },
          })),
        );
      },
    );
    // R88: re-establish the "teacher is assigned" default cleared in afterEach.
    mockPrismaService.class_subjects.findFirst.mockResolvedValue({
      id: 'cs-1',
      class_section_id: 'class-1',
    });
    mockPrismaService.class_sections.findFirst.mockImplementation(
      ({ where }: any) => ({
        id: where.id,
        class_id: where.id,
        classes: { organization_id: 'organization-1' },
        programs: null,
      }),
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getStaffRecord', () => {
    it('should return staff record for user', async () => {
      const mockStaff = {
        id: 'staff-1',
        user_id: 'user-1',
        profiles: { full_name: 'Mr. Smith' },
      };
      mockPrismaService.staff.findFirst.mockResolvedValue(mockStaff);

      const result = await service.getStaffRecord('user-1', 'tenant-1');

      expect(result).toEqual(mockStaff);
      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: 'user-1', tenant_id: 'tenant-1', deleted_at: null },
        }),
      );
    });

    it('should return null when staff not found', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      const result = await service.getStaffRecord('user-1', 'tenant-1');

      expect(result).toBeNull();
    });
  });

  describe('getTeacherClasses', () => {
    it('should throw NotFoundException when teacher record not found', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.getTeacherClasses('user-1', 'tenant-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should return distinct class-subject combinations for teacher', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          class_section_id: 'class-1',
          subject_id: 'subj-1',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            id: 'class-1',
            name: 'Form 1A',
            grade_levels: { name: 'Form 1' },
          },
          subjects: { id: 'subj-1', name: 'Mathematics', code: 'MATH' },
        },
      ]);

      const result = await service.getTeacherClasses('user-1', 'tenant-1');

      expect(result).toHaveLength(1);
      expect(result[0].subjects?.name).toBe('Mathematics');
    });

    it('INV-TRUTH-004 de-duplicates complete class-subject pairs after a duplicate prefix', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      const repeated = {
        class_section_id: 'class-1',
        subject_id: 'subj-1',
        class_sections: {
          classes: { organization_id: 'organization-1' },
          id: 'class-1',
          name: 'Form 1A',
          grade_levels: { name: 'Form 1' },
        },
        subjects: { id: 'subj-1', name: 'Math', code: 'MATH' },
      };
      const rawRows = [
        ...Array.from({ length: 100 }, () => repeated),
        {
          class_section_id: 'class-after-prefix',
          subject_id: 'subj-after-prefix',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            id: 'class-after-prefix',
            name: 'Form 1B',
            grade_levels: { name: 'Form 1' },
          },
          subjects: {
            id: 'subj-after-prefix',
            name: 'Science',
            code: 'SCI',
          },
        },
      ];
      mockPrismaService.timetable_entries.findMany.mockImplementation(
        async (args: any) => {
          // Prisma applies native distinct in JS after the raw query take.
          const fetched = args.take ? rawRows.slice(0, args.take) : rawRows;
          const seen = new Set<string>();
          return fetched.filter((row) => {
            const key = `${row.class_section_id}:${row.subject_id}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });
        },
      );

      const result = await service.getTeacherClasses('user-1', 'tenant-1');

      expect(result.map((row) => row.class_section_id)).toEqual([
        'class-1',
        'class-after-prefix',
      ]);
      expect(
        mockPrismaService.timetable_entries.findMany.mock.calls[0][0],
      ).not.toHaveProperty('take');
    });
  });

  describe('createHomework', () => {
    beforeEach(() => {
      // R12-04 sibling: the FK lookups resolve in-tenant on the happy path.
      mockPrismaService.classes.findFirst.mockResolvedValue({ id: 'class-1' });
      mockPrismaService.subjects.findFirst.mockResolvedValue({ id: 'subj-1' });
      mockPrismaService.class_subjects.findMany.mockResolvedValue([
        {
          class_section_id: 'class-1',
          subject_id: 'subj-1',
          class_sections: {
            id: 'class-1',
            class_id: 'class-1',
            classes: { organization_id: 'organization-1' },
          },
          subjects: { id: 'subj-1', name: 'Math', code: 'MATH' },
        },
      ]);
    });
    afterEach(() =>
      mockPrismaService.class_subjects.findMany.mockResolvedValue([]),
    );

    it('should create a homework assignment', async () => {
      const homeworkData = {
        title: 'Chapter 5 Exercises',
        class_id: 'class-1',
        subject_id: 'subj-1',
        created_by: 'user-1',
        tenant_id: 'tenant-1',
        roles: ['teacher'],
      };
      const mockAssignment = { id: 'hw-1', ...homeworkData };
      mockPrismaService.lms_assignments.create.mockResolvedValue(
        mockAssignment,
      );

      const result = await service.createHomework(homeworkData);

      expect(result.id).toBe('hw-1');
      expect(mockPrismaService.lms_assignments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            title: 'Chapter 5 Exercises',
            tenant_id: 'tenant-1',
          }),
        }),
      );
    });
  });

  describe('getCurrentTerm', () => {
    it('should return the current active term for tenant', async () => {
      const mockTerm = { id: 'term-1', name: 'Term 1', is_current: true };
      mockPrismaService.terms.findFirst.mockResolvedValue(mockTerm);

      const result = await service.getCurrentTerm('tenant-1');

      expect(result).toEqual(mockTerm);
      expect(mockPrismaService.terms.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: 'tenant-1' }),
        }),
      );
    });

    it('should return null when no current term exists', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue(null);

      const result = await service.getCurrentTerm('tenant-1');

      expect(result).toBeNull();
    });
  });

  describe('saveGrades', () => {
    beforeEach(() => {
      // FR-004: the route needs a current BP-GRADE-DRAFT-001 grant (a teacher
      // grant) in the assessment's school before any narrowing below; every
      // caller in this block holds one in organization-1. The no-grant and
      // sibling-school refusals are in teacher-save-grades-draft-grant.FR-004.spec.ts.
      mockPrismaService.access_grants = {
        findMany: jest.fn(({ where }: any) =>
          Promise.resolve([
            {
              id: `grant-${where.principal_id}`,
              organization_id: 'organization-1',
              role: 'teacher',
            },
          ]),
        ),
      };
      mockPrismaService.access_grant_revocations = {
        findMany: jest.fn().mockResolvedValue([]),
      };
      mockPrismaService.organizations = {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'organization-1',
            type: 'school',
            is_active: true,
            archived_at: null,
          },
        ]),
      };
      mockPrismaService.assessments.findMany.mockResolvedValue([
        { id: 'assessment-1' },
      ]);
      mockPrismaService.class_subjects.findMany.mockResolvedValue([
        {
          class_section_id: 'class-1',
          subject_id: 'subj-1',
          class_sections: {
            id: 'class-1',
            class_id: 'class-1',
            classes: { organization_id: 'organization-1' },
          },
          subjects: { id: 'subj-1', name: 'Math', code: 'MATH' },
        },
      ]);
    });
    afterEach(() => {
      mockPrismaService.class_subjects.findMany.mockResolvedValue([]);
      mockPrismaService.assessments.findMany.mockReset();
    });
    it('should throw NotFoundException when assessment not found', async () => {
      mockPrismaService.assessments.findFirst.mockResolvedValue(null);

      await expect(
        service.saveGrades(
          'assessment-1',
          [{ student_id: 'student-1', marks: 80 }],
          'user-1',
          'tenant-1',
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when assessment is missing required fields', async () => {
      mockPrismaService.assessments.findFirst.mockResolvedValue({
        id: 'assessment-1',
        tenant_id: 'tenant-1',
        term_id: null,
        subject_id: null,
        class_section_id: null,
      });

      await expect(
        service.saveGrades(
          'assessment-1',
          [{ student_id: 'student-1', marks: 80 }],
          'user-1',
          'tenant-1',
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should upsert grades for each student', async () => {
      mockPrismaService.assessments.findFirst.mockResolvedValue({
        id: 'assessment-1',
        tenant_id: 'tenant-1',
        term_id: 'term-1',
        subject_id: 'subj-1',
        class_section_id: 'class-1',
        class_sections: { classes: { organization_id: 'organization-1' } },
        max_marks: 100,
      });
      // $transaction receives an array of PrismaPromise and resolves them
      // Interactive Serializable tx: run the callback against the mock.
      mockPrismaService.$transaction.mockImplementation(async (fn: any) =>
        typeof fn === 'function' ? fn(mockPrismaService) : Promise.all(fn),
      );
      mockPrismaService.grades.upsert.mockResolvedValue({});

      const result = await service.saveGrades(
        'assessment-1',
        [
          { student_id: 'student-1', marks: 85, grade: 'A' },
          { student_id: 'student-2', marks: 60, grade: 'B' },
        ],
        'user-1',
        'tenant-1',
        ['teacher'],
      );

      expect(result).toEqual({ success: true });
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
      // One upsert per student, inside the transaction.
      expect(mockPrismaService.grades.upsert).toHaveBeenCalledTimes(2);
    });

    // R88 object-level authz: a teacher NOT assigned to the class+subject
    // (class_subjects.findFirst → null) gets 403 and NEVER writes.
    it('rejects a non-owner teacher (403) and never writes', async () => {
      mockPrismaService.assessments.findFirst.mockResolvedValue({
        id: 'assessment-1',
        tenant_id: 'tenant-1',
        term_id: 'term-1',
        subject_id: 'subj-1',
        class_section_id: 'class-1',
        class_sections: { classes: { organization_id: 'organization-1' } },
        max_marks: 100,
      });
      mockPrismaService.class_subjects.findFirst.mockResolvedValue(null);
      mockPrismaService.class_subjects.findMany.mockResolvedValue([]);

      await expect(
        service.saveGrades(
          'assessment-1',
          [{ student_id: 'student-1', marks: 80 }],
          'other-teacher',
          'tenant-1',
          ['teacher'],
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
      expect(mockPrismaService.grades.upsert).not.toHaveBeenCalled();
    });

    // Privileged role bypasses the assignment check (narrowing only; the
    // BP-GRADE-DRAFT-001 grant set up above is still required).
    it('allows an admin (privileged) holding the draft grant to save even if unassigned', async () => {
      mockPrismaService.assessments.findFirst.mockResolvedValue({
        id: 'assessment-1',
        tenant_id: 'tenant-1',
        term_id: 'term-1',
        subject_id: 'subj-1',
        class_section_id: 'class-1',
        class_sections: { classes: { organization_id: 'organization-1' } },
        max_marks: 100,
      });
      mockPrismaService.class_subjects.findFirst.mockResolvedValue(null);
      // ...Once: a persistent mockResolvedValue here leaked into every later
      // test, so any code that moved inside a transaction silently received
      // [{}] instead of running its callback. jest.clearAllMocks() clears calls
      // but NOT implementations, so this has to be scoped to this test.
      mockPrismaService.$transaction.mockResolvedValueOnce([{}]);

      const result = await service.saveGrades(
        'assessment-1',
        [{ student_id: 'student-1', marks: 80 }],
        'admin-user',
        'tenant-1',
        ['admin'],
      );
      expect(result).toEqual({ success: true });
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
    });
  });

  describe('getAssignmentStats', () => {
    it('should return assignment statistics for teacher', async () => {
      mockPrismaService.lms_assignments.count.mockResolvedValue(10);
      mockPrismaService.assignment_submissions.count
        .mockResolvedValueOnce(6) // graded
        .mockResolvedValueOnce(4); // pending

      const result = await service.getAssignmentStats('user-1', 'tenant-1');

      expect(result.total).toBe(10);
      expect(result.graded).toBe(6);
      expect(result.pending).toBe(4);
      // pending = turned-in-but-ungraded; there is no 'pending' status, so it
      // must count 'submitted' + 'late' (submit stamps those; grade -> 'graded').
      expect(
        mockPrismaService.assignment_submissions.count,
      ).toHaveBeenLastCalledWith({
        where: {
          lms_assignments: { created_by: 'user-1', tenant_id: 'tenant-1' },
          status: { in: ['submitted', 'late'] },
        },
      });
    });
  });

  describe('getClassRoster', () => {
    it('should return student roster for a class', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([
        {
          id: 'enroll-1',
          student_id: 'student-1',
          students: {
            admission_number: 'ADM001',
            profiles: { full_name: 'Alice Johnson' },
          },
        },
      ]);

      const result = await service.getClassRoster('class-1', 'tenant-1');

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Alice Johnson');
      expect(result[0].admission_number).toBe('ADM001');
      // The roster query keeps its soft-delete and enrolled-status filters and
      // both scope predicates (INV-TENANCY-001). The refusal test for missing ids
      // replaced the only other assertion of this filter.
      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: {
            deleted_at: null,
            class_section_id: 'class-1',
            tenant_id: 'tenant-1',
            status: { in: ['active', 'enrolled'] },
          },
        }),
      );
    });

    it('should handle missing profile gracefully', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([
        {
          id: 'enroll-1',
          student_id: 'student-1',
          students: { admission_number: null, profiles: null },
        },
      ]);

      const result = await service.getClassRoster('class-1', 'tenant-1');

      expect(result[0].name).toBe('');
    });
  });

  describe('getTeacherStats', () => {
    it('should return all teacher statistics', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.groupBy.mockResolvedValue([
        { class_section_id: 'c1' },
        { class_section_id: 'c2' },
      ]);
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          class_section_id: 'c1',
          class_sections: { classes: { organization_id: 'organization-1' } },
          subject_id: 's1',
        },
        {
          class_section_id: 'c2',
          class_sections: { classes: { organization_id: 'organization-1' } },
          subject_id: 's2',
        },
      ]);
      mockPrismaService.student_enrollments.count.mockResolvedValue(45);
      mockPrismaService.assignment_submissions.count.mockResolvedValue(3);
      mockPrismaService.timetable_entries.count.mockResolvedValue(4);

      const result = await service.getTeacherStats('user-1', 'tenant-1');

      expect(result.classCount).toBe(2);
      expect(result.studentCount).toBe(45);
      expect(result.pendingAssignments).toBe(3);
      expect(result.upcomingClasses).toBe(4);
      // pendingAssignments = the grading backlog: turned-in-but-ungraded rows.
      // There is no 'pending' status — must count 'submitted' + 'late'.
      expect(
        mockPrismaService.assignment_submissions.count,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: { in: ['submitted', 'late'] },
          }),
        }),
      );
      // upcomingClasses must query with a LOWERCASE weekday — day_of_week is
      // stored lowercase, so a capitalized "Monday" would always count 0.
      const statsCountArg =
        mockPrismaService.timetable_entries.count.mock.calls.at(-1)![0];
      expect(statsCountArg.where.day_of_week).toMatch(/^[a-z]+$/);
    });

    // STATUS DRIFT: studentCount must match BOTH the canonical 'enrolled' and
    // the legacy 'active' value, else prod rows written with 'active' are
    // silently dropped and the dashboard undercounts.
    it('counts enrollments with both legacy and canonical statuses', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.groupBy.mockResolvedValue([]);
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          class_section_id: 'c1',
          class_sections: { classes: { organization_id: 'organization-1' } },
          subject_id: 's1',
        },
      ]);
      mockPrismaService.student_enrollments.count.mockResolvedValue(0);
      mockPrismaService.assignment_submissions.count.mockResolvedValue(0);
      mockPrismaService.timetable_entries.count.mockResolvedValue(0);

      await service.getTeacherStats('user-1', 'tenant-1');

      expect(mockPrismaService.student_enrollments.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: { in: ['active', 'enrolled'] },
          }),
        }),
      );
    });

    it('should throw NotFoundException when staff not found', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.getTeacherStats('user-1', 'tenant-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getTimetable', () => {
    it('should return timetable entries for current day', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          id: 'e-1',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            name: 'Form 1A',
          },
          subjects: { name: 'Math' },
        },
      ]);

      const result = await service.getTimetable('user-1', 'tenant-1');

      expect(result).toHaveLength(1);
    });

    it('should accept specific date parameter', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([]);

      await service.getTimetable('user-1', 'tenant-1', '2026-04-06');

      // 2026-04-06 is a Monday — day_of_week is stored lowercase, so the query
      // must use 'monday' (a capitalized "Monday" would never match).
      expect(mockPrismaService.timetable_entries.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            day_of_week: 'monday',
          }),
        }),
      );
    });

    it('should throw NotFoundException when staff not found', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(service.getTimetable('user-1', 'tenant-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getTeacherStudents', () => {
    it('should return students from all teacher classes', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        { class_section_id: 'c1' },
        { class_section_id: 'c2' },
      ]);
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([
        {
          student_id: 's1',
          students: { profiles: { full_name: 'Alice' } },
          class_sections: {
            classes: { organization_id: 'organization-1' },
            name: 'Form 1A',
          },
        },
        {
          student_id: 's2',
          students: { profiles: { full_name: 'Bob' } },
          class_sections: {
            classes: { organization_id: 'organization-1' },
            name: 'Form 1B',
          },
        },
      ]);

      const result = await service.getTeacherStudents('user-1', 'tenant-1');

      expect(result).toHaveLength(2);
    });

    // STATUS DRIFT: the roster filter must match BOTH 'enrolled' and legacy
    // 'active', else students whose enrollment row still carries 'active' are
    // dropped from the teacher's roster.
    it('filters roster on both legacy and canonical enrollment statuses', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        { class_section_id: 'c1' },
      ]);
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);

      await service.getTeacherStudents('user-1', 'tenant-1');

      const arg =
        mockPrismaService.student_enrollments.findMany.mock.calls[0][0];
      expect(arg.where.status).toEqual({ in: ['active', 'enrolled'] });
    });

    // SECURITY: the OUTER students row must be clamped to identity fields — a
    // bare include leaked the full students row (PII) to TEACHER/ADMIN.
    it('clamps the embedded students row to identity fields (no PII)', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        { class_section_id: 'c1' },
      ]);
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);

      await service.getTeacherStudents('user-1', 'tenant-1');

      const arg =
        mockPrismaService.student_enrollments.findMany.mock.calls[0][0];
      const studentsEmbed = arg.include.students;
      expect(studentsEmbed.select).toEqual({
        id: true,
        first_name: true,
        last_name: true,
        admission_number: true,
        profiles: { select: { full_name: true } },
      });
      expect(studentsEmbed.include).toBeUndefined();
      for (const col of [
        'national_id',
        'date_of_birth',
        'guardian_email',
        'guardian_phone',
        'special_needs',
        'notes',
        'address',
      ]) {
        expect(studentsEmbed.select[col]).toBeUndefined();
      }
    });

    it('should throw NotFoundException when staff not found', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.getTeacherStudents('user-1', 'tenant-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getTeacherAssignments', () => {
    it('should return assignments created by teacher', async () => {
      mockPrismaService.lms_assignments.findMany.mockResolvedValue([
        {
          id: 'hw-1',
          title: 'Chapter 1',
          classes: { name: 'Form 1A' },
          subjects: { name: 'Math' },
        },
      ]);

      const result = await service.getTeacherAssignments('user-1', 'tenant-1');

      expect(result).toHaveLength(1);
      expect(mockPrismaService.lms_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { created_by: 'user-1', tenant_id: 'tenant-1' },
        }),
      );
    });
  });

  describe('getLMSStats', () => {
    it('should return LMS statistics', async () => {
      mockPrismaService.lms_assignments.count.mockResolvedValue(15);
      mockPrismaService.assignment_submissions.count.mockResolvedValue(5);

      const result = await service.getLMSStats('user-1', 'tenant-1');

      expect(result.assignments).toBe(15);
      expect(result.pendingSubmissions).toBe(5);
      expect(result.forumPosts).toBe(0);
      expect(result.materials).toBe(0);
    });
  });

  describe('getTeacherMaterials', () => {
    it('should return empty array', () => {
      const result = service.getTeacherMaterials('user-1');

      expect(result).toEqual([]);
    });
  });

  describe('getRecentAssignments', () => {
    it('should return recent assignments with default limit', async () => {
      mockPrismaService.lms_assignments.findMany.mockResolvedValue([
        { id: 'hw-1' },
      ]);

      const result = await service.getRecentAssignments('user-1', 'tenant-1');

      expect(result).toHaveLength(1);
      expect(mockPrismaService.lms_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 5 }),
      );
    });

    it('should respect custom limit', async () => {
      mockPrismaService.lms_assignments.findMany.mockResolvedValue([]);

      await service.getRecentAssignments('user-1', 'tenant-1', 10);

      expect(mockPrismaService.lms_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 10 }),
      );
    });
  });

  describe('getRecentSubmissions', () => {
    it('should return recent submissions', async () => {
      mockPrismaService.assignment_submissions.findMany.mockResolvedValue([
        {
          id: 'sub-1',
          lms_assignments: { title: 'HW1' },
          students: { profiles: { full_name: 'Alice' } },
        },
      ]);

      const result = await service.getRecentSubmissions('user-1', 'tenant-1');

      expect(result).toHaveLength(1);
    });
  });

  describe('getHomework', () => {
    it('should return homework for teacher', async () => {
      mockPrismaService.lms_assignments.findMany.mockResolvedValue([
        { id: 'hw-1' },
      ]);

      const result = await service.getHomework('user-1', 'tenant-1');

      expect(result).toHaveLength(1);
    });

    it('should filter by classId when provided', async () => {
      mockPrismaService.lms_assignments.findMany.mockResolvedValue([]);

      await service.getHomework('user-1', 'tenant-1', 'class-1');

      expect(mockPrismaService.lms_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ class_id: 'class-1' }),
        }),
      );
    });
  });

  describe('getMyClasses', () => {
    it('should return mapped class data with student counts', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          class_section_id: 'cs-1',
          subject_id: 'subj-1',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            id: 'cs-1',
            name: 'Form 1A',
            grade_levels: { name: 'Form 1' },
            _count: { student_enrollments: 30 },
          },
          subjects: { id: 'subj-1', name: 'Mathematics' },
        },
      ]);

      const result = await service.getMyClasses('user-1', 'tenant-1');

      expect(result).toHaveLength(1);
      expect(result[0].class_name).toBe('Form 1A');
      expect(result[0].subject_name).toBe('Mathematics');
      expect(result[0].grade_level_name).toBe('Form 1');
      expect(result[0].student_count).toBe(30);
    });

    it('should handle missing _count gracefully', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          class_section_id: 'cs-1',
          subject_id: 'subj-1',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            id: 'cs-1',
            name: 'Form 1A',
            grade_levels: null,
            _count: undefined,
          },
          subjects: { id: 'subj-1', name: 'Math' },
        },
      ]);

      const result = await service.getMyClasses('user-1', 'tenant-1');

      expect(result[0].student_count).toBe(0);
    });
  });

  describe('getTeacherSubjects', () => {
    it('should return distinct subjects for teacher', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          class_section_id: 'class-1',
          class_sections: { classes: { organization_id: 'organization-1' } },
          subject_id: 'subj-1',
          subjects: {
            id: 'subj-1',
            name: 'Math',
            code: 'MATH',
            category: 'core',
          },
        },
        {
          class_section_id: 'class-2',
          class_sections: { classes: { organization_id: 'organization-1' } },
          subject_id: 'subj-2',
          subjects: {
            id: 'subj-2',
            name: 'English',
            code: 'ENG',
            category: null,
          },
        },
      ]);

      const result = await service.getTeacherSubjects('user-1', 'tenant-1');

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        id: 'subj-1',
        name: 'Math',
        code: 'MATH',
        category: 'core',
        subject_id: 'subj-1',
      });
    });

    it('INV-TRUTH-004 de-duplicates the complete subject set after a duplicate prefix', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      const repeated = {
        class_section_id: 'class-1',
        class_sections: { classes: { organization_id: 'organization-1' } },
        subject_id: 'subj-1',
        subjects: {
          id: 'subj-1',
          name: 'Math',
          code: 'MATH',
          category: 'core',
        },
      };
      const rawRows = [
        ...Array.from({ length: 100 }, () => repeated),
        {
          class_section_id: 'class-after-prefix',
          class_sections: { classes: { organization_id: 'organization-1' } },
          subject_id: 'subj-after-prefix',
          subjects: {
            id: 'subj-after-prefix',
            name: 'Science',
            code: 'SCI',
            category: 'core',
          },
        },
      ];
      mockPrismaService.timetable_entries.findMany.mockImplementation(
        async (args: any) => {
          // Prisma applies native distinct in JS after the raw query take.
          const fetched = args.take ? rawRows.slice(0, args.take) : rawRows;
          const seen = new Set<string>();
          return fetched.filter((row) => {
            if (seen.has(row.subject_id)) return false;
            seen.add(row.subject_id);
            return true;
          });
        },
      );

      const result = await service.getTeacherSubjects('user-1', 'tenant-1');

      expect(result.map((subject) => subject.id)).toEqual([
        'subj-1',
        'subj-after-prefix',
      ]);
      expect(
        mockPrismaService.timetable_entries.findMany.mock.calls[0][0],
      ).not.toHaveProperty('take');
    });

    it('falls back to empty/null fields when subject relation is absent', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          class_section_id: 'class-9',
          class_sections: { classes: { organization_id: 'organization-1' } },
          subject_id: 'subj-9',
          subjects: null,
        },
      ]);

      const result = await service.getTeacherSubjects('user-1', 'tenant-1');

      expect(result[0]).toEqual({
        id: 'subj-9',
        name: '',
        code: '',
        category: null,
        subject_id: 'subj-9',
      });
    });

    it('returns [] (not 404) when the user has no staff/teacher record', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      const result = await service.getTeacherSubjects('user-1', 'tenant-1');

      expect(result).toEqual([]);
      // Must not even attempt to load timetable entries without a staff id.
      expect(
        mockPrismaService.timetable_entries.findMany,
      ).not.toHaveBeenCalled();
    });
  });

  describe('getTeacherCourses', () => {
    it('should return courses grouped with classes', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          subject_id: 'subj-1',
          subjects: { id: 'subj-1', name: 'Math' },
          class_section_id: 'cs-1',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            id: 'cs-1',
            name: 'Form 1A',
          },
        },
      ]);

      const result = await service.getTeacherCourses('user-1', 'tenant-1');

      expect(result).toHaveLength(1);
      expect(result[0].course_id).toBe('subj-1');
      expect(result[0].course_name).toBe('Math');
      expect(result[0].classes).toHaveLength(1);
    });

    it('should skip entries with null subject_id', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          subject_id: null,
          subjects: null,
          class_section_id: 'cs-1',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            id: 'cs-1',
            name: 'Form 1A',
          },
        },
      ]);

      const result = await service.getTeacherCourses('user-1', 'tenant-1');

      expect(result).toHaveLength(0);
    });
  });

  describe('getClassesAndSubjects', () => {
    it('should return unique classes and subjects', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          class_section_id: 'cs-1',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            id: 'cs-1',
            name: 'Form 1A',
          },
          subject_id: 'subj-1',
          subjects: { id: 'subj-1', name: 'Math' },
        },
        {
          class_section_id: 'cs-1',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            id: 'cs-1',
            name: 'Form 1A',
          },
          subject_id: 'subj-2',
          subjects: { id: 'subj-2', name: 'English' },
        },
      ]);

      const result = await service.getClassesAndSubjects('user-1', 'tenant-1');

      expect(result.classes).toHaveLength(1); // deduped
      expect(result.subjects).toHaveLength(2);
    });

    it('should skip null class/subject entries', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          class_section_id: null,
          class_sections: null,
          subject_id: null,
          subjects: null,
        },
      ]);

      const result = await service.getClassesAndSubjects('user-1', 'tenant-1');

      expect(result.classes).toHaveLength(0);
      expect(result.subjects).toHaveLength(0);
    });
  });

  describe('getTeacherAssessments', () => {
    it('should return assessments for tenant when staff exists', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({
        id: 'staff-1',
        user_id: 'user-1',
        profiles: {},
      });
      mockPrismaService.assessments.findMany.mockResolvedValue([
        {
          id: 'a-1',
          name: 'Test 1',
          classes: { name: 'Form 1A' },
          subjects: { name: 'Math' },
        },
      ]);

      const result = await service.getTeacherAssessments('user-1', 'tenant-1');

      expect(result).toHaveLength(1);
    });

    it('should return empty array when staff not found', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      const result = await service.getTeacherAssessments('user-1', 'tenant-1');

      expect(result).toEqual([]);
    });
  });

  describe('createAssessment', () => {
    // R12-04: createAssessment now FK-validates class/subject/term against the
    // caller's tenant before the write. Mock each lookup as owned for the happy
    // paths so the guard passes.
    const ownTenantFks = () => {
      mockPrismaService.subjects.findFirst.mockResolvedValue({ id: 'subj-1' });
      mockPrismaService.class_sections.findFirst.mockResolvedValue({
        id: 'cs-1',
        class_id: 'class-1',
      });
      mockPrismaService.terms.findFirst.mockResolvedValue({ id: 't-1' });
    };

    it('should create an assessment', async () => {
      ownTenantFks();
      mockPrismaService.assessments.create.mockResolvedValue({
        id: 'a-1',
        name: 'Quiz 1',
      });

      const result = await service.createAssessment({
        title: 'Quiz 1',
        type: 'CAT',
        class_id: 'cs-1',
        subject_id: 'subj-1',
        max_marks: 50,
        tenant_id: 'tenant-1',
      });

      expect(result.id).toBe('a-1');
      expect(mockPrismaService.assessments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ name: 'Quiz 1', max_marks: 50 }),
        }),
      );
      // FKs were validated against the JWT-derived tenant, never the body.
      expect(mockPrismaService.subjects.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'subj-1', tenant_id: 'tenant-1' },
        }),
      );
      expect(mockPrismaService.class_sections.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'cs-1', tenant_id: 'tenant-1' },
        }),
      );
    });

    it('should default max_marks to 100', async () => {
      ownTenantFks();
      mockPrismaService.assessments.create.mockResolvedValue({ id: 'a-1' });

      await service.createAssessment({
        title: 'Quiz 1',
        type: 'CAT',
        class_id: 'cs-1',
        subject_id: 'subj-1',
        tenant_id: 'tenant-1',
      });

      expect(mockPrismaService.assessments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ max_marks: 100 }),
        }),
      );
    });

    // FK-resolution regression: assessments.class_section_id FKs to classes.id,
    // but the portal submits a class_sections.id. The write MUST persist the
    // resolved parent classes.id (not the raw section id) or Prisma P2003-fails.
    it('persists the parent classes.id resolved from the submitted section', async () => {
      mockPrismaService.subjects.findFirst.mockResolvedValue({ id: 'subj-1' });
      // both the tenant guard and resolveSectionToClass read this section row
      mockPrismaService.class_sections.findFirst.mockResolvedValue({
        class_id: 'parent-class-1',
      });
      mockPrismaService.terms.findFirst.mockResolvedValue({ id: 't-1' });
      mockPrismaService.assessments.create.mockResolvedValue({ id: 'a-1' });

      await service.createAssessment({
        title: 'Quiz 1',
        type: 'CAT',
        class_id: 'cs-1',
        subject_id: 'subj-1',
        tenant_id: 'tenant-1',
      });

      expect(mockPrismaService.assessments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ class_section_id: 'parent-class-1' }),
        }),
      );
    });

    // ── R12-04 cross-tenant FK-on-create regression ──
    it('rejects a subject_id that belongs to another tenant (403, no write)', async () => {
      // subject is foreign → findFirst returns null
      mockPrismaService.subjects.findFirst.mockResolvedValue(null);
      mockPrismaService.class_sections.findFirst.mockResolvedValue({
        id: 'cs-1',
      });
      mockPrismaService.terms.findFirst.mockResolvedValue({ id: 't-1' });

      await expect(
        service.createAssessment({
          title: 'Hijack',
          type: 'CAT',
          class_id: 'cs-1',
          subject_id: 'foreign-subj',
          tenant_id: 'tenant-1',
        }),
      ).rejects.toMatchObject({ code: 'AUTH.TENANT.MISMATCH' });
      expect(mockPrismaService.assessments.create).not.toHaveBeenCalled();
    });

    it('rejects a class_id that belongs to another tenant (403, no write)', async () => {
      mockPrismaService.subjects.findFirst.mockResolvedValue({ id: 'subj-1' });
      // class section is foreign → findFirst returns null
      mockPrismaService.class_sections.findFirst.mockResolvedValue(null);

      await expect(
        service.createAssessment({
          title: 'Hijack',
          type: 'CAT',
          class_id: 'foreign-cs',
          subject_id: 'subj-1',
          tenant_id: 'tenant-1',
        }),
      ).rejects.toMatchObject({ code: 'AUTH.TENANT.MISMATCH' });
      expect(mockPrismaService.assessments.create).not.toHaveBeenCalled();
    });

    it('rejects a term_id that belongs to another tenant (403, no write)', async () => {
      mockPrismaService.subjects.findFirst.mockResolvedValue({ id: 'subj-1' });
      mockPrismaService.class_sections.findFirst.mockResolvedValue({
        id: 'cs-1',
      });
      // term is foreign → findFirst returns null
      mockPrismaService.terms.findFirst.mockResolvedValue(null);

      await expect(
        service.createAssessment({
          title: 'Hijack',
          type: 'CAT',
          class_id: 'cs-1',
          subject_id: 'subj-1',
          term_id: 'foreign-term',
          tenant_id: 'tenant-1',
        }),
      ).rejects.toMatchObject({ code: 'AUTH.TENANT.MISMATCH' });
      expect(mockPrismaService.assessments.create).not.toHaveBeenCalled();
    });

    it('skips the term lookup when term_id is absent (optional FK)', async () => {
      ownTenantFks();
      mockPrismaService.terms.findFirst.mockClear();
      mockPrismaService.assessments.create.mockResolvedValue({ id: 'a-1' });

      await service.createAssessment({
        title: 'No term',
        type: 'CAT',
        class_id: 'cs-1',
        subject_id: 'subj-1',
        tenant_id: 'tenant-1',
      });

      expect(mockPrismaService.terms.findFirst).not.toHaveBeenCalled();
      expect(mockPrismaService.assessments.create).toHaveBeenCalled();
    });

    // Object-level authz parity with delete/grade-entry siblings: a plain
    // teacher NOT assigned to the (class_section, subject) is denied (403) and
    // NEVER writes, even when the FKs are tenant-owned.
    it('rejects a non-owner teacher (403, no write)', async () => {
      ownTenantFks();
      // teacher is not assigned to this class/subject
      mockPrismaService.class_subjects.findFirst.mockResolvedValue(null);

      await expect(
        service.createAssessment(
          {
            title: 'Not mine',
            type: 'CAT',
            class_id: 'cs-1',
            subject_id: 'subj-1',
            tenant_id: 'tenant-1',
          },
          { userId: 'teacher-x', roles: ['teacher'] },
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrismaService.assessments.create).not.toHaveBeenCalled();
    });

    // A privileged caller (admin) bypasses the teaching-assignment check.
    it('allows a privileged caller even when not assigned', async () => {
      ownTenantFks();
      mockPrismaService.class_subjects.findFirst.mockResolvedValue(null);
      mockPrismaService.assessments.create.mockResolvedValue({ id: 'a-1' });

      const result = await service.createAssessment(
        {
          title: 'Admin made',
          type: 'CAT',
          class_id: 'cs-1',
          subject_id: 'subj-1',
          tenant_id: 'tenant-1',
        },
        { userId: 'admin-1', roles: ['admin'] },
      );

      expect(result.id).toBe('a-1');
      expect(mockPrismaService.assessments.create).toHaveBeenCalled();
    });
  });

  describe('deleteAssessment', () => {
    it('should delete assessment scoped to tenant', async () => {
      mockPrismaService.assessments.findFirst.mockResolvedValue({
        class_section_id: 'class-1',
        class_sections: { classes: { organization_id: 'organization-1' } },
        subject_id: 'subj-1',
      });
      mockPrismaService.grades.count.mockResolvedValue(0);
      mockPrismaService.assessments.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.deleteAssessment('a-1', 'tenant-1');

      expect(result.count).toBe(1);
      expect(mockPrismaService.assessments.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'a-1',
          tenant_id: 'tenant-1',
          deleted_at: null,
          class_section_id: 'class-1',
          subject_id: 'subj-1',
        },
        data: { deleted_at: expect.any(Date) },
      });
    });

    // F-003: teacher delete path must NOT cascade-destroy grades.
    it('is blocked (no cascade) when grades exist', async () => {
      mockPrismaService.assessments.findFirst.mockResolvedValue({
        class_section_id: 'class-1',
        class_sections: { classes: { organization_id: 'organization-1' } },
        subject_id: 'subj-1',
      });
      mockPrismaService.grades.count.mockResolvedValue(4);

      await expect(service.deleteAssessment('a-1', 'tenant-1')).rejects.toThrow(
        BadRequestException,
      );
      expect(mockPrismaService.assessments.updateMany).not.toHaveBeenCalled();
    });

    it('counts ALL grades incl. tombstoned (no deleted_at filter)', async () => {
      mockPrismaService.assessments.findFirst.mockResolvedValue({
        class_section_id: 'class-1',
        class_sections: { classes: { organization_id: 'organization-1' } },
        subject_id: 'subj-1',
      });
      mockPrismaService.grades.count.mockResolvedValue(0);
      mockPrismaService.assessments.updateMany.mockResolvedValue({ count: 1 });

      await service.deleteAssessment('a-1', 'tenant-1');

      expect(mockPrismaService.grades.count).toHaveBeenCalledWith({
        where: { assessment_id: 'a-1', tenant_id: 'tenant-1' },
      });
    });

    // R88 object-level authz: a teacher NOT assigned to the assessment's
    // class+subject gets 403 and the deleteMany never runs.
    it('rejects a non-owner teacher caller (403) and never deletes', async () => {
      mockPrismaService.assessments.findFirst.mockResolvedValue({
        class_section_id: 'class-1',
        class_sections: { classes: { organization_id: 'organization-1' } },
        subject_id: 'subj-1',
      });
      mockPrismaService.class_subjects.findFirst.mockResolvedValue(null);

      await expect(
        service.deleteAssessment('a-1', 'tenant-1', {
          userId: 'other-teacher',
          roles: ['teacher'],
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrismaService.assessments.updateMany).not.toHaveBeenCalled();
    });

    // Privileged caller bypasses the assignment check.
    it('allows an admin caller to delete even if unassigned', async () => {
      mockPrismaService.assessments.findFirst.mockResolvedValue({
        class_section_id: 'class-1',
        class_sections: { classes: { organization_id: 'organization-1' } },
        subject_id: 'subj-1',
      });
      mockPrismaService.class_subjects.findFirst.mockResolvedValue(null);
      mockPrismaService.classes.findFirst.mockResolvedValue({
        organization_id: null,
      });
      mockPrismaService.grades.count.mockResolvedValue(0);
      mockPrismaService.assessments.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.deleteAssessment('a-1', 'tenant-1', {
        userId: 'admin-user',
        roles: ['admin'],
      });
      expect(result.count).toBe(1);
      expect(mockPrismaService.assessments.updateMany).toHaveBeenCalled();
    });
  });

  describe('getAssessmentDetail', () => {
    it('should return assessment with class and subject', async () => {
      mockPrismaService.assessments.findFirst.mockResolvedValue({
        id: 'a-1',
        classes: { name: 'Form 1A' },
        subjects: { name: 'Math' },
      });

      const result = await service.getAssessmentDetail('a-1', 'tenant-1');

      expect(result).toBeDefined();
      expect(result!.classes.name).toBe('Form 1A');
    });
  });

  describe('getAssessmentRoster', () => {
    // F1088: an assessment missing class_section_id/term_id is NOT an empty
    // class — saveGrades rejects the identical row, so the roster must report
    // the same distinct failure instead of a legitimate-looking empty page.
    it('rejects an assessment with no class_section_id instead of returning empty', async () => {
      mockPrismaService.assessments.findFirst.mockResolvedValue({
        class_section_id: null,
      });

      await expect(
        service.getAssessmentRoster('a-1', 'tenant-1'),
      ).rejects.toThrow('Assessment missing required fields');
      expect(
        mockPrismaService.student_enrollments.findMany,
      ).not.toHaveBeenCalled();
    });

    it('should return roster with grades merged', async () => {
      mockPrismaService.assessments.findFirst.mockResolvedValue({
        class_section_id: 'cs-1',
        term_id: 'term-1',
      });
      mockPrismaService.student_enrollments.findMany
        .mockResolvedValueOnce([
          { id: 'e-1', student_id: 's-1', term_id: 'term-1' },
          { id: 'e-2', student_id: 's-2', term_id: 'term-1' },
        ])
        .mockResolvedValueOnce([
          {
            id: 'e-1',
            student_id: 's-1',
            students: {
              admission_number: 'ADM001',
              profiles: { full_name: 'Alice' },
            },
          },
          {
            id: 'e-2',
            student_id: 's-2',
            students: {
              admission_number: 'ADM002',
              profiles: { full_name: 'Bob' },
            },
          },
        ]);
      mockPrismaService.grades.findMany.mockResolvedValue([
        {
          student_id: 's-1',
          marks_obtained: { toNumber: () => 85 },
          letter_grade: 'A',
        },
      ]);

      const result = await service.getAssessmentRoster('a-1', 'tenant-1');

      expect(result.students).toHaveLength(2);
      expect(result.students[0].marks).toBe(85);
      expect(result.students[0].grade).toBe('A');
      expect(result.students[1].marks).toBeUndefined();
    });

    // SECURITY: the embedded students row must be clamped to identity fields —
    // a bare include leaked the full students row (PII) on the roster.
    it('clamps the embedded students row to identity fields (no PII)', async () => {
      mockPrismaService.assessments.findFirst.mockResolvedValue({
        class_section_id: 'cs-1',
        term_id: 'term-1',
      });
      mockPrismaService.student_enrollments.findMany
        .mockResolvedValueOnce([
          { id: 'e-1', student_id: 's-1', term_id: 'term-1' },
        ])
        .mockResolvedValueOnce([]);
      mockPrismaService.grades.findMany.mockResolvedValue([]);

      await service.getAssessmentRoster('a-1', 'tenant-1');

      const arg = mockPrismaService.student_enrollments.findMany.mock.calls
        .map(([query]) => query)
        .find((query) => query.include);
      const studentsEmbed = arg.include.students;
      expect(studentsEmbed.select).toEqual({
        id: true,
        first_name: true,
        last_name: true,
        admission_number: true,
        profiles: { select: { full_name: true } },
      });
      expect(studentsEmbed.include).toBeUndefined();
      for (const col of [
        'national_id',
        'date_of_birth',
        'guardian_email',
        'guardian_phone',
        'special_needs',
        'notes',
        'address',
      ]) {
        expect(studentsEmbed.select[col]).toBeUndefined();
      }
    });
  });

  describe('getClassEnrollments', () => {
    it('should return enrolled students for class', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([
        { student_id: 's-1', students: { profiles: { full_name: 'Alice' } } },
      ]);

      const result = await service.getClassEnrollments('cs-1', 'tenant-1');

      expect(result).toHaveLength(1);
    });
  });

  describe('getClassGrades', () => {
    it('should return grades for class and subject', async () => {
      mockPrismaService.grades.findMany.mockResolvedValue([
        { student_id: 's-1', marks_obtained: 80, students: { profiles: {} } },
      ]);

      const result = await service.getClassGrades('cs-1', 'subj-1', 'tenant-1');

      expect(result).toHaveLength(1);
    });

    it('should filter by termId when provided', async () => {
      mockPrismaService.grades.findMany.mockResolvedValue([]);

      await service.getClassGrades(
        'cs-1',
        'subj-1',
        'tenant-1',
        undefined,
        'term-1',
      );

      expect(mockPrismaService.grades.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ term_id: 'term-1' }),
        }),
      );
    });
  });

  // ── Object-level auth (cross-class/cross-subject IDOR) on the class/grade
  // reads. A plain TEACHER who does not own the class/subject gets 403; an
  // ADMIN bypasses. Mirrors the hardened getClassParents sibling.
  describe('class-read object-level authorization', () => {
    const teacher = { userId: 'tch-1', roles: ['teacher'] };
    const admin = { userId: 'adm-1', roles: ['admin'] };

    beforeEach(() => {
      // class-level gate (assertCallerOwnsClass): resolve the staff row...
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      // ...but the teacher has NO timetable_entries / class_subjects row for the
      // requested class/subject → not assigned.
      mockPrismaService.timetable_entries.findFirst.mockResolvedValue(null);
      mockPrismaService.class_subjects.findFirst.mockResolvedValue(null);
    });

    it('getClassRoster: 403 for a non-owning teacher', async () => {
      await expect(
        service.getClassRoster('foreign-class', 'tenant-1', teacher),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(
        mockPrismaService.student_enrollments.findMany,
      ).not.toHaveBeenCalled();
    });

    it('getClassRoster: ADMIN bypasses ownership', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);
      await expect(
        service.getClassRoster('any-class', 'tenant-1', admin),
      ).resolves.toEqual([]);
    });

    it('getClassEnrollments: 403 for a non-owning teacher', async () => {
      await expect(
        service.getClassEnrollments('foreign-class', 'tenant-1', teacher),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('getClassEnrollments: ADMIN bypasses ownership', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);
      await expect(
        service.getClassEnrollments('any-class', 'tenant-1', admin),
      ).resolves.toEqual([]);
    });

    it('getClassStudentCount: 403 for a non-owning teacher', async () => {
      await expect(
        service.getClassStudentCount('foreign-class', 'tenant-1', teacher),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(
        mockPrismaService.student_enrollments.count,
      ).not.toHaveBeenCalled();
    });

    it('getClassStudentCount: ADMIN bypasses ownership', async () => {
      mockPrismaService.student_enrollments.count.mockResolvedValue(7);
      await expect(
        service.getClassStudentCount('any-class', 'tenant-1', admin),
      ).resolves.toBe(7);
    });

    it('getClassGrades: 403 for a teacher not assigned to the (class,subject)', async () => {
      await expect(
        service.getClassGrades('cls', 'subj', 'tenant-1', teacher),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrismaService.grades.findMany).not.toHaveBeenCalled();
    });

    it('getClassGrades: ADMIN bypasses ownership', async () => {
      mockPrismaService.grades.findMany.mockResolvedValue([]);
      await expect(
        service.getClassGrades('cls', 'subj', 'tenant-1', admin),
      ).resolves.toEqual([]);
    });

    it('getClassRoster: an OWNING teacher is allowed', async () => {
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          class_section_id: 'own-class',
          class_sections: { classes: { organization_id: 'organization-1' } },
          subject_id: 'subject-1',
        },
      ]);
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);
      await expect(
        service.getClassRoster('own-class', 'tenant-1', teacher),
      ).resolves.toEqual([]);
    });
  });

  describe('getAnalyticsPerformance', () => {
    it('should return empty array when no classes', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([]);

      const result = await service.getAnalyticsPerformance(
        'user-1',
        'tenant-1',
      );

      expect(result).toEqual([]);
    });

    it('should calculate average and pass rate per class', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          class_section_id: 'cs-1',
          subject_id: 'subj-1',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            id: 'cs-1',
            name: 'Form 1A',
            grade_levels: null,
            _count: { student_enrollments: 2 },
          },
          subjects: { id: 'subj-1', name: 'Math' },
        },
      ]);
      // Full-set DB aggregation: mean percentage=60 over 2 graded rows, 1
      // of which is >=50% → pass_rate 50. The two grouped queries are told apart
      // by the pass filter (percentage.gte).
      mockPrismaService.grades.groupBy.mockImplementation(({ where }: any) => {
        if (where?.percentage?.gte === 50) {
          return Promise.resolve([
            {
              class_section_id: 'cs-1',
              class_sections: {
                classes: { organization_id: 'organization-1' },
              },
              subject_id: 'subj-1',
              _count: { _all: 1 },
            },
          ]);
        }
        return Promise.resolve([
          {
            class_section_id: 'cs-1',
            class_sections: { classes: { organization_id: 'organization-1' } },
            subject_id: 'subj-1',
            _avg: { percentage: 60 },
            _count: { _all: 2 },
          },
        ]);
      });

      const result = await service.getAnalyticsPerformance(
        'user-1',
        'tenant-1',
      );

      expect(result).toHaveLength(1);
      expect(result[0].average_score).toBe(60);
      expect(result[0].pass_rate).toBe(50);
      // Figures come from the DB aggregate, not a capped JS reduce.
      expect(mockPrismaService.grades.findMany).not.toHaveBeenCalled();
    });

    it('should return zero scores when no grades exist for a class', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          class_section_id: 'cs-1',
          subject_id: 'subj-1',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            id: 'cs-1',
            name: 'Form 1A',
            grade_levels: null,
            _count: { student_enrollments: 0 },
          },
          subjects: { id: 'subj-1', name: 'Math' },
        },
      ]);
      mockPrismaService.grades.groupBy.mockResolvedValue([]);

      const result = await service.getAnalyticsPerformance(
        'user-1',
        'tenant-1',
      );

      expect(result[0].average_score).toBe(0);
      expect(result[0].pass_rate).toBe(0);
    });

    // Locking test: the figures MUST be aggregated DB-side over the FULL set,
    // one distinct aggregate per (class_section, subject) — never a capped
    // findMany sample. Guards the sample-then-aggregate regression.
    it('aggregates over the FULL set (distinct per class/subject, no row cap)', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          class_section_id: 'cs-1',
          subject_id: 'subj-1',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            id: 'cs-1',
            name: 'Form 1A',
            grade_levels: null,
            _count: { student_enrollments: 3 },
          },
          subjects: { id: 'subj-1', name: 'Math' },
        },
        {
          class_section_id: 'cs-2',
          subject_id: 'subj-2',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            id: 'cs-2',
            name: 'Form 2B',
            grade_levels: null,
            _count: { student_enrollments: 5 },
          },
          subjects: { id: 'subj-2', name: 'English' },
        },
      ]);
      // Each grouped row is the exact aggregate for its OWN (class,subject) over
      // the whole set: cs-1 avg 90 with 2/3 passing, cs-2 avg 40 with 0/5.
      mockPrismaService.grades.groupBy.mockImplementation(({ where }: any) => {
        if (where?.percentage?.gte === 50) {
          return Promise.resolve([
            {
              class_section_id: 'cs-1',
              class_sections: {
                classes: { organization_id: 'organization-1' },
              },
              subject_id: 'subj-1',
              _count: { _all: 2 },
            },
          ]);
        }
        return Promise.resolve([
          {
            class_section_id: 'cs-1',
            class_sections: { classes: { organization_id: 'organization-1' } },
            subject_id: 'subj-1',
            _avg: { percentage: 90 },
            _count: { _all: 3 },
          },
          {
            class_section_id: 'cs-2',
            class_sections: { classes: { organization_id: 'organization-1' } },
            subject_id: 'subj-2',
            _avg: { percentage: 40 },
            _count: { _all: 5 },
          },
        ]);
      });

      const result = await service.getAnalyticsPerformance(
        'user-1',
        'tenant-1',
      );

      // Each class maps to its OWN full-set aggregate (distinct keys).
      expect(result).toEqual([
        { class_id: 'cs-1', average_score: 90, pass_rate: (2 / 3) * 100 },
        { class_id: 'cs-2', average_score: 40, pass_rate: 0 },
      ]);
      // DB-side aggregation: no capped findMany, and NO take cap on either
      // grouped query (a take would re-introduce the sample-then-aggregate bug).
      expect(mockPrismaService.grades.findMany).not.toHaveBeenCalled();
      expect(mockPrismaService.grades.groupBy).toHaveBeenCalledTimes(2);
      for (const [arg] of mockPrismaService.grades.groupBy.mock.calls) {
        expect(arg).not.toHaveProperty('take');
      }
    });

    // Locking test (finding #4): pass/average MUST come from the generated
    // `percentage` column, NOT raw marks_obtained. A 20-point quiz where every
    // student scored 15-20 marks (75-100%) is a full pass; keying the filter on
    // raw marks (gte 50) would match 0 rows and wrongly report pass_rate 0.
    it('uses percentage not raw marks so a 20-point quiz passes (not 0%)', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          class_section_id: 'cs-1',
          subject_id: 'subj-1',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            id: 'cs-1',
            name: 'Form 1A',
            grade_levels: null,
            _count: { student_enrollments: 4 },
          },
          subjects: { id: 'subj-1', name: 'Math' },
        },
      ]);
      // 4 grades on a max_marks-20 quiz, marks 15-20 → percentages 75-100, all
      // >=50%. The pass groupBy is filtered on percentage.gte (NOT marks.gte, at
      // which every raw mark 15-20 would fall below 50 and pass_rate = 0).
      mockPrismaService.grades.groupBy.mockImplementation(({ where }: any) => {
        // Fail loudly if the service ever filters on raw marks again.
        expect(where?.marks_obtained).toBeUndefined();
        if (where?.percentage?.gte === 50) {
          return Promise.resolve([
            {
              class_section_id: 'cs-1',
              class_sections: {
                classes: { organization_id: 'organization-1' },
              },
              subject_id: 'subj-1',
              _count: { _all: 4 },
            },
          ]);
        }
        return Promise.resolve([
          {
            class_section_id: 'cs-1',
            class_sections: { classes: { organization_id: 'organization-1' } },
            subject_id: 'subj-1',
            _avg: { percentage: 87.5 },
            _count: { _all: 4 },
          },
        ]);
      });

      const result = await service.getAnalyticsPerformance(
        'user-1',
        'tenant-1',
      );

      expect(result).toHaveLength(1);
      expect(result[0].average_score).toBe(87.5);
      expect(result[0].pass_rate).toBe(100);
    });
  });

  describe('getAnalyticsClasses', () => {
    it('should delegate to getMyClasses', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([]);

      const result = await service.getAnalyticsClasses('user-1', 'tenant-1');

      expect(result).toEqual([]);
    });
  });

  describe('getClassParents', () => {
    it('should return unique parents for a class', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([
        { student_id: 's-1' },
        { student_id: 's-2' },
      ]);
      mockPrismaService.student_guardians.findMany.mockResolvedValue([
        {
          student_id: 's-1',
          guardians: {
            id: 'g-1',
            user_id: 'u-g1',
            first_name: 'Jane',
            last_name: 'Doe',
            email: 'jane@test.com',
            phone_primary: '+254700000',
          },
        },
        {
          student_id: 's-2',
          guardians: {
            id: 'g-1',
            user_id: 'u-g1',
            first_name: 'Jane',
            last_name: 'Doe',
            email: 'jane@test.com',
            phone_primary: '+254700000',
          },
        },
      ]);

      // Admin role skips the ownership gate and reads any class in the tenant.
      const result = await service.getClassParents(
        'cs-1',
        'user-1',
        'tenant-1',
        ['admin'],
      );

      // Should be deduped to 1 parent
      expect(result).toHaveLength(1);
      expect(result[0].full_name).toBe('Jane Doe');
    });

    it('returns [] for a non-admin teacher who does not own the class (IDOR gate)', async () => {
      // Teacher owns only cs-OWNED; requesting cs-OTHER must be denied without
      // ever reaching the guardian query (cross-class guardian-PII leak).
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          class_section_id: 'cs-OWNED',
          subject_id: 'subj-1',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            id: 'cs-OWNED',
            name: 'Form 1A',
            grade_levels: { name: 'Form 1' },
            _count: { student_enrollments: 1 },
          },
          subjects: { id: 'subj-1', name: 'Math' },
        },
      ]);
      mockPrismaService.student_enrollments.findMany.mockClear();

      await expect(
        service.getClassParents('cs-OTHER', 'user-1', 'tenant-1', ['teacher']),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(
        mockPrismaService.student_enrollments.findMany,
      ).not.toHaveBeenCalled();
    });

    it('returns parents for a non-admin teacher who owns the class', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          class_section_id: 'cs-OWNED',
          subject_id: 'subj-1',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            id: 'cs-OWNED',
            name: 'Form 1A',
            grade_levels: { name: 'Form 1' },
            _count: { student_enrollments: 1 },
          },
          subjects: { id: 'subj-1', name: 'Math' },
        },
      ]);
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([
        { student_id: 's-1' },
      ]);
      mockPrismaService.student_guardians.findMany.mockResolvedValue([
        {
          student_id: 's-1',
          guardians: {
            id: 'g-1',
            user_id: 'u-g1',
            first_name: 'Jane',
            last_name: 'Doe',
            email: 'jane@test.com',
            phone_primary: '+254700000',
          },
        },
      ]);

      const result = await service.getClassParents(
        'cs-OWNED',
        'user-1',
        'tenant-1',
        ['teacher'],
      );

      expect(result).toHaveLength(1);
      expect(result[0].full_name).toBe('Jane Doe');
    });
  });

  describe('getParentsByIds', () => {
    // Make the teacher-scoped link query resolve { g-1 }.
    const mockTeacherReachesG1 = () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          class_section_id: 'cs-1',
          subject_id: 'subj-1',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            id: 'cs-1',
            name: 'Form 1A',
            grade_levels: { name: 'Form 1' },
            _count: { student_enrollments: 1 },
          },
          subjects: { id: 'subj-1', name: 'Math' },
        },
      ]);
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([
        { student_id: 's-1' },
      ]);
      mockPrismaService.student_guardians.findMany.mockResolvedValue([
        {
          student_id: 's-1',
          guardians: {
            id: 'g-1',
            user_id: 'u-g1',
            first_name: 'Jane',
            last_name: 'Doe',
            email: 'jane@test.com',
            phone_primary: '+254700000',
          },
        },
      ]);
    };

    it('should return empty array for empty ids', async () => {
      const result = await service.getParentsByIds([], 'user-1', 'tenant-1');

      expect(result).toEqual([]);
      expect(mockPrismaService.guardians.findMany).not.toHaveBeenCalled();
    });

    it('returns a guardian reachable through the teacher own classes', async () => {
      mockTeacherReachesG1();

      const result = await service.getParentsByIds(
        ['g-1'],
        'user-1',
        'tenant-1',
      );

      expect(result).toHaveLength(1);
      // Emits the normalized ParentProfile shape (identical to the other three
      // parent endpoints) — not the raw first_name/last_name/phone_primary row.
      expect(result[0]).toEqual({
        id: 'g-1',
        user_id: 'u-g1',
        full_name: 'Jane Doe',
        email: 'jane@test.com',
        phone: '+254700000',
      });
      // No redundant raw guardians re-query — the shape comes from getAllParents.
      expect(mockPrismaService.guardians.findMany).not.toHaveBeenCalled();
    });

    it('filters out a guardian NOT in the teacher classes (no leak)', async () => {
      mockTeacherReachesG1();
      // Prisma applies guardian_id together with the teacher's student scope.
      mockPrismaService.student_guardians.findMany.mockResolvedValue([]);
      const result = await service.getParentsByIds(
        ['g-foreign'],
        'user-1',
        'tenant-1',
      );
      expect(result).toEqual([]);
      expect(mockPrismaService.student_guardians.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            guardian_id: { in: ['g-foreign'] },
          }),
        }),
      );
      expect(mockPrismaService.guardians.findMany).not.toHaveBeenCalled();
    });
  });

  describe('getTermAssessments', () => {
    it('should return assessments for tenant', async () => {
      mockPrismaService.assessments.findMany.mockResolvedValue([
        { id: 'a-1', term_id: 't-1', name: 'Test', type: 'CAT' },
      ]);

      const result = await service.getTermAssessments('tenant-1');

      expect(result).toHaveLength(1);
    });
  });

  describe('getCATs', () => {
    it('should return CAT assessments for class and term', async () => {
      mockPrismaService.assessments.findMany.mockResolvedValue([
        { id: 'a-1', type: 'CAT' },
      ]);

      const result = await service.getCATs('cs-1', 'term-1', 'tenant-1');

      expect(result).toHaveLength(1);
      expect(mockPrismaService.assessments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            type: 'CAT',
            class_section_id: 'cs-1',
            term_id: 'term-1',
          }),
        }),
      );
    });

    it('omits class/term where-clauses when args are undefined (unfiltered)', async () => {
      mockPrismaService.assessments.findMany.mockResolvedValue([]);

      await service.getCATs(undefined, undefined, 'tenant-1');

      const callArg = mockPrismaService.assessments.findMany.mock.calls[0][0];
      expect(callArg.where).toEqual({ tenant_id: 'tenant-1', type: 'CAT' });
      expect(callArg.where).not.toHaveProperty('class_section_id');
      expect(callArg.where).not.toHaveProperty('term_id');
    });
  });

  describe('getGradeStatus', () => {
    it('should return graded and total counts', async () => {
      mockPrismaService.student_enrollments.count.mockResolvedValue(30);
      mockPrismaService.grades.count.mockResolvedValue(25);

      const result = await service.getGradeStatus('cs-1', 'subj-1', 'tenant-1');

      expect(result.total).toBe(30);
      expect(result.graded).toBe(25);
    });
  });

  describe('getClassStudentCount', () => {
    it('should return enrolled student count', async () => {
      mockPrismaService.student_enrollments.count.mockResolvedValue(28);

      const result = await service.getClassStudentCount('cs-1', 'tenant-1');

      expect(result).toBe(28);
    });
  });

  describe('getGradeStatus', () => {
    it('should return graded vs total', async () => {
      mockPrismaService.student_enrollments.count.mockResolvedValue(30);
      mockPrismaService.grades.count.mockResolvedValue(25);
      const result = await service.getGradeStatus('c1', 's1', 't1');
      expect(result).toEqual({ graded: 25, total: 30 });
    });
  });

  describe('getClassStudentCount', () => {
    it('should return enrollment count', async () => {
      mockPrismaService.student_enrollments.count.mockResolvedValue(28);
      const result = await service.getClassStudentCount('c1', 't1');
      expect(result).toBe(28);
    });
  });

  // ── Coverage: getAllParents ──
  describe('getAllParents', () => {
    it('should aggregate parents from all classes', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          class_section_id: 'c1',
          subject_id: 's1',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            id: 'c1',
            name: 'C1',
            grade_levels: null,
            _count: { student_enrollments: 5 },
          },
          subjects: { id: 's1', name: 'Math' },
        },
      ]);
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([
        { student_id: 'stu1' },
        { student_id: 'stu2' },
      ]);
      mockPrismaService.student_guardians.findMany.mockResolvedValue([
        {
          student_id: 'stu1',
          guardians: {
            id: 'g1',
            user_id: 'u1',
            first_name: 'Parent',
            last_name: '1',
            email: 'p1@t.com',
            phone_primary: '123',
          },
        },
        {
          student_id: 'stu2',
          guardians: {
            id: 'g2',
            user_id: 'u2',
            first_name: 'Parent',
            last_name: '2',
            email: 'p2@t.com',
            phone_primary: '456',
          },
        },
      ]);
      const result = await service.getAllParents('user-1', 'tenant-1');
      expect(result).toHaveLength(2);
    });

    it('should deduplicate parents across classes', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          class_section_id: 'c1',
          subject_id: 's1',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            id: 'c1',
            name: 'C1',
            grade_levels: null,
            _count: { student_enrollments: 5 },
          },
          subjects: { id: 's1', name: 'Math' },
        },
      ]);
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([
        { student_id: 'stu1' },
      ]);
      mockPrismaService.student_guardians.findMany.mockResolvedValue([
        {
          student_id: 'stu1',
          guardians: {
            id: 'g1',
            user_id: 'u1',
            first_name: 'Parent',
            last_name: '1',
            email: 'p@t.com',
            phone_primary: '123',
          },
        },
      ]);
      const result = await service.getAllParents('user-1', 'tenant-1');
      expect(result).toHaveLength(1);
    });

    it('returns [] when the teacher has no classes (R69-06 early return)', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([]);
      const result = await service.getAllParents('user-1', 'tenant-1');
      expect(result).toEqual([]);
      // No batched enrollment query when there are no classes.
      expect(
        mockPrismaService.student_enrollments.findMany,
      ).not.toHaveBeenCalled();
    });

    it('returns [] when classes have no enrolled students (R69-06 early return)', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          class_section_id: 'c1',
          subject_id: 's1',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            id: 'c1',
            name: 'C1',
            grade_levels: null,
            _count: { student_enrollments: 0 },
          },
          subjects: { id: 's1', name: 'Math' },
        },
      ]);
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);
      const result = await service.getAllParents('user-1', 'tenant-1');
      expect(result).toEqual([]);
      // guardiansForStudents short-circuits — no guardian query for an empty set.
      expect(
        mockPrismaService.student_guardians.findMany,
      ).not.toHaveBeenCalled();
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('getTimetable — branch edge cases', async () => {
    mockPrismaService.staff.findFirst.mockClear();
    await expect(
      Reflect.apply(service.getTimetable, service, []),
    ).rejects.toMatchObject({
      name: 'ForbiddenException',
      message: 'Tenant context required',
    });
    expect(mockPrismaService.staff.findFirst).not.toHaveBeenCalled();
    expect(mockPrismaService.timetable_entries.findMany).not.toHaveBeenCalled();
  });

  it('createHomework — branch edge cases', async () => {
    await expect(
      Reflect.apply(service.createHomework, service, []),
    ).rejects.toThrow(TypeError);
    expect(mockPrismaService.lms_assignments.create).not.toHaveBeenCalled();
  });

  it('getMyClasses — branch edge cases', async () => {
    mockPrismaService.staff.findFirst.mockClear();
    await expect(
      Reflect.apply(service.getMyClasses, service, []),
    ).rejects.toMatchObject({
      name: 'ForbiddenException',
      message: 'Tenant context required',
    });
    expect(mockPrismaService.staff.findFirst).not.toHaveBeenCalled();
    expect(mockPrismaService.timetable_entries.findMany).not.toHaveBeenCalled();
  });

  it('getClassRoster — branch edge cases', async () => {
    mockPrismaService.student_enrollments.findMany.mockClear();
    await expect(
      Reflect.apply(service.getClassRoster, service, []),
    ).rejects.toMatchObject({
      name: 'ForbiddenException',
      message: 'Tenant context required',
    });
    expect(
      mockPrismaService.student_enrollments.findMany,
    ).not.toHaveBeenCalled();
  });

  it('getTeacherCourses — branch edge cases', async () => {
    await expect(
      Reflect.apply(service.getTeacherCourses, service, []),
    ).rejects.toMatchObject({
      name: 'ForbiddenException',
      message: 'Tenant context required',
    });
    expect(mockPrismaService.staff.findFirst).not.toHaveBeenCalled();
    expect(mockPrismaService.timetable_entries.findMany).not.toHaveBeenCalled();
  });

  it('createAssessment — branch edge cases', async () => {
    await expect(
      Reflect.apply(service.createAssessment, service, []),
    ).rejects.toThrow(TypeError);
    expect(mockPrismaService.assessments.create).not.toHaveBeenCalled();
  });

  it('getAssessmentRoster — branch edge cases', async () => {
    mockPrismaService.assessments.findFirst.mockResolvedValueOnce(null);
    await expect(
      Reflect.apply(service.getAssessmentRoster, service, []),
    ).rejects.toThrow(NotFoundException);
    expect(
      mockPrismaService.student_enrollments.findMany,
    ).not.toHaveBeenCalled();
  });

  it('getAnalyticsPerformance — branch edge cases', async () => {
    await expect(
      Reflect.apply(service.getAnalyticsPerformance, service, []),
    ).rejects.toMatchObject({
      name: 'ForbiddenException',
      message: 'Tenant context required',
    });
    expect(mockPrismaService.staff.findFirst).not.toHaveBeenCalled();
    expect(mockPrismaService.grades.groupBy).not.toHaveBeenCalled();
  });

  // ===== BRANCH: subject mapping and class_section branches =====
  // getTeacherCourses / getClassesAndSubjects fold the canonical teaching
  // assignments (TeacherClassesService.getTeacherClasses); that read is
  // stubbed so each fold branch is driven with exact rows.
  describe('teacher service — conditional branches', () => {
    type AssignmentRows = Awaited<
      ReturnType<TeacherClassesService['getTeacherClasses']>
    >;
    const assignmentsAre = (rows: DeepPartial<AssignmentRows>) =>
      jest
        .spyOn(TeacherClassesService.prototype, 'getTeacherClasses')
        .mockResolvedValue(fixture<AssignmentRows>(rows));
    afterEach(() => jest.restoreAllMocks());

    it('getClassesAndSubjects handles new subject_id not in map', async () => {
      const read = assignmentsAre([
        {
          subject_id: 's1',
          subjects: { name: 'Biology' },
        },
      ]);
      await expect(service.getClassesAndSubjects('u1', 'tn1')).resolves.toEqual(
        {
          classes: [],
          subjects: [{ id: 's1', name: 'Biology' }],
        },
      );
      expect(read).toHaveBeenCalledWith('u1', 'tn1', undefined);
    });

    it('getClassesAndSubjects handles entry with class_section', async () => {
      assignmentsAre([
        {
          subject_id: 's1',
          subjects: { name: 'Math' },
          class_section_id: 'cs1',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            name: 'Class A',
          },
        },
        {
          subject_id: 's1',
          subjects: { name: 'Math' },
          class_section_id: 'cs1',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            name: 'Class A',
          },
        },
      ]);
      await expect(service.getClassesAndSubjects('u1', 'tn1')).resolves.toEqual(
        {
          classes: [{ id: 'cs1', name: 'Class A' }],
          subjects: [{ id: 's1', name: 'Math' }],
        },
      );
    });

    it('should handle entries with null subject name and no class section (L336,339,343)', async () => {
      assignmentsAre([
        {
          subject_id: 'sub-1',
          subjects: {},
        },
        {
          subject_id: 'sub-1',
          subjects: {},
          class_section_id: 'cs-1',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            name: 'Class A',
          },
        },
        {
          subject_id: 'sub-1',
          subjects: {},
          class_section_id: 'cs-1',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            name: 'Class A',
          },
        },
        {},
      ]);
      // One course per subject, a missing name reads as '', a class listed once,
      // and a subject-less row contributes nothing.
      await expect(service.getTeacherCourses('u1', 'tn1')).resolves.toEqual([
        {
          course_id: 'sub-1',
          course_name: '',
          classes: [{ id: 'cs-1', name: 'Class A' }],
        },
      ]);
    });

    it('should handle null marks_obtained in performance calc', async () => {
      jest
        .spyOn(TeacherClassesService.prototype, 'getMyClasses')
        .mockResolvedValue(
          fixture([
            { class_id: 'c1', subject_id: 's1' },
            { class_id: 'c2', subject_id: 's2' },
          ]),
        );
      const groupBy = jest
        .fn()
        // average aggregate: c1 has graded rows with a NULL average; c2 none
        .mockResolvedValueOnce([
          {
            class_section_id: 'c1',
            class_sections: { classes: { organization_id: 'organization-1' } },
            subject_id: 's1',
            _avg: { percentage: null },
            _count: { _all: 4 },
          },
        ])
        // pass aggregate
        .mockResolvedValueOnce([
          {
            class_section_id: 'c1',
            class_sections: { classes: { organization_id: 'organization-1' } },
            subject_id: 's1',
            _count: { _all: 1 },
          },
        ]);
      mockPrismaService.grades.groupBy = groupBy;

      await expect(
        service.getAnalyticsPerformance('u1', 't1'),
      ).resolves.toEqual([
        { class_id: 'c1', average_score: 0, pass_rate: 25 },
        { class_id: 'c2', average_score: 0, pass_rate: 0 },
      ]);
      // Both aggregates are bound to the caller tenant and the teacher's classes.
      expect(groupBy).toHaveBeenCalledTimes(2);
      for (const [args] of groupBy.mock.calls) {
        expect(args.where).toEqual(
          expect.objectContaining({
            deleted_at: null,
            tenant_id: 't1',
            class_section_id: { in: ['c1', 'c2'] },
          }),
        );
      }
    });
  });

  // ====================================================================
  // BRANCH COVERAGE: createAssignment with due_date (L238 arm=0)
  // ====================================================================
  describe('createAssignment — due_date truthy branch', () => {
    it('should convert due_date string to Date when provided (L238 arm=0)', async () => {
      mockPrismaService.lms_assignments.create.mockResolvedValue({ id: 'a1' });
      mockPrismaService.class_subjects.findMany.mockResolvedValueOnce([
        {
          class_section_id: 'cls-1',
          subject_id: 'sub-1',
          class_sections: {
            classes: { organization_id: 'organization-1' },
            id: 'cls-1',
            class_id: 'cls-1',
          },
        },
      ]);

      await service.createHomework({
        title: 'Homework 1',
        description: 'Do problems',
        class_id: 'cls-1',
        subject_id: 'sub-1',
        due_date: '2026-06-15',
        created_by: 'u1',
        tenant_id: 'tn1',
        roles: ['teacher'],
      });

      expect(mockPrismaService.lms_assignments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            due_date: expect.any(Date),
          }),
        }),
      );
    });
  });

  // Branch coverage: L426 arm=0 — data.date is provided
  describe('createAssessment branch: date provided (L426 arm=0)', () => {
    it('should use provided date for due_date', async () => {
      // R12-04: the FK guard now runs first; own all refs so the create (and the
      // date ternary it targets) is actually reached.
      mockPrismaService.subjects.findFirst.mockResolvedValue({ id: 's1' });
      mockPrismaService.class_sections.findFirst.mockResolvedValue({
        id: 'c1',
      });
      mockPrismaService.terms.findFirst.mockResolvedValue({ id: 't-1' });
      mockPrismaService.assessments.create.mockResolvedValue({ id: 'a1' });
      await service.createAssessment({
        title: 'Test',
        type: 'exam',
        subject_id: 's1',
        class_id: 'c1',
        date: '2024-06-15',
        max_marks: 100,
        tenant_id: 't1',
      });
      expect(mockPrismaService.assessments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            due_date: new Date('2024-06-15'),
          }),
        }),
      );
    });
  });

  describe('INV-AUTHZ-021 canonical effective teaching relationship', () => {
    const assignment = (
      sectionId: string,
      parentClassId: string,
      subjectId: string,
      organizationId: string,
    ) => ({
      class_section_id: sectionId,
      subject_id: subjectId,
      class_sections: {
        id: sectionId,
        class_id: parentClassId,
        name: sectionId,
        classes: {
          organization_id: organizationId,
          class_teacher_id: null,
        },
      },
      subjects: { id: subjectId, name: subjectId, code: subjectId },
    });

    it('unifies class_subjects and only current active timetable rows for discovery', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'UTC',
      });
      mockPrismaService.class_subjects.findMany.mockResolvedValue([
        assignment('section-static', 'class-static', 'math', 'school-a'),
      ]);
      mockPrismaService.timetable_entries.findMany.mockImplementation(
        ({ where }: any) => {
          const effective =
            where.timetables?.is_active === true &&
            where.timetables?.effective_from?.lte instanceof Date &&
            where.timetables?.OR?.some(
              (branch: any) => branch.effective_to === null,
            );
          return effective
            ? [assignment('section-live', 'class-live', 'science', 'school-a')]
            : [
                assignment('section-live', 'class-live', 'science', 'school-a'),
                assignment(
                  'section-stale',
                  'class-stale',
                  'history',
                  'school-a',
                ),
              ];
        },
      );

      const result = await loadEffectiveTeachingAssignments(
        mockPrismaService,
        'tenant-1',
        'teacher-1',
        { tenantWide: false, organizationIds: ['school-a'] },
      );

      expect(
        result.map(({ classSectionId, subjectId }) => [
          classSectionId,
          subjectId,
        ]),
      ).toEqual([
        ['section-static', 'math'],
        ['section-live', 'science'],
      ]);
      expect(
        result.some(({ classSectionId }) => classSectionId === 'section-stale'),
      ).toBe(false);
    });

    it('does not recombine ADMIN@A with TEACHER@B on assessment reads', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.class_subjects.findMany.mockResolvedValue([
        assignment('section-b', 'class-b', 'math', 'school-b'),
      ]);
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([]);
      const records = [
        {
          id: 'admin-a',
          organizationId: 'school-a',
          classId: 'class-a',
          subjectId: 'history',
        },
        {
          id: 'assigned-b',
          organizationId: 'school-b',
          classId: 'class-b',
          subjectId: 'math',
        },
        {
          id: 'unassigned-b',
          organizationId: 'school-b',
          classId: 'class-b',
          subjectId: 'history',
        },
      ];
      mockPrismaService.assessments.findMany.mockImplementation(
        ({ where }: any) => {
          if (!where.OR) return records;
          return records.filter((record) =>
            where.OR.some((branch: any) => {
              const organizations = branch.classes?.organization_id?.in;
              return (
                organizations?.includes(record.organizationId) ||
                (branch.class_section_id === record.classId &&
                  branch.subject_id === record.subjectId)
              );
            }),
          );
        },
      );

      const result = await service.getTeacherAssessments(
        'mixed-user',
        'tenant-1',
        {
          userId: 'mixed-user',
          roles: ['admin', 'teacher'],
          roleRows: [
            { role: 'admin', organization_id: 'school-a' },
            { role: 'teacher', organization_id: 'school-b' },
          ],
        },
      );

      expect(result.map(({ id }: { id: string }) => id)).toEqual([
        'admin-a',
        'assigned-b',
      ]);
    });

    it('shares one teacher-pair scope across assessment list, detail, term, and CAT reads', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.class_subjects.findMany.mockResolvedValue([
        assignment('section-b', 'class-b', 'math', 'school-b'),
      ]);
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([]);
      mockPrismaService.assessments.findMany.mockResolvedValue([]);
      mockPrismaService.assessments.findFirst.mockResolvedValue(null);
      const caller = {
        userId: 'teacher-b',
        roles: ['teacher'],
        roleRows: [{ role: 'teacher', organization_id: 'school-b' }],
      };

      await service.getTeacherAssessments('teacher-b', 'tenant-1', caller);
      const listWhere =
        mockPrismaService.assessments.findMany.mock.calls.at(-1)[0].where;
      await service.getAssessmentDetail('assessment-b', 'tenant-1', caller);
      const detailWhere =
        mockPrismaService.assessments.findFirst.mock.calls.at(-1)[0].where
          .AND[0];
      await service.getTermAssessments('tenant-1', caller);
      const termWhere =
        mockPrismaService.assessments.findMany.mock.calls.at(-1)[0].where;
      await service.getCATs(undefined, undefined, 'tenant-1', caller);
      const catWhere =
        mockPrismaService.assessments.findMany.mock.calls.at(-1)[0].where
          .AND[0];

      const expected = {
        tenant_id: 'tenant-1',
        OR: [{ class_section_id: 'class-b', subject_id: 'math' }],
      };
      expect(listWhere).toEqual(expected);
      expect(detailWhere).toEqual(expected);
      expect(termWhere).toEqual(expected);
      expect(catWhere).toEqual(expected);
    });

    it('uses authorizedRoles rather than an unrelated HOD user role for class access', async () => {
      const caller = teacherCallerFromRequest({
        user: { sub: 'teacher-b' },
        tenantId: 'tenant-1',
        userRoles: ['teacher', 'hod'],
        authorizedRoles: ['teacher'],
        authorizedRoleRows: [{ role: 'teacher', organization_id: 'school-b' }],
      } as any);
      mockPrismaService.class_sections.findFirst.mockResolvedValue({
        id: 'section-b',
        class_id: 'class-b',
        classes: { organization_id: 'school-b' },
        programs: null,
      });
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.class_subjects.findMany.mockResolvedValue([]);
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([]);
      mockPrismaService.class_sections.findMany.mockResolvedValue([]);

      expect(caller.roles).toEqual(['teacher']);
      await expect(
        assertCallerOwnsClass(
          mockPrismaService,
          'section-b',
          'tenant-1',
          caller,
        ),
      ).rejects.toThrow('class you teach');
    });

    it('includes standalone class-teacher sections in the parent audience', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.class_subjects.findMany.mockResolvedValue([]);
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([]);
      mockPrismaService.class_sections.findMany.mockImplementation(
        ({ where }: any) =>
          where.OR?.some(
            (branch: any) => branch.classes?.class_teacher_id === 'staff-1',
          )
            ? [{ id: 'standalone-section' }]
            : [],
      );
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([
        { student_id: 'student-1' },
      ]);
      mockPrismaService.student_guardians.findMany.mockResolvedValue([
        {
          guardians: {
            id: 'guardian-1',
            user_id: 'parent-user',
            first_name: 'Ada',
            last_name: 'Parent',
            email: 'ada@example.test',
            phone_primary: '+254700000001',
          },
        },
      ]);

      const result = await service.getAllParents('teacher-b', 'tenant-1', {
        userId: 'teacher-b',
        roles: ['teacher'],
        roleRows: [{ role: 'teacher', organization_id: 'school-b' }],
      });

      expect(result).toEqual([
        expect.objectContaining({ id: 'guardian-1', full_name: 'Ada Parent' }),
      ]);
      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            class_section_id: { in: ['standalone-section'] },
          }),
        }),
      );
    });
  });
});
