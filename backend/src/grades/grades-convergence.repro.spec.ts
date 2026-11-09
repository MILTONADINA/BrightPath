/**
 * Convergence adjudication repros for module grades (cycles 1-2).
 *
 * Each describe block names the candidate it reproduces (path:line). The
 * findings that are now fixed moved to module specs (see the grades-*.spec.ts
 * files that cite them); the remaining blocks belong to other batches and stay
 * here. Shared predicate-faithful fixture: grades-convergence-fixture.spec-helper.ts.
 */
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGradeDto } from './dto/create-grade.dto';
import { GradesAssessmentsListService } from './grades-assessments-list.service';
import { GradesAssessmentsService } from './grades-assessments.service';
import { GradesCrudService } from './grades-crud.service';
import { GradesEnrollmentsService } from './grades-enrollments.service';
import { GradesGradingService } from './grades-grading.service';
import { GradesUpsertService } from './grades-upsert.service';
import { publishGradesBulkCas } from './grades-publish.helper';
import { upsertOneGrade } from './grade-upsert-one.helper';
import { updateGradeWithAssessmentLock } from './grade-update-locked.helper';
import { getReadableAssessmentGrades } from './grades-assessment-result-read.helper';
import {
  grade,
  makeDb,
  Row,
  settle,
  T1,
  T2,
} from './grades-convergence-fixture.spec-helper';

// Lock and authz helpers are not under test; the candidates' own predicates are.
jest.mock('./grades-assessment-write-lock.helper', () => ({
  assertAssessmentsAcceptGradeWrites: jest.fn(
    async () => new Map<string, number>(),
  ),
}));
jest.mock('./grades-marks-guard.helper', () => ({
  assertGradeMarksWithinAssessmentMax: jest.fn(async () => null),
  resolveAssessmentMaxByAssessment: jest.fn(
    async () => new Map<string, number | null>(),
  ),
}));
jest.mock('./grades-assessment-publish-authz.helper', () => ({
  assertAssessmentPublishBatch: jest.fn(async () => ['a1']),
}));

const auditSpy = () => {
  const log = jest.fn();
  return { log, audit: { log } as unknown as AuditService };
};

const dto = (over: Row = {}): CreateGradeDto =>
  ({
    tenant_id: T1,
    student_id: 's1',
    subject_id: 'subj-a',
    assessment_id: 'as1',
    class_id: 'c1',
    term_id: 'term1',
    marks_obtained: 95,
    max_marks: 100,
    ...over,
  }) as CreateGradeDto;

// ─── publish audit ordering ────────────────────────────────────────────────

describe('grades-publish.helper.ts:48 publish-bulk audits before the CAS', () => {
  it('writes no publish audit when the compare-and-set throws', async () => {
    const { log, audit } = auditSpy();
    const prisma = {
      grades: { updateMany: jest.fn().mockRejectedValue(new Error('db down')) },
    } as unknown as PrismaService;
    await expect(
      publishGradesBulkCas(prisma, audit, ['g1'], T1, 'u1'),
    ).rejects.toThrow('db down');
    expect(log).not.toHaveBeenCalled();
  });

  it('writes no publish audit when the compare-and-set changes zero rows', async () => {
    const { log, audit } = auditSpy();
    const prisma = {
      grades: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    } as unknown as PrismaService;
    await publishGradesBulkCas(prisma, audit, ['g1'], T1, 'u1');
    expect(log).not.toHaveBeenCalled();
  });
});

describe('grades-grading.service.ts:134 publishByAssessments audits inside a transaction', () => {
  it('writes no publish audit when the assessment update in the same transaction fails', async () => {
    const { log, audit } = auditSpy();
    const tx = {
      grades: { updateMany: jest.fn(async () => ({ count: 1 })) },
      assessments: {
        updateMany: jest.fn(async () => {
          throw new Error('db down');
        }),
      },
    };
    const prisma = {
      $transaction: jest.fn(async (fn: (c: unknown) => Promise<unknown>) =>
        fn(tx),
      ),
    } as unknown as PrismaService;
    const svc = new GradesGradingService(
      prisma,
      null as unknown as GradesCrudService,
      audit,
    );
    await expect(svc.publishByAssessments(['a1'], T1, 'u1')).rejects.toThrow(
      'db down',
    );
    expect(log).not.toHaveBeenCalled();
  });
});

