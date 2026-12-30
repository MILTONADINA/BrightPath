import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AdvancedClassComparisonService } from '../analytics/advanced-class-comparison.service';
import { AdvancedPerformanceService } from '../analytics/advanced-performance.service';
import { ExamsCompletenessService } from '../exams/exams-completeness.service';
import { aggregateExamStats } from '../exams/exams-report-stats.util';
import { GradesCrudService } from '../grades/grades-crud.service';
import { GradesTranscriptService } from '../grades/grades-transcript.service';
import { assertAssessmentPublishBatch } from '../grades/grades-assessment-publish-authz.helper';
import { assertAssessmentsAcceptGradeWrites } from '../grades/grades-assessment-write-lock.helper';
import { deleteAssessmentWithoutGrades } from './assessment-delete-guard';
import { updateAssessmentWithGradeFloor } from './assessment-grade-floor-update.helper';

const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

// These raw reads bypass the assessments delegate proxy. Each must carry its
// own live-assessment predicate, including the parent locks used before writes.
describe('raw reads exclude soft-deleted assessments', () => {
  function expectLiveAssessment(queryRaw: jest.Mock, alias = 'a.') {
    expect(queryRaw).toHaveBeenCalledTimes(1);
    const call = queryRaw.mock.calls[0];
    const query: Prisma.Sql | TemplateStringsArray = call[0];
    const sql =
      'strings' in query
        ? query.text
        : Prisma.sql(query, ...call.slice(1)).text;
    expect(sql).toContain(`${alias}deleted_at IS NULL`);
    expect(sql).toContain('tenant_id');
  }

  it('filters class performance comparison', async () => {
    const queryRaw = jest.fn().mockResolvedValue([]);
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
      },
      class_sections: {
        findMany: jest.fn().mockResolvedValue([{ id: 'cs1', name: 'Class 1' }]),
      },
      $queryRaw: queryRaw,
    };
    await new AdvancedClassComparisonService(
      prisma as PrismaService,
    ).getClassPerformanceComparison('u1');
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expectLiveAssessment(queryRaw);
  });

  it('filters performance trends', async () => {
    const queryRaw = jest.fn().mockResolvedValue([]);
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
      },
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      $queryRaw: queryRaw,
    };
    await new AdvancedPerformanceService(
      prisma as PrismaService,
    ).getPerformanceTrends('u1');
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expectLiveAssessment(queryRaw);
  });

  it('filters grade completeness', async () => {
    const queryRaw = jest.fn().mockResolvedValue([]);
    const prisma = {
      $queryRaw: queryRaw,
      terms: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'term1', tenant_id: 't1' }),
      },
    };
    await new ExamsCompletenessService(
      prisma as PrismaService,
    ).getGradeCompleteness('t1', TENANT_WIDE, 'term1');
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expectLiveAssessment(queryRaw);
  });

  it('filters exam statistics', async () => {
    const queryRaw = jest.fn().mockResolvedValue([]);
    await aggregateExamStats(
      { $queryRaw: queryRaw } as PrismaService,
      't1',
      TENANT_WIDE,
      'term1',
    );
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expectLiveAssessment(queryRaw);
  });

  it('filters transcript aggregates', async () => {
    const queryRaw = jest.fn().mockResolvedValue([]);
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue({ id: 's1' }) },
      $queryRaw: queryRaw,
    };
    const gradesCrud = {
      loadGradeRanges: jest.fn().mockResolvedValue([]),
      calculateLetterGrade: jest.fn().mockReturnValue('A'),
    };
    await new GradesTranscriptService(
      prisma as PrismaService,
      gradesCrud as GradesCrudService,
    ).generateTranscript('s1', 't1');
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expectLiveAssessment(queryRaw);
  });

  it('filters the delete parent lock', async () => {
    const queryRaw = jest.fn().mockResolvedValue([{ id: 'a1' }]);
    const tx = {
      $queryRaw: queryRaw,
      grades: { count: jest.fn().mockResolvedValue(0) },
      assessments: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    };
    const prisma = {
      $transaction: (
        run: (client: Prisma.TransactionClient) => Promise<unknown>,
      ) => run(tx as Prisma.TransactionClient),
    };
    await deleteAssessmentWithoutGrades(
      prisma as PrismaService,
      'a1',
      't1',
      () => new Error('not found'),
    );
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expectLiveAssessment(queryRaw, '');
  });

  it('filters the grade-floor edit parent lock', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValue([{ id: 'a1', max_marks: 100 }]);
    const tx = {
      $queryRaw: queryRaw,
      assessments: {
        updateManyAndReturn: jest.fn().mockResolvedValue([{ id: 'a1' }]),
      },
    };
    const prisma = {
      $transaction: (
        run: (client: Prisma.TransactionClient) => Promise<unknown>,
      ) => run(tx as Prisma.TransactionClient),
    };
    await updateAssessmentWithGradeFloor(
      prisma as PrismaService,
      'a1',
      't1',
      100,
      100,
      { name: 'Exam' },
    );
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expectLiveAssessment(queryRaw, '');
  });

  it('filters the publish batch parent lock', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValue([{ id: 'a1', status: 'verified' }]);
    await assertAssessmentPublishBatch(
      { $queryRaw: queryRaw } as Prisma.TransactionClient,
      { record: jest.fn() },
      { assessmentIds: ['a1'], tenantId: 't1', userId: 'u1' },
    );
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expectLiveAssessment(queryRaw, '');
  });

  it('filters the grade-write parent lock', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValue([
        { id: 'a1', status: 'draft', max_marks: 100, max_marks_exact: '100' },
      ]);
    await assertAssessmentsAcceptGradeWrites(
      { $queryRaw: queryRaw } as Prisma.TransactionClient,
      't1',
      ['a1'],
    );
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expectLiveAssessment(queryRaw, '');
  });
});
