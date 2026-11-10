import { Test, TestingModule } from '@nestjs/testing';
import { GradesAssessmentsListService } from './grades-assessments-list.service';
import { PrismaService } from '../prisma/prisma.service';

describe('GradesAssessmentsListService', () => {
  let service: GradesAssessmentsListService;

  const prisma: any = {
    assessments: {
      findMany: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    // US-52.1 / FR-002: the list reads rows and count in one snapshot.
    $queryRaw: jest
      .fn()
      .mockResolvedValue([{ now: new Date('2026-11-10T07:00:00.000Z') }]),
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(prisma)),
    grades: {
      groupBy: jest.fn(),
    },
    user_roles: {
      findMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradesAssessmentsListService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(GradesAssessmentsListService);
    prisma.assessments.count.mockResolvedValue(0);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ============ listForPortal ============

  describe('listForPortal', () => {
    it('returns the requested bounded page and metadata past row 100', async () => {
      prisma.assessments.findMany.mockResolvedValue([{ id: 'a101' }]);
      prisma.assessments.count.mockResolvedValue(101);

      const result = await (service.listForPortal as any)(
        't1',
        undefined,
        'class-1',
        2,
        100,
      );

      expect(prisma.assessments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 't1', class_section_id: 'class-1' },
          skip: 100,
          take: 100,
        }),
      );
      expect(result).toEqual({
        data: [{ id: 'a101' }],
        meta: expect.objectContaining({
          total: 101,
          cohort_total: 101,
          page_count: 1,
          page: 2,
          limit: 100,
          hasMore: false,
        }),
      });
    });

    it('lists tenant assessments scoped by tenant, no search filter', async () => {
      prisma.assessments.findMany.mockResolvedValue([{ id: 'a1' }]);
      prisma.assessments.count.mockResolvedValue(1);
      const result = await service.listForPortal('t1');
      expect(result).toEqual({
        data: [{ id: 'a1' }],
        meta: expect.objectContaining({
          total: 1,
          cohort_total: 1,
          page_count: 1,
          page: 1,
          limit: 25,
          hasMore: false,
        }),
      });
      expect(prisma.assessments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 't1' },
          include: expect.objectContaining({
            courses: {
              select: { course_name: true, course_code: true },
            },
          }),
          skip: 0,
          take: 25,
        }),
      );
    });

    it('applies a case-insensitive name contains filter when search is given', async () => {
      prisma.assessments.findMany.mockResolvedValue([]);
      await service.listForPortal('t1', '  Final ');
      expect(prisma.assessments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 't1',
            name: { contains: 'Final', mode: 'insensitive' },
          },
        }),
      );
    });

    it('ignores a blank/whitespace-only search', async () => {
      prisma.assessments.findMany.mockResolvedValue([]);
      await service.listForPortal('t1', '   ');
      expect(prisma.assessments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 't1' } }),
      );
    });

    it('filters by parent class before applying the bounded page', async () => {
      prisma.assessments.findMany.mockResolvedValue([{ id: 'target' }]);

      await service.listForPortal('t1', undefined, 'class-1');

      expect(prisma.assessments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 't1',
            class_section_id: 'class-1',
          },
          skip: 0,
          take: 25,
        }),
      );
    });

    it('filters by academic term before pagination', async () => {
      prisma.assessments.findMany.mockResolvedValue([]);

      await service.listForPortal('t1', undefined, undefined, 1, 25, 'term-1');

      expect(prisma.assessments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 't1', term_id: 'term-1' },
        }),
      );
    });

    it('does not let an unrelated school role widen an admin list', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: 'school-a' },
        { role: 'student', organization_id: 'school-b' },
      ]);
      prisma.assessments.findMany.mockResolvedValue([]);

      await service.listForPortal(
        't1',
        undefined,
        undefined,
        1,
        25,
        undefined,
        { userId: 'admin-a', roles: ['admin'] },
      );

      expect(prisma.assessments.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: 't1',
        OR: [
          {
            AND: [
              {
                classes: {
                  is: { organization_id: { in: ['school-a'] } },
                },
              },
            ],
          },
        ],
      });
    });
  });

  // ============ workflowList ============

  describe('workflowList', () => {
    it('maps rows to the workflow shape with relation names', async () => {
      prisma.assessments.findMany.mockResolvedValue([
        {
          id: 'a1',
          name: 'Quiz',
          type: 'quiz',
          status: 'verified',
          workflow_status: 'verified',
          is_published: true,
          max_marks: 20,
          due_date: null,
          created_at: new Date('2026-01-01'),
          subjects: { name: 'Math' },
          classes: { name: 'JSS1' },
          terms: { name: 'Term 1' },
        },
      ]);
      const result = await service.workflowList('t1');
      expect(result.data).toEqual([
        expect.objectContaining({
          id: 'a1',
          status: 'verified',
          workflow_status: 'verified',
          subject_name: 'Math',
          class_name: 'JSS1',
          term_name: 'Term 1',
        }),
      ]);
    });

    it('falls back to draft and null names when fields are missing', async () => {
      prisma.assessments.findMany.mockResolvedValue([
        {
          id: 'a2',
          name: 'Untitled',
          type: 'exam',
          status: null,
          workflow_status: null,
          is_published: false,
          max_marks: 100,
          due_date: null,
          created_at: new Date('2026-01-02'),
          subjects: null,
          classes: null,
          terms: null,
        },
      ]);
      const result = await service.workflowList('t1');
      expect(result.data[0]).toEqual(
        expect.objectContaining({
          status: 'draft',
          workflow_status: 'draft',
          subject_name: null,
          class_name: null,
          term_name: null,
        }),
      );
    });

    it('uses status as workflow_status fallback when workflow_status is null', async () => {
      prisma.assessments.findMany.mockResolvedValue([
        {
          id: 'a3',
          name: 'Mid',
          type: 'exam',
          status: 'submitted',
          workflow_status: null,
          is_published: false,
          max_marks: 100,
          due_date: null,
          created_at: new Date('2026-01-03'),
          subjects: undefined,
          classes: undefined,
          terms: undefined,
        },
      ]);
      const result = await service.workflowList('t1');
      expect(result.data[0].workflow_status).toBe('submitted');
    });
  });

  // ============ workflowStats ============

  describe('workflowStats', () => {
    it('buckets statuses into completed / inReview / pending', async () => {
      prisma.assessments.groupBy.mockResolvedValue([
        { workflow_status: 'released', _count: { _all: 2 } },
        { workflow_status: 'verified', _count: { _all: 1 } },
        { workflow_status: 'draft', _count: { _all: 3 } },
        { workflow_status: null, _count: { _all: 1 } },
      ]);
      const result = await service.workflowStats('t1');
      expect(result).toEqual({
        total: 7,
        completed: 2,
        inReview: 1,
        pending: 4,
      });
    });

    it('treats published/completed as completed and in_review as inReview', async () => {
      prisma.assessments.groupBy.mockResolvedValue([
        { workflow_status: 'published', _count: { _all: 1 } },
        { workflow_status: 'completed', _count: { _all: 1 } },
        { workflow_status: 'in_review', _count: { _all: 1 } },
        { workflow_status: 'pending_review', _count: { _all: 1 } },
        { workflow_status: 'submitted', _count: { _all: 1 } },
      ]);
      const result = await service.workflowStats('t1');
      expect(result).toEqual({
        total: 5,
        completed: 2,
        inReview: 3,
        pending: 0,
      });
    });

    it('returns all-zero when there are no assessments', async () => {
      prisma.assessments.groupBy.mockResolvedValue([]);
      const result = await service.workflowStats('t1');
      expect(result).toEqual({
        total: 0,
        completed: 0,
        inReview: 0,
        pending: 0,
      });
    });
  });

  // ============ gradeStatsByTerm ============

  describe('gradeStatsByTerm', () => {
    it('returns empty array when the term has no assessments', async () => {
      prisma.assessments.findMany.mockResolvedValue([]);
      const result = await service.gradeStatsByTerm('t1', 'term1');
      expect(result).toEqual([]);
      expect(prisma.grades.groupBy).not.toHaveBeenCalled();
    });

    it('returns per-assessment entered counts, zero-filling missing ones', async () => {
      prisma.assessments.findMany.mockResolvedValue([
        { id: 'a1' },
        { id: 'a2' },
        { id: 'a3' },
      ]);
      prisma.grades.groupBy.mockResolvedValue([
        { assessment_id: 'a1', _count: { _all: 5 } },
        { assessment_id: 'a3', _count: { _all: 2 } },
      ]);
      const result = await service.gradeStatsByTerm('t1', 'term1');
      expect(result).toEqual([
        { assessment_id: 'a1', entered_count: 5 },
        { assessment_id: 'a2', entered_count: 0 },
        { assessment_id: 'a3', entered_count: 2 },
      ]);
      expect(prisma.grades.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          by: ['assessment_id'],
          where: {
            tenant_id: 't1',
            deleted_at: null,
            assessment_id: { in: ['a1', 'a2', 'a3'] },
            students: { deleted_at: null },
          },
        }),
      );
    });

    it('exhausts assessment pages before the second grade query', async () => {
      const assessments = Array.from({ length: 501 }, (_, index) => ({
        id: `assessment-${String(index).padStart(4, '0')}`,
      }));
      prisma.assessments.findMany.mockImplementation(
        (args: { cursor?: { id: string }; skip?: number; take: number }) => {
          const start = args.cursor
            ? assessments.findIndex((row) => row.id === args.cursor?.id) +
              (args.skip ?? 0)
            : 0;
          return Promise.resolve(assessments.slice(start, start + args.take));
        },
      );
      prisma.grades.groupBy.mockResolvedValue([
        {
          assessment_id: 'assessment-0500',
          _count: { _all: 7 },
        },
      ]);

      const result = await service.gradeStatsByTerm('t1', 'term1');

      expect(result).toHaveLength(501);
      expect(result.at(-1)).toEqual({
        assessment_id: 'assessment-0500',
        entered_count: 7,
      });
      expect(prisma.assessments.findMany).toHaveBeenCalledTimes(2);
      expect(prisma.grades.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            assessment_id: { in: assessments.map((row) => row.id) },
          }),
        }),
      );
    });
  });
});