// ─── single upsert: subject-blind existing lookup, stale derived fields, tombstones ───

describe('grade-upsert-one.helper.ts:26 existing lookup ignores subject and term', () => {
  it('does not change a subject-A grade when a subject-B write arrives for the same assessment', async () => {
    const row = grade({ id: 'g-a', subject_id: 'subj-a', marks_obtained: 40 });
    const db = makeDb({ grades: [row] });
    await settle(
      upsertOneGrade(
        db.tx,
        dto({ subject_id: 'subj-b', marks_obtained: 80 }),
        'u1',
        100,
      ),
    );
    expect(row.marks_obtained).toBe(40);
  });
});

describe('grade-upsert-one.helper.ts:50 update branch keeps derived letter and points stale', () => {
  it('does not keep the previous letter or points after a re-save changes the marks', async () => {
    const row = grade({
      id: 'g-l',
      marks_obtained: 40,
      letter_grade: 'D',
      points: 1,
    });
    const db = makeDb({ grades: [row] });
    await upsertOneGrade(db.tx, dto({ marks_obtained: 95 }), 'u1', 100);
    expect(row.marks_obtained).toBe(95);
    expect(row.letter_grade).not.toBe('D');
    expect(row.points).not.toBe(1);
  });
});

describe('grade-upsert-one.helper.ts:43 restores a soft-deleted verified grade and keeps its stamp', () => {
  it('does not keep the verifier stamp on a restored row whose marks changed', async () => {
    const row = grade({
      id: 'g-v',
      marks_obtained: 60,
      letter_grade: 'C',
      points: 2,
      verified_by: 'verifier-1',
      verified_at: new Date('2026-10-01'),
      deleted_at: new Date('2026-10-02'),
    });
    const db = makeDb({ grades: [row] });
    const outcome = await settle(
      upsertOneGrade(db.tx, dto({ marks_obtained: 90 }), 'u1', 100),
    );
    if ('ok' in outcome) {
      expect(row.marks_obtained).toBe(90);
      expect(row.verified_at).toBeNull();
      expect(row.verified_by).toBeNull();
    }
  });
});

describe('grades-upsert.service.ts:137 bulk upsert matches on the composite key with no tenant_id', () => {
  it('does not write a row that belongs to another tenant', async () => {
    const foreign = grade({ id: 'g-t2', tenant_id: T2, marks_obtained: 40 });
    const { prisma } = makeDb({ grades: [foreign] });
    const { audit } = auditSpy();
    await settle(
      new GradesUpsertService(prisma, audit).bulkUpsert(
        [dto({ marks_obtained: 95 })],
        'u1',
      ),
    );
    expect(foreign.marks_obtained).toBe(40);
  });
});

describe('grades-upsert.service.ts:169 bulk resurrects a verified tombstone without a stamp reset', () => {
  it('does not keep the verifier stamp on a restored bulk row whose marks changed', async () => {
    const row = grade({
      id: 'g-bv',
      marks_obtained: 60,
      letter_grade: 'C',
      points: 2,
      verified_by: 'verifier-1',
      verified_at: new Date('2026-10-01'),
      deleted_at: new Date('2026-10-02'),
    });
    const { prisma } = makeDb({ grades: [row] });
    const { audit } = auditSpy();
    const outcome = await settle(
      new GradesUpsertService(prisma, audit).bulkUpsert(
        [dto({ marks_obtained: 90 })],
        'u1',
      ),
    );
    if ('ok' in outcome) {
      expect(row.marks_obtained).toBe(90);
      expect(row.verified_at).toBeNull();
      expect(row.verified_by).toBeNull();
    }
  });
});

describe('grades-upsert.service.ts:164 bulk update keeps derived letter and points stale', () => {
  it('does not keep the previous letter or points after a bulk re-save changes the marks', async () => {
    const row = grade({
      id: 'g-bl',
      marks_obtained: 40,
      letter_grade: 'D',
      points: 1,
    });
    const { prisma } = makeDb({ grades: [row] });
    const { audit } = auditSpy();
    await new GradesUpsertService(prisma, audit).bulkUpsert(
      [dto({ marks_obtained: 95 })],
      'u1',
    );
    expect(row.marks_obtained).toBe(95);
    expect(row.letter_grade).not.toBe('D');
    expect(row.points).not.toBe(1);
  });
});

