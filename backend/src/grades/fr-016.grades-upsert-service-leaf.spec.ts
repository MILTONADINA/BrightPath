/**
 * INV-TENANCY-001 FR-016 (ADR-006): the grade write SERVICES record the school
 * leaf resolved from the class section the write targets, scoped to the
 * caller's tenant. The row helpers are captured so the assertion is on what the
 * service hands them, not on a value the test supplies.
 */
import { CreateGradeDto } from './dto/create-grade.dto';
import { GradesUpsertService } from './grades-upsert.service';
import { upsertOneGrade } from './grade-upsert-one.helper';
import { upsertBulkGradeRow } from './grades-bulk-upsert-row.helper';

jest.mock('./grades-assessment-write-lock.helper', () => ({
  assertAssessmentsAcceptGradeWrites: jest.fn(async () => new Map()),
  lockAssessmentsForGradeWrites: jest.fn(async () => new Map()),
}));
jest.mock('./grades-marks-guard.helper', () => ({
  assertGradeMarksWithinAssessmentMax: jest.fn(async () => null),
  resolveAssessmentMaxByAssessment: jest.fn(async () => new Map()),
}));
jest.mock('./grades-verified-lock.helper', () => ({
  assertNoVerifiedGradeInBatch: jest.fn(async () => undefined),
}));
jest.mock('./grade-upsert-action.helper', () => ({
  bulkWriteActions: jest.fn(async (_tx: unknown, dtos: unknown[]) =>
    dtos.map(() => 'created'),
  ),
}));
jest.mock('./grade-audit.helper', () => ({
  logGradeWrite: jest.fn(
    async (_a: unknown, _u: unknown, grade: unknown) => grade,
  ),
  logGradeWrites: jest.fn(async () => []),
}));
jest.mock('./grade-upsert-one.helper', () => ({
  upsertOneGrade: jest.fn(async () => ({
    grade: { id: 'g' },
    action: 'created',
  })),
}));
jest.mock('./grades-bulk-upsert-row.helper', () => ({
  loadBatchGradeRanges: jest.fn(async () => new Map()),
  upsertBulkGradeRow: jest.fn(async () => ({ id: 'g' })),
}));

const TENANT = 'tenant-1';
const OTHER_TENANT = 'tenant-2';
const SCHOOL_A = '00000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '00000000-0000-4000-8000-00000000000b';

type SectionRow = {
  id: string;
  tenant_id: string;
  classes: { organization_id: string } | null;
  programs: { organization_id: string | null } | null;
};

const SECTIONS: SectionRow[] = [
  {
    id: 'sec-a',
    tenant_id: TENANT,
    classes: { organization_id: SCHOOL_A },
    programs: null,
  },
  {
    id: 'sec-b',
    tenant_id: TENANT,
    classes: null,
    programs: { organization_id: SCHOOL_B },
  },
  // Same id space, foreign tenant: must never lend its school to tenant-1.
  {
    id: 'sec-x',
    tenant_id: OTHER_TENANT,
    classes: { organization_id: SCHOOL_B },
    programs: null,
  },
];

function build() {
  const findFirst = jest.fn(
    async ({ where }: { where: { id: string; tenant_id: string } }) =>
      SECTIONS.find(
        (s) => s.id === where.id && s.tenant_id === where.tenant_id,
      ) ?? null,
  );
  const prisma = {
    class_sections: { findFirst },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn({})),
  };
  const service = new GradesUpsertService(prisma as never, {} as never);
  return { service, findFirst };
}

const dto = (classId: string): CreateGradeDto =>
  Object.assign(new CreateGradeDto(), {
    tenant_id: TENANT,
    class_id: classId,
    assessment_id: 'asm-1',
    student_id: 'stu-1',
    marks_obtained: 5,
    max_marks: 10,
  });

const upsertOne = jest.mocked(upsertOneGrade);
const upsertRow = jest.mocked(upsertBulkGradeRow);

describe('INV-TENANCY-001 FR-016 NOT_PROVEN (grades now carry and enforce the school leaf; the attendance half of the row is not yet school-scoped) grade write services record the school leaf', () => {
  beforeEach(() => jest.clearAllMocks());

  it('INV-TENANCY-001 FR-016 NOT_PROVEN (grades now carry and enforce the school leaf; the attendance half of the row is not yet school-scoped): a single upsert records the class school, and the program school when the section has no class', async () => {
    const { service, findFirst } = build();
    await service.upsert(dto('sec-a'), 'user-1');
    await service.upsert(dto('sec-b'), 'user-1');
    expect(upsertOne.mock.calls.map((c) => c[4])).toEqual([SCHOOL_A, SCHOOL_B]);
    for (const call of findFirst.mock.calls) {
      expect(call[0].where.tenant_id).toBe(TENANT);
    }
  });

  it('INV-TENANCY-001 FR-016 NOT_PROVEN (grades now carry and enforce the school leaf; the attendance half of the row is not yet school-scoped): a section from another tenant never lends its school (the row is written with no leaf)', async () => {
    const { service } = build();
    await service.upsert(dto('sec-x'), 'user-1');
    expect(upsertOne.mock.calls[0][4]).toBeNull();
  });

  it('INV-TENANCY-001 FR-016 NOT_PROVEN (grades now carry and enforce the school leaf; the attendance half of the row is not yet school-scoped): a bulk upsert records each row under its own section school', async () => {
    const { service, findFirst } = build();
    await service.bulkUpsert(
      [dto('sec-a'), dto('sec-b'), dto('sec-a'), dto('sec-x')],
      'user-1',
    );
    expect(upsertRow.mock.calls.map((c) => c[2].organizationId)).toEqual([
      SCHOOL_A,
      SCHOOL_B,
      SCHOOL_A,
      null,
    ]);
    // One lookup per distinct section.
    expect(findFirst).toHaveBeenCalledTimes(3);
  });
});
