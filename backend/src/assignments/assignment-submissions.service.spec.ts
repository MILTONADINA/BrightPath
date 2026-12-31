import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AssignmentSubmissionsService } from './assignment-submissions.service';
import { PrismaService } from '../prisma/prisma.service';
import { LmsAssignmentResultService } from './journey/lms-assignment-result.service';
import {
  ASSIGNMENT,
  INTENT,
  ORG,
  RESULT,
  STUDENT,
  TEACHER,
  TENANT as JOURNEY_TENANT,
  asPrisma,
  journeyPrismaMock,
  withAssignment,
  withScopedAttempt,
  withStaffAssignment,
} from './journey/lms-assignment-journey.spec-helper';
import { recordLegacyGrade } from './journey/legacy/lms-assignment-legacy-result.helper';
import { recordResultDeliveryEvent } from './journey/lms-assignment-result.helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

jest.mock('../common/capabilities/lms-assignment-journey.capabilities', () => {
  const actual = jest.requireActual(
    '../common/capabilities/lms-assignment-journey.capabilities',
  );
  return {
    ...actual,
    journeyCapabilitiesForRoles: () =>
      new Set(Object.values(actual.LMS_JOURNEY_CAPABILITY)),
  };
});

describe('AssignmentSubmissionsService', () => {
  let service: AssignmentSubmissionsService;

  const prisma = staffedAt(
    {
      assignment_submissions: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        create: jest.fn(),
        upsert: jest.fn(),
        // Grade-integrity lock reads the existing status; default: none (new).
        findUnique: jest.fn().mockResolvedValue(null),
      },
      class_subjects: {
        findFirst: jest.fn(),
      },
      classes: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: 'school-1' }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue(
            ['admin', 'teacher', 'class_teacher', 'principal', 'hod'].map(
              (role) => ({ role, organization_id: null }),
            ),
          ),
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
    },
    ORG,
    'school-1',
  );

  const TENANT = 't1';
  const SUB_ID = 'sub-1';
  const INTENT_ID = '00000000-0000-4000-8000-0000000000aa';

  // Feature 64 cutover: grade and return delegate to the journey result service.
  // DC-1 (stage3 merge a39639c17): the journey attempt service was dropped in
  // favour of feature 65's attempt model, so no attempt service is injected.
  const results = { record: jest.fn() };

  const editableSubmission = (status: string) => ({
    id: 'editable-submission-tagged',
    status,
    updated_at: new Date('2026-08-16T07:00:00.000Z'),
    graded_at:
      status === 'returned' ? new Date('2026-08-15T07:00:00.000Z') : null,
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssignmentSubmissionsService,
        { provide: PrismaService, useValue: prisma },
        { provide: LmsAssignmentResultService, useValue: results },
      ],
    }).compile();
    service = module.get(AssignmentSubmissionsService);
    jest.clearAllMocks();
    prisma.assignment_submissions.findUnique.mockResolvedValue(null);
    prisma.assignment_submissions.updateMany.mockResolvedValue({ count: 1 });
    prisma.assignment_submissions.create.mockResolvedValue({
      id: 'new-submission-tagged',
    });
  });

  // DC-1 (stage3 merge a39639c17): the attempt contract is feature 65's
  // POST /lms/assignments/:id/submit; this deprecated route keeps the fenced
  // legacy single-row path for legacy-anchored assignments only.
  describe('create (student submit, legacy single-row path)', () => {
    const ASG_ID = 'asg-1';
    const STUDENT_USER = 'student-user';
    beforeEach(() => {
      prisma.students.findFirst.mockResolvedValue({ id: 'student-1' });
      prisma.student_enrollments.findFirst.mockResolvedValue({ id: 'enr-1' });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: ASG_ID,
        class_id: 'class-1',
        due_date: null,
        is_published: true,
        allow_late_submission: false,
        anchor_kind: 'legacy',
      });
    });

    it('writes the legacy row with the JWT tenant + learner, never the body', async () => {
      await service.create(
        ASG_ID,
        TENANT,
        { text_content: 'answer' },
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
      const data = prisma.assignment_submissions.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        tenant_id: TENANT,
        assignment_id: ASG_ID,
        student_id: 'student-1',
        submission_text: 'answer',
        status: 'submitted',
      });
      // FR-007: the free-form file_urls column is never written.
      expect(data.file_urls).toBeUndefined();
    });

    it('no longer refuses late work when allow_late_submission is false (FR-012)', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: ASG_ID,
        class_id: 'class-1',
        due_date: new Date('2000-01-01T00:00:00Z'),
        is_published: true,
        allow_late_submission: false,
        anchor_kind: 'legacy',
      });
      await expect(
        service.create(
          ASG_ID,
          TENANT,
          { text_content: 'answer' },
          STUDENT_USER,
        ),
      ).resolves.toBeDefined();
      const data = prisma.assignment_submissions.create.mock.calls[0][0].data;
      expect(data).toMatchObject({ status: 'late' });
      expect(data.file_urls).toBeUndefined();
      // No penalty: nothing on the legacy row carries a mark.
      expect(data.score).toBeUndefined();
    });

    it('403s when no authenticated student id is present, before any write', async () => {
      await expect(
        service.create(ASG_ID, TENANT, {}, undefined),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.assignment_submissions.create).not.toHaveBeenCalled();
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
      prisma.assignment_submissions.create.mockResolvedValue({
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
      const arg = prisma.assignment_submissions.create.mock.calls[0][0];
      expect(arg.data.tenant_id).toBe(TENANT);
      expect(arg.data.student_id).toBe(STUDENT_ID);
      expect(arg.data.assignment_id).toBe(ASG_ID);
      expect(arg.data.submission_text).toBe('Work in progress');
      // NOT 'submitted' — submit still owns that flip.
      expect(arg.data.status).toBe('draft');
      expect(arg.data.submitted_at).toBeUndefined();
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
        prisma.assignment_submissions.create.mock.calls[0][0].data.status,
      ).toBe('draft');
    });

    it('re-saving a draft updates the existing row, not a duplicate', async () => {
      arrangeHappyPath();
      const existing = editableSubmission('draft');
      prisma.assignment_submissions.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(existing)
        .mockResolvedValueOnce({ ...existing, submission_text: 'v2' });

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

      expect(
        prisma.assignment_submissions.create.mock.calls[0][0].data
          .submission_text,
      ).toBe('v1');
      expect(
        prisma.assignment_submissions.updateMany.mock.calls[0][0].data
          .submission_text,
      ).toBe('v2');
    });

    it('clears every stale grade field when returned work first enters draft', async () => {
      arrangeHappyPath();
      prisma.assignment_submissions.findUnique.mockResolvedValue(
        editableSubmission('returned'),
      );

      await service.saveDraft(
        ASG_ID,
        TENANT,
        { text_content: 'tagged revision draft' },
        STUDENT_USER,
      );

      const data =
        prisma.assignment_submissions.updateMany.mock.calls[0][0].data;
      expect(data).toEqual(
        expect.objectContaining({
          status: 'draft',
          score: null,
          letter_grade: null,
          feedback: null,
          graded_by: null,
          graded_at: null,
        }),
      );
    });

    it('preserves the grade columns untouched when re-saving an ordinary draft', async () => {
      arrangeHappyPath();
      prisma.assignment_submissions.findUnique.mockResolvedValue(
        editableSubmission('draft'),
      );

      await service.saveDraft(
        ASG_ID,
        TENANT,
        { text_content: 'tagged ordinary draft' },
        STUDENT_USER,
      );

      const data =
        prisma.assignment_submissions.updateMany.mock.calls[0][0].data;
      const gradeFields = [
        'score',
        'letter_grade',
        'feedback',
        'graded_by',
        'graded_at',
      ];
      expect(gradeFields).not.toHaveLength(0);
      for (const field of gradeFields) {
        expect(data).not.toHaveProperty(field);
      }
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

  describe('grade (Feature 64: superseding result version)', () => {
    const ASG_ID = 'asg-1';
    beforeEach(() => {
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        id: SUB_ID,
        assignment_id: ASG_ID,
        student_id: 'student-1',
      });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: ASG_ID,
        class_id: 'class-1',
        subject_id: null,
        title: 'Essay',
        description: 'd',
        instructions: null,
        max_score: new Prisma.Decimal(20),
        due_date: null,
        classes: { tenant_id: TENANT, organization_id: 'school-1' },
      });
      // DC-1: the committed attempt is a feature 65 lms_assignment_attempts row.
      (prisma as unknown as Record<string, unknown>).lms_assignment_attempts = {
        findFirst: jest.fn().mockResolvedValue({ id: 'att-1' }),
      };
      (prisma as unknown as Record<string, unknown>).assignment_results = {
        findFirst: jest.fn().mockResolvedValue({
          result_version: 2,
          score: new Prisma.Decimal('15.5'),
          feedback: 'good',
          created_at: new Date('2026-11-03T08:00:00Z'),
        }),
      };
      results.record.mockResolvedValue({
        replayed: false,
        body: { resultId: 'res-2', resultVersion: 2, state: 'DRAFT' },
      });
    });

    it('records a new version through the result service instead of overwriting in place', async () => {
      const out = await service.grade(
        SUB_ID,
        TENANT,
        {
          intent_id: INTENT_ID,
          score: 15.5,
          feedback: 'good',
          base_result_version: 1,
        },
        'teacher-1',
      );
      expect(results.record).toHaveBeenCalledWith(
        TENANT,
        'teacher-1',
        'att-1',
        {
          intent_id: INTENT_ID,
          score: '15.50',
          feedback: 'good',
          action: 'SAVE',
          baseResultVersion: 1,
        },
      );
      expect(out.body).toMatchObject({
        resultVersion: 2,
        submissionId: SUB_ID,
      });
      // The legacy columns mirror the new latest version (dual-write only).
      expect(prisma.assignment_submissions.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: SUB_ID, tenant_id: TENANT }),
          data: expect.objectContaining({
            status: 'graded',
            graded_by: 'teacher-1',
          }),
        }),
      );
    });

    it('asks for RETURN when return_to_student is set (the review rule then decides)', async () => {
      await service.grade(
        SUB_ID,
        TENANT,
        {
          intent_id: INTENT_ID,
          score: 10,
          return_to_student: true,
          base_result_version: 0,
        },
        'teacher-1',
      );
      expect(results.record.mock.calls[0][3]).toMatchObject({
        action: 'RETURN',
        baseResultVersion: 0,
      });
    });

    it('404s a submission outside the tenant without calling the result service', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(null);
      await expect(
        service.grade(
          SUB_ID,
          TENANT,
          { intent_id: INTENT_ID, score: 1, base_result_version: 0 },
          'u1',
        ),
      ).rejects.toMatchObject({ status: 404 });
      expect(results.record).not.toHaveBeenCalled();
    });

    it('does not rewrite the legacy columns when a replayed version is no longer the latest', async () => {
      results.record.mockResolvedValue({
        replayed: true,
        body: { resultId: 'res-1', resultVersion: 1, state: 'DRAFT' },
      });
      await service.grade(
        SUB_ID,
        TENANT,
        { intent_id: INTENT_ID, score: 10, base_result_version: 0 },
        't',
      );
      expect(prisma.assignment_submissions.updateMany).not.toHaveBeenCalled();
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
        orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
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

    it('follows the stable cursor until every authorized submission is materialized', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValue({
        created_by: 'owner-teacher',
        class_id: 'class-1',
        subject_id: 'subj-1',
        max_score: new Prisma.Decimal('50.00'),
      });
      const row = (id: string) => ({
        id,
        status: 'submitted',
        score: null,
        letter_grade: null,
        students: {
          first_name: 'Ada',
          last_name: id,
          preferred_name: null,
        },
      });
      prisma.assignment_submissions.findMany
        .mockResolvedValueOnce(
          Array.from({ length: 1000 }, (_, index) => row(`sub-${index}`)),
        )
        .mockResolvedValueOnce([row('sub-1000')]);

      const result = await service.listForAssignment(
        ASG_ID,
        TENANT,
        'owner-teacher',
        ['teacher'],
      );

      expect(result).toHaveLength(1001);
      expect(prisma.assignment_submissions.findMany).toHaveBeenCalledTimes(2);
      expect(
        prisma.assignment_submissions.findMany.mock.calls[1][0],
      ).toMatchObject({
        cursor: { id: 'sub-999' },
        skip: 1,
        take: 1000,
      });
    });
  });

  describe('returnToStudent (Feature 64: RETURN version)', () => {
    const ASG_ID = 'asg-1';
    beforeEach(() => {
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        id: SUB_ID,
        assignment_id: ASG_ID,
        student_id: 'student-1',
      });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: ASG_ID,
        class_id: 'class-1',
        subject_id: null,
        title: 'Essay',
        description: 'd',
        instructions: null,
        max_score: new Prisma.Decimal(20),
        due_date: null,
        classes: { tenant_id: TENANT, organization_id: 'school-1' },
      });
      // DC-1: the committed attempt is a feature 65 lms_assignment_attempts row.
      (prisma as unknown as Record<string, unknown>).lms_assignment_attempts = {
        findFirst: jest.fn().mockResolvedValue({ id: 'att-1' }),
      };
    });

    it('carries the base score forward into a new RETURN version', async () => {
      (prisma as unknown as Record<string, unknown>).assignment_results = {
        findFirst: jest.fn().mockResolvedValue({
          score: new Prisma.Decimal('12'),
          feedback: 'old',
        }),
      };
      results.record.mockResolvedValue({
        replayed: false,
        body: { resultId: 'res-2', resultVersion: 2, state: 'RETURNED' },
      });
      await service.returnToStudent(
        SUB_ID,
        TENANT,
        { intent_id: INTENT_ID, feedback: 'see me', base_result_version: 1 },
        'teacher-1',
      );
      expect(results.record.mock.calls[0][3]).toEqual({
        intent_id: INTENT_ID,
        score: '12.00',
        feedback: 'see me',
        action: 'RETURN',
        baseResultVersion: 1,
      });
    });

    it('answers STALE_BASE_RESULT when the base version does not exist', async () => {
      (prisma as unknown as Record<string, unknown>).assignment_results = {
        findFirst: jest.fn().mockResolvedValue(null),
      };
      await expect(
        service.returnToStudent(
          SUB_ID,
          TENANT,
          { intent_id: INTENT_ID, base_result_version: 3 },
          't',
        ),
      ).rejects.toMatchObject({ status: 409 });
      expect(results.record).not.toHaveBeenCalled();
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

/**
 * Feature 64 D3 anchor: the legacy grade route, now delegated to the real result service,
 * creates a superseding version (never an in-place overwrite), and delivery state and the
 * learner read stay separate fields moved by separate events (FR-009, FR-010).
 */
describe('BP-BLUEPRINT-0655-001', () => {
  it('BP-BLUEPRINT-0655-AC-001: Result delivery, learner read and corrections stay separate', async () => {
    const prisma = journeyPrismaMock() as ReturnType<
      typeof journeyPrismaMock
    > & {
      assignment_submissions: Record<string, jest.Mock>;
    };
    withAssignment(prisma);
    withStaffAssignment(prisma);
    prisma.assignment_submissions = {
      findFirst: jest.fn().mockResolvedValue({
        id: 'sub-1',
        assignment_id: ASSIGNMENT,
        student_id: STUDENT,
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    };
    // DC-1: a feature 65 attempt bound to policy version 1 (maximum 20).
    withScopedAttempt(prisma, { maxScore: new Prisma.Decimal(20) });
    prisma.assignment_results.findFirst
      .mockResolvedValueOnce(null) // no replay of this intent
      .mockResolvedValueOnce({ id: RESULT, result_version: 1 }) // latest before the correction
      .mockResolvedValueOnce({
        result_version: 2,
        score: new Prisma.Decimal('18.00'),
        feedback: 'corrected',
        created_at: new Date('2026-11-04T08:00:00Z'),
      });
    prisma.assignment_results.create.mockResolvedValue({
      id: 'result-2',
      result_version: 2,
      state: 'DRAFT',
    });

    const results = new LmsAssignmentResultService(asPrisma(prisma));
    const out = await recordLegacyGrade(asPrisma(prisma), results, {
      tenantId: JOURNEY_TENANT,
      actorId: TEACHER,
      submissionId: 'sub-1',
      dto: {
        intent_id: INTENT,
        score: 18,
        feedback: 'corrected',
        base_result_version: 1,
      },
    });

    // Correction = new version 2 superseding version 1; version 1 is never updated.
    expect(out.body).toMatchObject({ resultVersion: 2, submissionId: 'sub-1' });
    expect(
      prisma.assignment_results.create.mock.calls[0][0].data,
    ).toMatchObject({
      result_version: 2,
      supersedes_id: RESULT,
      score: new Prisma.Decimal('18.00'),
    });
    expect(prisma.assignment_results.updateMany).not.toHaveBeenCalled();

    // A provider event moves delivery state only and never writes a read receipt.
    await recordResultDeliveryEvent(
      asPrisma(prisma),
      { tenantId: JOURNEY_TENANT, organizationId: ORG, resultId: 'result-2' },
      'DELIVERED',
    );
    const delivery = prisma.assignment_results.updateMany.mock.calls[0][0];
    expect(Object.keys(delivery.data).sort()).toEqual([
      'delivery_state',
      'delivery_updated_at',
    ]);
    expect(delivery.where).toMatchObject({
      tenant_id: JOURNEY_TENANT,
      organization_id: ORG,
    });
    expect(prisma.assignment_result_reads.createMany).not.toHaveBeenCalled();
  });
});

describe('BPB-LMS-ASSIGNMENT-MODEL D3 server primitives', () => {
  const modelSubmission = {
    id: 'sub-m',
    tenant_id: 't1',
    status: 'submitted',
    updated_at: new Date('2026-11-01T00:00:00.000Z'),
    submission_text: 'work',
    submission_notes: null,
    lms_assignments: {
      created_by: 'teacher-1',
      class_id: 'c1',
      subject_id: 's1',
      max_score: null,
      anchor_kind: 'class_subject',
    },
  };

  it('US-65.5 / FR-005: a score, grader or penalty cannot be written onto the submission of a versioned assignment', async () => {
    const prisma: any = {
      assignment_submissions: {
        findFirst: jest.fn().mockResolvedValue(modelSubmission),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
    };
    const service = new AssignmentSubmissionsService(prisma);
    // "Penalized" score and a plain grade are refused the same way, before any write.
    for (const dto of [{ score: 72, feedback: 'late: -10%' }, { score: 80 }]) {
      const error = await service
        .grade('sub-m', 't1', dto as never, 'teacher-1', ['teacher'])
        .catch((e) => e);
      expect(error).toMatchObject({
        code: 'SUBMISSION_RESULT_COLUMNS_FORBIDDEN',
      });
      expect(error.getStatus()).toBe(400);
    }
    await expect(
      service.returnToStudent(
        'sub-m',
        't1',
        { feedback: 'redo' } as never,
        'teacher-1',
        ['teacher'],
      ),
    ).rejects.toMatchObject({ code: 'SUBMISSION_RESULT_COLUMNS_FORBIDDEN' });
    expect(prisma.assignment_submissions.update).not.toHaveBeenCalled();
    expect(prisma.assignment_submissions.updateMany).not.toHaveBeenCalled();
  });
});
