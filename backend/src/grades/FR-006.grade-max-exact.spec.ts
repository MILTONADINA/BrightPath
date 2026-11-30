// FR-006 (INV-TRUTH-026): maxima are exact decimals with a named rounding boundary; the integer
// max_marks is no longer authoritative. Expand only: grades.max_marks_exact numeric(12,4) is added
// and dual-written; the grade write lock, the bulk and single upsert paths, the principal reads and
// the assessment pass-rate SQL read the exact decimal; existing fields are kept (additive).
import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertAssessmentsAcceptGradeWrites,
  lockAssessmentsForGradeWrites,
} from './grades-assessment-write-lock.helper';
import { upsertBulkGradeRow } from './grades-bulk-upsert-row.helper';
import {
  exactPercentage,
  MAX_MARKS_EXACT_RESPONSE_SCALE,
  maxMarksExactAtResponseEdge,
} from './grades-max-exact.helper';
import { PrincipalApprovalsListService } from '../principal/principal-approvals-list.service';
import { getReadableStatistics } from '../assessments/assessment-read.helper';

jest.mock('../assessments/assessment-soft-delete.proxy', () => ({
  requireAssessmentSoftDeleteSchema: (fn: () => unknown) => fn(),
}));
jest.mock('../principal/principal-approval-scope.helper', () => ({
  requirePrincipalApprovalScope: jest.fn().mockResolvedValue({
    tenantId: '11111111-1111-4111-8111-111111111111',
    tenantWide: true,
    organizationIds: [],
  }),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const A = '22222222-2222-4222-8222-222222222222';

function lockTx(exact: string, legacy: number) {
  return {
    $queryRaw: jest
      .fn()
      .mockResolvedValue([
        { id: A, status: 'draft', max_marks: legacy, max_marks_exact: exact },
      ]),
  } as unknown as Prisma.TransactionClient;
}

describe('FR-006: exact grade maxima', () => {
  it('FR-006: the Prisma grades model carries a nullable numeric(12,4) max_marks_exact', () => {
    const grades = Prisma.dmmf.datamodel.models.find(
      (m) => m.name === 'grades',
    );
    const field = grades?.fields.find((f) => f.name === 'max_marks_exact');
    expect(field?.type).toBe('Decimal');
    // Prisma 7's runtime DMMF no longer carries isRequired/nativeType, so the
    // nullability and numeric(12,4) precision are read from the schema source.
    const schema = readFileSync(
      resolve(__dirname, '..', '..', 'prisma', 'schema.prisma'),
      'utf8',
    );
    const block = /\nmodel grades \{([\s\S]*?)\n\}/.exec(schema)?.[1] ?? '';
    expect(block).toMatch(
      /\n\s*max_marks_exact\s+Decimal\?\s+@db\.Decimal\(12, 4\)/,
    );
  });

  it('FR-006: the write lock reads max_marks_exact and decides in Decimal', async () => {
    const tx = lockTx('20.5000', 20);
    const locked = await lockAssessmentsForGradeWrites(tx, TENANT, [
      { assessmentId: A, marksObtained: 20.5 },
    ]);
    expect(locked.get(A)?.exact.toFixed(4)).toBe('20.5000');
    expect(locked.get(A)?.legacy).toBe(20);
    const sql = (tx.$queryRaw as jest.Mock).mock.calls[0][0] as Prisma.Sql;
    expect(sql.sql).toContain('max_marks_exact');
  });

  it('FR-006: marks above the exact maximum are refused even when the integer would allow them', async () => {
    await expect(
      lockAssessmentsForGradeWrites(lockTx('20.5000', 21), TENANT, [
        { assessmentId: A, marksObtained: 20.75 },
      ]),
    ).rejects.toMatchObject({
      details: expect.objectContaining({ maxMarksExact: '20.5000' }),
    });
  });

  it('FR-006: a concurrent maximum change is detected against the exact value', async () => {
    await expect(
      lockAssessmentsForGradeWrites(lockTx('20.5000', 20), TENANT, [
        { assessmentId: A, expectedMaxMarks: 20 },
      ]),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-006: the legacy wrapper still returns the integer mirror for legacy column writes', async () => {
    const map = await assertAssessmentsAcceptGradeWrites(
      lockTx('50.0000', 50),
      TENANT,
      [A],
    );
    expect(map.get(A)).toBe(50);
  });

  it('FR-006: the bulk row dual-writes the exact maximum on create and update', async () => {
    const upsert = jest.fn().mockResolvedValue({});
    const exact = new Prisma.Decimal('40');
    await upsertBulkGradeRow(
      { grades: { upsert } } as unknown as Prisma.TransactionClient,
      {
        tenant_id: TENANT,
        student_id: 's',
        subject_id: 'sub',
        assessment_id: A,
        class_id: 'c',
        term_id: 't',
        marks_obtained: 30,
        letter_grade: 'B',
      } as never,
      {
        userId: 'u',
        now: new Date(),
        maxMarks: 40,
        maxMarksExact: exact,
        ranges: null,
      },
    );
    const args = upsert.mock.calls[0][0];
    expect(args.create.max_marks_exact).toBe(exact);
    expect(args.update.max_marks_exact).toBe(exact);
    expect(args.create.max_marks).toBe(40);
  });

  it('FR-006: percentages and the response edge use Decimal with a named boundary', () => {
    expect(exactPercentage('17', new Prisma.Decimal('20')).toString()).toBe(
      '85',
    );
    expect(exactPercentage('1', null).toString()).toBe('0');
    expect(MAX_MARKS_EXACT_RESPONSE_SCALE).toBe(4);
    expect(maxMarksExactAtResponseEdge(new Prisma.Decimal('12.5'))).toBe(
      '12.5000',
    );
    expect(maxMarksExactAtResponseEdge(null)).toBeNull();
  });

  it('FR-006: the principal pending-assessments read adds max_marks_exact as a decimal string', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        id: A,
        name: 'Test',
        type: 'test',
        max_marks: 20,
        max_marks_exact: new Prisma.Decimal('20'),
        due_date: null,
        is_published: false,
        created_at: new Date(),
        terms: null,
      },
    ]);
    const service = new PrincipalApprovalsListService({
      assessments: { findMany },
    } as never);
    const [row] = await service.pendingAssessments('user');
    expect(row.max_marks).toBe(20);
    expect(row.max_marks_exact).toBe('20.0000');
    expect(findMany.mock.calls[0][0].select.max_marks_exact).toBe(true);
  });

  it('FR-006 behaviour: the statistics read sends the exact-maximum pass filter and maps its counts', async () => {
    const $queryRaw = jest
      .fn()
      .mockResolvedValueOnce([
        {
          count: BigInt(4),
          average: 11.5,
          highest: 18,
          lowest: 4,
          passed: BigInt(1),
          passing_marks: 50,
        },
      ])
      .mockResolvedValueOnce([
        {
          count: BigInt(0),
          average: null,
          highest: null,
          lowest: null,
          passed: BigInt(0),
          passing_marks: 50,
        },
      ]);
    const prisma = { $queryRaw };
    await expect(
      getReadableStatistics(
        prisma as never,
        '11111111-1111-4111-8111-111111111111',
        '22222222-2222-4222-8222-222222222222',
      ),
    ).resolves.toEqual({
      count: 4,
      passed: 1,
      failed: 3,
      average: 11.5,
      passRate: 25,
      failRate: 75,
      highest: 18,
      lowest: 4,
      passThreshold: 50,
      passThresholdConfigured: true,
    });
    const sent = ($queryRaw.mock.calls[0][0] as Prisma.Sql).sql;
    const passedClause = sent
      .split('\n')
      .find((line) => line.includes('AS passed'));
    expect(passedClause).toContain('max_marks_exact IS NOT NULL');
    expect(passedClause).not.toMatch(/\bmax_marks\b(?!_exact)/);
    await expect(
      getReadableStatistics(
        prisma as never,
        '11111111-1111-4111-8111-111111111111',
        '22222222-2222-4222-8222-222222222222',
      ),
    ).resolves.toMatchObject({ count: 0, passed: 0, passRate: 0 });
  });

  it('FR-006: the pass-rate SQL reads max_marks_exact, never the integer', () => {
    const source = readFileSync(
      resolve(__dirname, '..', 'assessments', 'assessment-read.helper.ts'),
      'utf8',
    );
    const passed = source
      .split('\n')
      .find((line) => line.includes('AS passed'));
    expect(passed).toContain('max_marks_exact');
    expect(passed).not.toMatch(/\bmax_marks\b(?!_exact)/);
  });
});