describe('grade-audit.helper.ts:66 upsert of an existing grade is audited as CREATE', () => {
  it('audits a correction of an existing grade as UPDATE', async () => {
    const row = grade({ id: 'g-p', marks_obtained: 40 });
    const { prisma } = makeDb({ grades: [row] });
    const { log, audit } = auditSpy();
    await new GradesUpsertService(prisma, audit).upsert(
      dto({ marks_obtained: 95 }),
      'u1',
    );
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'UPDATE' }),
    );
  });
});

// ─── enrollments ───────────────────────────────────────────────────────────

describe('grades-enrollments.service.ts:67 enrollment list silently capped at 1000', () => {
  it('returns every enrollment for a student with 1001 rows', async () => {
    const rows = Array.from({ length: 1001 }, (_, i) => ({
      id: `e${i}`,
      tenant_id: T1,
      student_id: 's1',
      course_id: 'c1',
      status: 'enrolled',
      grade: 'B',
      enrollment_date: new Date(i),
      courses: null,
    }));
    const { prisma } = makeDb({
      profiles: [{ id: 'u1', tenant_id: T1 }],
      student_course_enrollments: rows,
    });
    const out = await new GradesEnrollmentsService(prisma).listEnrollments(
      'u1',
      's1',
    );
    expect(out).toHaveLength(1001);
  });
});

// ─── capped lists ──────────────────────────────────────────────────────────

describe('grades-assessments.service.ts:72 assessment list silently capped at 100', () => {
  it('returns every assessment in the tenant when there are 101', async () => {
    const rows = Array.from({ length: 101 }, (_, i) => ({
      id: `as${i}`,
      tenant_id: T1,
      term_id: 'term1',
      created_at: new Date(i),
    }));
    const { prisma } = makeDb({ assessments: rows });
    const out = await new GradesAssessmentsService(
      prisma,
      null as unknown as GradesCrudService,
    ).findAllAssessments(T1);
    expect(out).toHaveLength(101);
  });
});

describe('grades-assessment-result-read.helper.ts:38 assessment grades silently capped at 100', () => {
  it('returns every grade row of an assessment with 101 rows', async () => {
    const rows = Array.from({ length: 101 }, (_, i) =>
      grade({
        id: `g${i}`,
        student_id: `s${i}`,
        marks_obtained: 50,
        percentage: 50,
      }),
    );
    const { prisma } = makeDb({ grades: rows });
    const out = await getReadableAssessmentGrades(prisma, 'as1', T1);
    expect(out).toHaveLength(101);
  });
});

describe('grades-assessments-list.service.ts:85 workflow list capped while stats count all', () => {
  it('lists every assessment that the workflow stats count', async () => {
    const rows = Array.from({ length: 101 }, (_, i) => ({
      id: `as${i}`,
      tenant_id: T1,
      name: `A${i}`,
      type: 'test',
      status: 'draft',
      workflow_status: 'draft',
      is_published: false,
      max_marks: 100,
      created_at: new Date(i),
    }));
    const { prisma } = makeDb({ assessments: rows });
    const svc = new GradesAssessmentsListService(prisma);
    const list = await svc.workflowList(T1);
    const stats = await svc.workflowStats(T1);
    expect(list).toHaveLength(stats.total);
  });
});

// ─── lock-window update ────────────────────────────────────────────────────

describe('grade-update-locked.helper.ts:37 compare-and-set omits deleted_at', () => {
  it('does not modify a grade soft-deleted after the caller read it', async () => {
    const row = grade({
      id: 'g1',
      marks_obtained: 40,
      deleted_at: new Date('2026-10-02'),
    });
    const { prisma } = makeDb({ grades: [row] });
    await settle(
      updateGradeWithAssessmentLock(prisma, {
        id: 'g1',
        tenantId: T1,
        assessmentId: 'as1',
        data: { marks_obtained: 70 },
      }),
    );
    expect(row.marks_obtained).toBe(40);
  });
});
