import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { RubricsScoringService } from './rubrics-scoring.service';
import { PrismaService } from '../prisma/prisma.service';
import { SaveRubricScoreDto } from './dto/save-rubric-score.dto';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

describe('RubricsScoringService', () => {
  let service: RubricsScoringService;
  let prisma: any;

  const baseDto: SaveRubricScoreDto = {
    criteria_id: 'c1',
    points_awarded: 8,
  };

  // saveScore now object-level-authorizes: the WRITE path loads the submission
  // WITH its parent lms_assignments (created_by/class_id/subject_id). 'u1' owns
  // this assignment, so the existing happy-path saveScore tests still pass.
  const gradableSubmission = (assignment: Record<string, unknown> = {}) => ({
    id: 's1',
    lms_assignments: {
      created_by: 'u1',
      class_id: 'class-1',
      subject_id: 'subj-1',
      ...assignment,
    },
  });

  beforeEach(async () => {
    prisma = staffedAt(
      {
        profiles: {
          findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
        },
        assignment_submissions: { findFirst: jest.fn() },
        classes: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ organization_id: 'school-a' }),
        },
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue([
              { role: 'teacher', organization_id: 'school-a' },
            ]),
        },
        subjects: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ department_id: 'dept-science' }),
        },
        class_subjects: { findFirst: jest.fn() },
        tenants: {
          findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
        },
        hod_assignments: { findMany: jest.fn().mockResolvedValue([]) },
        staff: { findFirst: jest.fn().mockResolvedValue(null) },
        departments: { findMany: jest.fn().mockResolvedValue([]) },
        trade_departments: { findMany: jest.fn().mockResolvedValue([]) },
        staff_subject_assignments: {
          findMany: jest.fn().mockResolvedValue([]),
        },
        staff_departments: { findMany: jest.fn().mockResolvedValue([]) },
        rubric_criteria: { findFirst: jest.fn(), findMany: jest.fn() },
        rubric_levels: { findFirst: jest.fn(), findMany: jest.fn() },
        submission_rubric_scores: {
          findMany: jest.fn(),
          findFirst: jest.fn(),
          create: jest.fn(),
          update: jest.fn(),
        },
        $queryRaw: jest.fn().mockResolvedValue([{ id: 'atomic-score' }]),
      },
      'school-a',
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RubricsScoringService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<RubricsScoringService>(RubricsScoringService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('listScores', () => {
    it('returns scores joined with criteria and level, tenant-scoped', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        gradableSubmission(),
      );
      prisma.submission_rubric_scores.findMany.mockResolvedValue([
        { id: 'sc1', criteria_id: 'c1', level_id: 'l1' },
        { id: 'sc2', criteria_id: 'c2', level_id: null },
      ]);
      // R72-16: criteria + levels are now batched into ONE findMany each.
      prisma.rubric_criteria.findMany.mockResolvedValue([
        { id: 'c1' },
        { id: 'c2' },
      ]);
      prisma.rubric_levels.findMany.mockResolvedValue([{ id: 'l1' }]);

      const result = await service.listScores('s1', 'u1');

      expect(prisma.assignment_submissions.findFirst).toHaveBeenCalledWith({
        where: { id: 's1', tenant_id: 't1' },
        include: {
          lms_assignments: {
            select: { created_by: true, class_id: true, subject_id: true },
          },
        },
      });
      expect(result[0].criteria).toEqual({ id: 'c1' });
      expect(result[0].level).toEqual({ id: 'l1' });
      expect(result[1].criteria).toEqual({ id: 'c2' });
      expect(result[1].level).toBeNull();
      // batched — one query each, not a per-score findFirst pair.
      expect(prisma.rubric_criteria.findMany).toHaveBeenCalledTimes(1);
      expect(prisma.rubric_levels.findMany).toHaveBeenCalledTimes(1);
    });

    it('throws 404 when the submission is not in the caller tenant', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(null);

      await expect(service.listScores('s1', 'u1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.submission_rubric_scores.findMany).not.toHaveBeenCalled();
    });
  });

  describe('saveScore', () => {
    it('rejects a cross-tenant submission_id before any write', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(null);

      await expect(
        service.saveScore('s-foreign', baseDto, 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.rubric_criteria.findFirst).not.toHaveBeenCalled();
      expect(prisma.submission_rubric_scores.create).not.toHaveBeenCalled();
      expect(prisma.submission_rubric_scores.update).not.toHaveBeenCalled();
    });

    it('403s a non-privileged teacher who neither owns nor teaches (no write)', async () => {
      // Parent assignment is owned by another teacher and the caller does not
      // teach its (class, subject) — the shared authz must block the write.
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        gradableSubmission({ created_by: 'someone-else' }),
      );
      prisma.class_subjects.findFirst.mockResolvedValue(null);

      await expect(
        service.saveScore('s1', baseDto, 'intruder', ['teacher']),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.rubric_criteria.findFirst).not.toHaveBeenCalled();
      expect(prisma.submission_rubric_scores.create).not.toHaveBeenCalled();
      expect(prisma.submission_rubric_scores.update).not.toHaveBeenCalled();
    });

    it('allows the owning teacher to score even with a teacher role', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        gradableSubmission({ created_by: 'u1' }),
      );
      prisma.rubric_criteria.findFirst.mockResolvedValue({
        id: 'c1',
        max_points: 10,
      });
      prisma.submission_rubric_scores.findFirst.mockResolvedValue(null);
      prisma.submission_rubric_scores.create.mockResolvedValue({ id: 'new' });

      await service.saveScore('s1', baseDto, 'u1', ['teacher']);
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
      expect(prisma.class_subjects.findFirst).not.toHaveBeenCalled();
    });

    it('allows a teacher who teaches the assignment class/subject', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        gradableSubmission({ created_by: 'someone-else' }),
      );
      prisma.class_subjects.findFirst.mockResolvedValue({ id: 'cs-1' });
      prisma.rubric_criteria.findFirst.mockResolvedValue({
        id: 'c1',
        max_points: 10,
      });
      prisma.submission_rubric_scores.findFirst.mockResolvedValue(null);
      prisma.submission_rubric_scores.create.mockResolvedValue({ id: 'new' });

      await service.saveScore('s1', baseDto, 'teaching-teacher', ['teacher']);
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    });

    it('lets an HOD score an assignment in the department they head', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'hod', organization_id: 'school-a' },
      ]);
      prisma.assignment_submissions.findFirst
        .mockResolvedValueOnce(
          gradableSubmission({ created_by: 'someone-else' }),
        )
        .mockResolvedValueOnce(
          gradableSubmission({ created_by: 'someone-else' }),
        )
        .mockResolvedValueOnce({
          lms_assignments: { subject_id: 'subj-1' },
        });
      prisma.hod_assignments.findMany.mockResolvedValue([
        { department_id: 'dept-science' },
      ]);
      prisma.staff_subject_assignments.findMany.mockResolvedValue([
        { staff_id: 'science-teacher' },
      ]);
      prisma.staff_departments.findMany.mockResolvedValue([
        { department_id: 'dept-science' },
      ]);
      prisma.rubric_criteria.findFirst.mockResolvedValue({
        id: 'c1',
        max_points: 10,
      });
      prisma.submission_rubric_scores.findFirst.mockResolvedValue(null);
      prisma.submission_rubric_scores.create.mockResolvedValue({ id: 'new' });

      await service.saveScore('s1', baseDto, 'hod-user', ['hod']);
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    });

    it('rejects a cross-tenant criteria_id', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        gradableSubmission(),
      );
      prisma.rubric_criteria.findFirst.mockResolvedValue(null);

      await expect(
        service.saveScore('s1', baseDto, 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.submission_rubric_scores.create).not.toHaveBeenCalled();
    });

    it('rejects a cross-tenant level_id when one is supplied', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        gradableSubmission(),
      );
      prisma.rubric_criteria.findFirst.mockResolvedValue({
        id: 'c1',
        max_points: 10,
      });
      prisma.rubric_levels.findFirst.mockResolvedValue(null);

      await expect(
        service.saveScore('s1', { ...baseDto, level_id: 'l-foreign' }, 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.submission_rubric_scores.create).not.toHaveBeenCalled();
    });

    it('rejects points_awarded above the criterion max_points (no write)', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        gradableSubmission(),
      );
      prisma.rubric_criteria.findFirst.mockResolvedValue({
        id: 'c1',
        max_points: 10,
      });

      await expect(
        service.saveScore('s1', { ...baseDto, points_awarded: 50 }, 'u1'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.submission_rubric_scores.findFirst).not.toHaveBeenCalled();
      expect(prisma.submission_rubric_scores.create).not.toHaveBeenCalled();
      expect(prisma.submission_rubric_scores.update).not.toHaveBeenCalled();
    });

    it('rejects points_awarded that disagrees with the selected level (no write)', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        gradableSubmission(),
      );
      prisma.rubric_criteria.findFirst.mockResolvedValue({
        id: 'c1',
        max_points: 10,
      });
      prisma.rubric_levels.findFirst.mockResolvedValue({ id: 'l1', points: 6 });

      await expect(
        service.saveScore(
          's1',
          { ...baseDto, level_id: 'l1', points_awarded: 8 },
          'u1',
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.submission_rubric_scores.create).not.toHaveBeenCalled();
    });

    it('creates a new score, stamping graded_by/graded_at server-side', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        gradableSubmission(),
      );
      prisma.rubric_criteria.findFirst.mockResolvedValue({
        id: 'c1',
        max_points: 10,
      });
      prisma.submission_rubric_scores.findFirst.mockResolvedValue(null);
      prisma.submission_rubric_scores.create.mockResolvedValue({ id: 'new' });

      const result = await service.saveScore(
        's1',
        { ...baseDto, feedback: 'good' },
        'u1',
      );

      const sql = prisma.$queryRaw.mock.calls[0][0];
      expect(sql.strings.join('')).toContain(
        'ON CONFLICT (submission_id, criteria_id)',
      );
      expect(sql.values).toEqual(
        expect.arrayContaining(['t1', 's1', 'c1', 8, 'good', 'u1']),
      );
      expect(result).toEqual({ id: 'atomic-score' });
    });

    it('updates the existing score on the (submission, criteria) key', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        gradableSubmission(),
      );
      prisma.rubric_criteria.findFirst.mockResolvedValue({
        id: 'c1',
        max_points: 10,
      });
      prisma.rubric_levels.findFirst.mockResolvedValue({ id: 'l1', points: 8 });
      prisma.$queryRaw.mockResolvedValue([{ id: 'ex' }]);

      const result = await service.saveScore(
        's1',
        { ...baseDto, level_id: 'l1' },
        'u1',
      );

      const sql = prisma.$queryRaw.mock.calls[0][0];
      expect(sql.values).toEqual(expect.arrayContaining(['l1', 8, 'u1']));
      expect(prisma.submission_rubric_scores.create).not.toHaveBeenCalled();
      expect(result).toEqual({ id: 'ex' });
    });
  });

  describe('calculate', () => {
    it('sums points_awarded across the submission scores', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        gradableSubmission(),
      );
      prisma.submission_rubric_scores.findMany.mockResolvedValue([
        { points_awarded: 4 },
        { points_awarded: 6 },
        { points_awarded: null },
      ]);

      const result = await service.calculate('s1', 'u1');

      expect(result).toEqual({ totalScore: 10 });
    });

    it('rejects a caller with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);

      await expect(service.calculate('s1', 'u1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });
});
