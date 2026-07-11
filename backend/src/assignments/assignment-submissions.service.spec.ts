import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AssignmentSubmissionsService } from './assignment-submissions.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AssignmentSubmissionsService', () => {
  let service: AssignmentSubmissionsService;

  const prisma = {
    assignment_submissions: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn(),
      // Grade-integrity lock reads the existing status; default: none (new).
      findUnique: jest.fn().mockResolvedValue(null),
    },
    class_subjects: {
      findFirst: jest.fn(),
    },
    students: {
      findFirst: jest.fn(),
    },
    lms_assignments: {
      findFirst: jest.fn(),
    },
    student_enrollments: {
      findFirst: jest.fn(),
    },
  };

  const TENANT = 't1';
  const SUB_ID = 'sub-1';

  const submissionWith = (assignment: Record<string, unknown>) => ({
    id: SUB_ID,
    tenant_id: TENANT,
    lms_assignments: {
      created_by: 'owner-teacher',
      class_id: 'class-1',
      subject_id: 'subj-1',
      max_score: 100,
      ...assignment,
    },
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssignmentSubmissionsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(AssignmentSubmissionsService);
    jest.clearAllMocks();
  });

  describe('create (student submit)', () => {
    const ASG_ID = 'asg-1';
    const STUDENT_USER = 'student-user';
    const STUDENT_ID = 'student-1';

    const arrangeHappyPath = (
      assignment: Partial<{
        is_published: boolean;
        due_date: Date | null;
        allow_late_submission: boolean;
        class_id: string | null;
      }> = {},
    ) => {
      prisma.students.findFirst.mockResolvedValue({ id: STUDENT_ID });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: ASG_ID,
        class_id: 'class-1',
        due_date: null,
        is_published: true,
        allow_late_submission: false,
        ...assignment,
      });
      prisma.student_enrollments.findFirst.mockResolvedValue({ id: 'enr-1' });
      prisma.assignment_submissions.upsert.mockResolvedValue({
        id: 'sub-new',
        status: 'submitted',
      });
    };

    it('upserts with server-derived tenant + student, never the body', async () => {
      arrangeHappyPath();

      await service.create(
        ASG_ID,
        TENANT,
        { text_content: 'My answer', submission_notes: 'ran late, sorry' },
        STUDENT_USER,
      );

      // Student resolved from the JWT sub via profile_id, scoped to the tenant.
      expect(prisma.students.findFirst).toHaveBeenCalledWith({
        where: {
          profile_id: STUDENT_USER,
          tenant_id: TENANT,
          deleted_at: null,
        },
        select: { id: true },
      });
      const arg = prisma.assignment_submissions.upsert.mock.calls[0][0];
      expect(arg.where).toEqual({
        assignment_id_student_id: {
          assignment_id: ASG_ID,
          student_id: STUDENT_ID,
        },
      });
      expect(arg.create.tenant_id).toBe(TENANT);
      expect(arg.create.student_id).toBe(STUDENT_ID);
      expect(arg.create.assignment_id).toBe(ASG_ID);
      expect(arg.create.submission_text).toBe('My answer');
      // The grader-facing note is now persisted (was silently dropped).
      expect(arg.create.submission_notes).toBe('ran late, sorry');
      expect(arg.update.submission_notes).toBe('ran late, sorry');
      expect(arg.create.status).toBe('submitted');
      expect(arg.update.status).toBe('submitted');
      expect(arg.create.submitted_at).toBeInstanceOf(Date);
    });

    it('rejects re-submitting an already-graded submission (grade-integrity lock)', async () => {
      arrangeHappyPath();
      prisma.assignment_submissions.findUnique.mockResolvedValue({
        status: 'graded',
      });
      await expect(
        service.create(ASG_ID, TENANT, { text_content: 'x' }, STUDENT_USER),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.assignment_submissions.upsert).not.toHaveBeenCalled();
    });

    it('clears the stale grade when re-submitting a RETURNED submission', async () => {
      arrangeHappyPath();
      prisma.assignment_submissions.findUnique.mockResolvedValue({
        status: 'returned',
      });
      await service.create(
        ASG_ID,
        TENANT,
        { text_content: 'redo' },
        STUDENT_USER,
      );
      const arg = prisma.assignment_submissions.upsert.mock.calls[0][0];
      expect(arg.update.score).toBeNull();
      expect(arg.update.feedback).toBeNull();
      expect(arg.update.graded_by).toBeNull();
      expect(arg.update.graded_at).toBeNull();
      expect(arg.update.status).toBe('submitted');
    });

    it('flags status=late when past due but late submission is allowed', async () => {
      arrangeHappyPath({
        due_date: new Date('2000-01-01T00:00:00Z'),
        allow_late_submission: true,
      });

      await service.create(ASG_ID, TENANT, {}, STUDENT_USER);
      expect(
        prisma.assignment_submissions.upsert.mock.calls[0][0].create.status,
      ).toBe('late');
    });

    it('rejects a submission past due when late submission is not allowed', async () => {
      arrangeHappyPath({
        due_date: new Date('2000-01-01T00:00:00Z'),
        allow_late_submission: false,
      });

      await expect(
        service.create(ASG_ID, TENANT, {}, STUDENT_USER),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.assignment_submissions.upsert).not.toHaveBeenCalled();
    });

    it('403s when the caller is not a student in the tenant', async () => {
      prisma.students.findFirst.mockResolvedValue(null);
      await expect(
        service.create(ASG_ID, TENANT, {}, STUDENT_USER),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('404s when the assignment is not in the caller tenant', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: STUDENT_ID });
      prisma.lms_assignments.findFirst.mockResolvedValue(null);
      await expect(
        service.create(ASG_ID, TENANT, {}, STUDENT_USER),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects submitting to an unpublished assignment', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: STUDENT_ID });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: ASG_ID,
        class_id: 'class-1',
        due_date: null,
        is_published: false,
        allow_late_submission: false,
      });
      await expect(
        service.create(ASG_ID, TENANT, {}, STUDENT_USER),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('403s a student not enrolled in the assignment class', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: STUDENT_ID });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: ASG_ID,
        class_id: 'class-1',
        due_date: null,
        is_published: true,
        allow_late_submission: false,
      });
      prisma.student_enrollments.findFirst.mockResolvedValue(null);
      await expect(
        service.create(ASG_ID, TENANT, {}, STUDENT_USER),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.assignment_submissions.upsert).not.toHaveBeenCalled();
    });

    it('403s when the assignment is not bound to any class', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: STUDENT_ID });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: ASG_ID,
        class_id: null,
        due_date: null,
        is_published: true,
        allow_late_submission: false,
      });
      await expect(
        service.create(ASG_ID, TENANT, {}, STUDENT_USER),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.student_enrollments.findFirst).not.toHaveBeenCalled();
    });

    it('403s when no authenticated student id is present', async () => {
      await expect(
        service.create(ASG_ID, TENANT, {}, undefined),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.students.findFirst).not.toHaveBeenCalled();
    });

    it('a double-submit updates the existing row (idempotent upsert)', async () => {
      arrangeHappyPath();
      prisma.assignment_submissions.upsert
        .mockResolvedValueOnce({ id: 'sub-x', status: 'submitted' })
        .mockResolvedValueOnce({ id: 'sub-x', status: 'submitted' });

      await service.create(
        ASG_ID,
        TENANT,
        { text_content: 'v1' },
        STUDENT_USER,
      );
      await service.create(
        ASG_ID,
        TENANT,
        { text_content: 'v2' },
        STUDENT_USER,
      );

      // Both calls target the same natural key — upsert, never a duplicate create.
      const first = prisma.assignment_submissions.upsert.mock.calls[0][0];
      const second = prisma.assignment_submissions.upsert.mock.calls[1][0];
      expect(first.where).toEqual(second.where);
      expect(second.update.submission_text).toBe('v2');
    });
  });

  describe('saveDraft (student draft)', () => {
    const ASG_ID = 'asg-1';
    const STUDENT_USER = 'student-user';
    const STUDENT_ID = 'student-1';

    const arrangeHappyPath = (
      assignment: Partial<{
        is_published: boolean;
        due_date: Date | null;
        allow_late_submission: boolean;
        class_id: string | null;
      }> = {},
    ) => {
      prisma.students.findFirst.mockResolvedValue({ id: STUDENT_ID });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: ASG_ID,
        class_id: 'class-1',
        due_date: null,
        is_published: true,
        allow_late_submission: false,
        ...assignment,
      });
      prisma.student_enrollments.findFirst.mockResolvedValue({ id: 'enr-1' });
      prisma.assignment_submissions.upsert.mockResolvedValue({
        id: 'draft-new',
        status: 'draft',
      });
    };

    it('upserts status=draft with server-derived tenant + student, never the body', async () => {
      arrangeHappyPath();

      await service.saveDraft(
        ASG_ID,
        TENANT,
        { text_content: 'Work in progress' },
        STUDENT_USER,
      );

      expect(prisma.students.findFirst).toHaveBeenCalledWith({
        where: {
          profile_id: STUDENT_USER,
          tenant_id: TENANT,
          deleted_at: null,
        },
        select: { id: true },
      });
      const arg = prisma.assignment_submissions.upsert.mock.calls[0][0];
      expect(arg.where).toEqual({
        assignment_id_student_id: {
          assignment_id: ASG_ID,
          student_id: STUDENT_ID,
        },
      });
      expect(arg.create.tenant_id).toBe(TENANT);
      expect(arg.create.student_id).toBe(STUDENT_ID);
      expect(arg.create.assignment_id).toBe(ASG_ID);
      expect(arg.create.submission_text).toBe('Work in progress');
      // NOT 'submitted' — submit still owns that flip.
      expect(arg.create.status).toBe('draft');
      expect(arg.update.status).toBe('draft');
      expect(arg.create.submitted_at).toBeUndefined();
    });

    it('saves a draft even when past due (no due-date gate before submit)', async () => {
      arrangeHappyPath({
        due_date: new Date('2000-01-01T00:00:00Z'),
        allow_late_submission: false,
      });

      await service.saveDraft(
        ASG_ID,
        TENANT,
        { text_content: 'late draft' },
        STUDENT_USER,
      );
      expect(
        prisma.assignment_submissions.upsert.mock.calls[0][0].create.status,
      ).toBe('draft');
    });

    it('re-saving a draft updates the existing row, not a duplicate', async () => {
      arrangeHappyPath();
      prisma.assignment_submissions.upsert
        .mockResolvedValueOnce({ id: 'draft-x', status: 'draft' })
        .mockResolvedValueOnce({ id: 'draft-x', status: 'draft' });

      await service.saveDraft(
        ASG_ID,
        TENANT,
        { text_content: 'v1' },
        STUDENT_USER,
      );
      await service.saveDraft(
        ASG_ID,
        TENANT,
        { text_content: 'v2' },
        STUDENT_USER,
      );

      const first = prisma.assignment_submissions.upsert.mock.calls[0][0];
      const second = prisma.assignment_submissions.upsert.mock.calls[1][0];
      expect(first.where).toEqual(second.where);
      expect(second.update.submission_text).toBe('v2');
    });

    it('403s when the caller is not a student in the tenant', async () => {
      prisma.students.findFirst.mockResolvedValue(null);
      await expect(
        service.saveDraft(ASG_ID, TENANT, {}, STUDENT_USER),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.assignment_submissions.upsert).not.toHaveBeenCalled();
    });

    it('403s a student not enrolled in the assignment class', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: STUDENT_ID });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: ASG_ID,
        class_id: 'class-1',
        due_date: null,
        is_published: true,
        allow_late_submission: false,
      });
      prisma.student_enrollments.findFirst.mockResolvedValue(null);
      await expect(
        service.saveDraft(ASG_ID, TENANT, {}, STUDENT_USER),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.assignment_submissions.upsert).not.toHaveBeenCalled();
    });

    it('404s when the assignment is not in the caller tenant', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: STUDENT_ID });
      prisma.lms_assignments.findFirst.mockResolvedValue(null);
      await expect(
        service.saveDraft(ASG_ID, TENANT, {}, STUDENT_USER),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects a draft for an unpublished assignment', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: STUDENT_ID });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: ASG_ID,
        class_id: 'class-1',
        due_date: null,
        is_published: false,
        allow_late_submission: false,
      });
      await expect(
        service.saveDraft(ASG_ID, TENANT, {}, STUDENT_USER),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('403s when no authenticated student id is present', async () => {
      await expect(
        service.saveDraft(ASG_ID, TENANT, {}, undefined),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.students.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('grade', () => {
    it('persists score/feedback/graded_by and sets status=graded', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        submissionWith({}),
      );
      prisma.assignment_submissions.update.mockResolvedValue({ id: SUB_ID });

      await service.grade(
        SUB_ID,
        TENANT,
        { score: 90, feedback: 'Good' },
        'owner-teacher',
        ['teacher'],
      );

      const arg = prisma.assignment_submissions.update.mock.calls[0][0];
      expect(arg.where).toEqual({ id: SUB_ID });
      expect(Number(arg.data.score)).toBe(90);
      expect(arg.data.feedback).toBe('Good');
      expect(arg.data.status).toBe('graded');
      expect(arg.data.graded_by).toBe('owner-teacher');
      expect(arg.data.graded_at).toBeInstanceOf(Date);
      // No letter grade supplied -> the column is not touched.
      expect(arg.data).not.toHaveProperty('letter_grade');
    });

    it('persists the letter grade when provided', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        submissionWith({}),
      );
      prisma.assignment_submissions.update.mockResolvedValue({ id: SUB_ID });

      await service.grade(
        SUB_ID,
        TENANT,
        { score: 90, grade: 'A-' },
        'owner-teacher',
        ['teacher'],
      );

      expect(
        prisma.assignment_submissions.update.mock.calls[0][0].data.letter_grade,
      ).toBe('A-');
    });

    it('sets status=returned when return_to_student is true', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        submissionWith({}),
      );
      prisma.assignment_submissions.update.mockResolvedValue({ id: SUB_ID });

      await service.grade(
        SUB_ID,
        TENANT,
        { score: 50, return_to_student: true },
        undefined,
        ['admin'],
      );

      expect(
        prisma.assignment_submissions.update.mock.calls[0][0].data.status,
      ).toBe('returned');
    });

    it('rejects a score above the assignment total', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        submissionWith({ max_score: 20 }),
      );
      await expect(
        service.grade(SUB_ID, TENANT, { score: 21 }, 'owner-teacher', [
          'teacher',
        ]),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.assignment_submissions.update).not.toHaveBeenCalled();
    });

    it('404s when the submission is not in the caller tenant', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(null);
      await expect(
        service.grade(SUB_ID, TENANT, { score: 10 }, 'u1', ['teacher']),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('403s for an unauthorized teacher who neither owns nor teaches', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        submissionWith({ created_by: 'someone-else' }),
      );
      prisma.class_subjects.findFirst.mockResolvedValue(null);
      await expect(
        service.grade(SUB_ID, TENANT, { score: 10 }, 'intruder', ['teacher']),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('allows a teacher who teaches the assignment class/subject', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        submissionWith({ created_by: 'someone-else' }),
      );
      prisma.class_subjects.findFirst.mockResolvedValue({ id: 'cs-1' });
      prisma.assignment_submissions.update.mockResolvedValue({ id: SUB_ID });

      await service.grade(SUB_ID, TENANT, { score: 10 }, 'teaching-teacher', [
        'teacher',
      ]);
      expect(prisma.assignment_submissions.update).toHaveBeenCalled();
    });
  });

  describe('listForAssignment', () => {
    const ASG_ID = 'asg-1';

    it('404s when the assignment is not in the caller tenant', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValue(null);
      await expect(
        service.listForAssignment(ASG_ID, TENANT, 'u1', ['teacher']),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.assignment_submissions.findMany).not.toHaveBeenCalled();
    });

    it('403s for a teacher who neither owns nor teaches the assignment', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValue({
        created_by: 'someone-else',
        class_id: 'class-1',
        subject_id: 'subj-1',
      });
      prisma.class_subjects.findFirst.mockResolvedValue(null);
      await expect(
        service.listForAssignment(ASG_ID, TENANT, 'intruder', ['teacher']),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.assignment_submissions.findMany).not.toHaveBeenCalled();
    });

    it('maps submissions to a UI shape for an authorized owner', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValue({
        created_by: 'owner-teacher',
        class_id: 'class-1',
        subject_id: 'subj-1',
        max_score: 50,
      });
      prisma.assignment_submissions.findMany.mockResolvedValue([
        {
          id: SUB_ID,
          status: 'graded',
          score: new Prisma.Decimal('42.50'),
          letter_grade: 'A-',
          students: {
            first_name: 'Ada',
            last_name: 'Lovelace',
            preferred_name: null,
          },
        },
        {
          id: 'sub-2',
          status: 'submitted',
          score: null,
          letter_grade: null,
          students: {
            first_name: 'Grace',
            last_name: 'Hopper',
            preferred_name: 'Amazing Grace',
          },
        },
      ]);

      const result = await service.listForAssignment(
        ASG_ID,
        TENANT,
        'owner-teacher',
        ['teacher'],
      );

      // Decimal score is coerced, student/max_score surfaced, and the persisted
      // letter_grade is aliased to `grade` (null when unset) for the UI.
      expect(result).toEqual([
        {
          id: SUB_ID,
          status: 'graded',
          student_name: 'Ada Lovelace',
          score: 42.5,
          grade: 'A-',
          max_score: 50,
        },
        {
          id: 'sub-2',
          status: 'submitted',
          student_name: 'Amazing Grace Hopper',
          score: null,
          grade: null,
          max_score: 50,
        },
      ]);
      expect(prisma.assignment_submissions.findMany).toHaveBeenCalledWith({
        where: { assignment_id: ASG_ID, tenant_id: TENANT },
        orderBy: { created_at: 'asc' },
        take: 1000,
        include: {
          students: {
            select: {
              first_name: true,
              last_name: true,
              preferred_name: true,
            },
          },
        },
      });
    });
  });

  describe('returnToStudent', () => {
    it('flips status to returned and applies feedback', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        submissionWith({}),
      );
      prisma.assignment_submissions.update.mockResolvedValue({ id: SUB_ID });

      await service.returnToStudent(
        SUB_ID,
        TENANT,
        { feedback: 'Revise' },
        'owner-teacher',
        ['teacher'],
      );

      const arg = prisma.assignment_submissions.update.mock.calls[0][0];
      expect(arg.data.status).toBe('returned');
      expect(arg.data.feedback).toBe('Revise');
    });

    it('omits feedback from the update when not provided', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        submissionWith({}),
      );
      prisma.assignment_submissions.update.mockResolvedValue({ id: SUB_ID });

      await service.returnToStudent(SUB_ID, TENANT, {}, undefined, ['admin']);
      expect(
        prisma.assignment_submissions.update.mock.calls[0][0].data,
      ).not.toHaveProperty('feedback');
    });
  });

  describe('getStudentSubmission (student own-submission read)', () => {
    const ASG_ID = 'asg-1';

    it('returns null without an authenticated user, without querying', async () => {
      const result = await service.getStudentSubmission(
        ASG_ID,
        TENANT,
        undefined,
      );
      expect(result).toBeNull();
      expect(prisma.assignment_submissions.findFirst).not.toHaveBeenCalled();
    });

    it("scopes the read to the caller's own student via profile_id (IDOR-safe)", async () => {
      const row = { id: 'sub-9', status: 'draft', submission_text: 'wip' };
      prisma.assignment_submissions.findFirst.mockResolvedValue(row);

      const result = await service.getStudentSubmission(
        ASG_ID,
        TENANT,
        'user-42',
      );

      expect(result).toBe(row);
      // The URL :studentId is never trusted; ownership is the JWT student.
      expect(prisma.assignment_submissions.findFirst).toHaveBeenCalledWith({
        where: {
          assignment_id: ASG_ID,
          tenant_id: TENANT,
          students: { profile_id: 'user-42', deleted_at: null },
        },
      });
    });

    it('returns null when the student has no submission yet', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(null);
      const result = await service.getStudentSubmission(
        ASG_ID,
        TENANT,
        'user-42',
      );
      expect(result).toBeNull();
    });
  });
});
