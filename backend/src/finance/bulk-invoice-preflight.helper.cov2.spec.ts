import { BadRequestException, NotFoundException } from '@nestjs/common';
import { assertBulkInvoiceApplicability } from './bulk-invoice-applicability.helper';
import { resolveBulkInvoicePreflight } from './bulk-invoice-preflight.helper';
import { readCompleteSet } from '../common/complete-read.helper';

jest.mock('../common/organization-scope.helper', () => ({
  scopeFromRoleRows: jest.fn(() => ({
    tenantWide: false,
    organizationIds: ['sch'],
  })),
  resolveActorCapabilityOrganizationScope: jest.fn(async () => ({
    tenantWide: false,
    organizationIds: ['sch'],
  })),
}));
jest.mock('./bulk-invoice-applicability.helper', () => ({
  assertBulkInvoiceApplicability: jest.fn(),
}));
jest.mock('../common/complete-read.helper', () => ({
  readCompleteSet: jest.fn(),
}));

const versionRow = (over: Record<string, unknown> = {}) => ({
  id: 'ver-1',
  policy_id: 'pol-1',
  organization_id: 'sch',
  currency: 'KES',
  version_no: 1,
  fee_structure_ids: ['fee-1'],
  fee_item_ids: [],
  cohort_all_grades: true,
  cohort_grade_level_id: null,
  lines: [
    {
      fee_structure_id: 'fee-1',
      name: 'Tuition',
      amount: '10.00',
      billing_frequency: 'per_term',
    },
  ],
  ...over,
});
const dto = {
  academicYearId: 'ay-1',
  studentIds: ['s-1'],
  feeStructureIds: ['fee-1'],
  termId: 'term-1',
} as never;

function mk(over: Record<string, unknown> = {}) {
  return {
    academic_years: { findFirst: jest.fn().mockResolvedValue({ id: 'ay-1' }) },
    terms: { findFirst: jest.fn().mockResolvedValue({ id: 'term-1' }) },
    fee_structures: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'fee-1',
          name: 'Tuition',
          amount: '10',
          academic_year_id: 'ay-1',
          organization_id: 'sch',
          grade_level_id: null,
        },
      ]),
    },
    students: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: 's-1', organization_id: 'sch' }]),
    },
    fee_policy_versions: {
      findMany: jest.fn().mockResolvedValue([versionRow()]),
    },
    student_enrollments: { findMany: jest.fn() },
    ...over,
  };
}
const run = (prisma: unknown, d: unknown = dto) =>
  resolveBulkInvoicePreflight({
    prisma: prisma as never,
    tenantId: 'tenant-1',
    userId: 'user-1',
    dto: d as never,
    authorizedRoleRows: [{}] as never,
  });

beforeEach(() => {
  (assertBulkInvoiceApplicability as jest.Mock).mockClear();
  (readCompleteSet as jest.Mock).mockReset().mockResolvedValue([]);
});

describe('resolveBulkInvoicePreflight selections', () => {
  it('AC1 refuses sibling and missing terms and admits the fee school term', async () => {
    const db = mk();
    db.terms.findFirst.mockImplementation(({ where }) =>
      where.OR &&
      !where.OR.some(
        (x: { source_calendar_organization_id: string }) =>
          x.source_calendar_organization_id === 'other',
      ) &&
      where.retired_at === null
        ? null
        : { id: 'term-1' },
    );
    await expect(run(db)).rejects.toThrow('Term does not belong');
    await expect(
      run(mk(), { ...(dto as object), termId: undefined }),
    ).rejects.toThrow(/requires a term/);
    await expect(run(mk())).resolves.toMatchObject({ currency: 'KES' });
    const annual = versionRow();
    annual.lines[0].billing_frequency = 'annual';
    db.fee_policy_versions.findMany.mockResolvedValue([annual]);
    db.terms.findFirst.mockResolvedValue({ id: 'term-1' });
    await expect(run(db)).rejects.toThrow(/yearly fee/);
    await expect(
      run(db, { ...(dto as object), termId: undefined }),
    ).resolves.toMatchObject({ currency: 'KES' });
  });
  it('refuses empty or duplicated student and fee selections before any read', async () => {
    const prisma = mk();
    await expect(
      run(prisma, { ...(dto as object), studentIds: ['s-1', 's-1'] }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      run(prisma, { ...(dto as object), feeStructureIds: [] }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.academic_years.findFirst).not.toHaveBeenCalled();
  });

  it('404s an unknown academic year and refuses a term outside it', async () => {
    await expect(
      run(
        mk({
          academic_years: { findFirst: jest.fn().mockResolvedValue(null) },
        }),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      run(mk({ terms: { findFirst: jest.fn().mockResolvedValue(null) } })),
    ).rejects.toThrow('Term does not belong');
  });

  it('refuses fees that are inactive, missing or from another academic year', async () => {
    await expect(
      run(
        mk({ fee_structures: { findMany: jest.fn().mockResolvedValue([]) } }),
      ),
    ).rejects.toThrow('Every selected fee must be active');
    const other = {
      id: 'fee-1',
      academic_year_id: 'ay-2',
      grade_level_id: null,
    };
    await expect(
      run(
        mk({
          fee_structures: { findMany: jest.fn().mockResolvedValue([other]) },
        }),
      ),
    ).rejects.toThrow('Every selected fee must be active');
  });

  it('404s when any selected student is missing', async () => {
    await expect(
      run(mk({ students: { findMany: jest.fn().mockResolvedValue([]) } })),
    ).rejects.toThrow('One or more students were not found');
  });

  it('refuses a student outside the version school', async () => {
    await expect(
      run(
        mk({
          students: {
            findMany: jest
              .fn()
              .mockResolvedValue([{ id: 's-1', organization_id: 'other' }]),
          },
        }),
      ),
    ).rejects.toThrow('outside the fee-policy version school');
  });
});

describe('resolveBulkInvoicePreflight cohort proof', () => {
  const cohortVersion = () => ({
    fee_policy_versions: {
      findMany: jest.fn().mockResolvedValue([
        versionRow({
          cohort_all_grades: false,
          cohort_grade_level_id: 'grade-1',
        }),
      ]),
    },
  });

  it('issues without reading enrolments when no grade proof is needed', async () => {
    const out = await run(mk());
    expect(readCompleteSet).not.toHaveBeenCalled();
    expect(out).toMatchObject({
      currency: 'KES',
      structures: [{ id: 'fee-1' }],
    });
    expect(assertBulkInvoiceApplicability).toHaveBeenCalled();
  });

  it('passes when every learner holds exactly one enrolment in the cohort grade', async () => {
    (readCompleteSet as jest.Mock).mockResolvedValue([
      { student_id: 's-1', grade_level_id: 'grade-1' },
    ]);
    await expect(run(mk(cohortVersion()))).resolves.toMatchObject({
      version: { cohortGradeLevelId: 'grade-1' },
    });
  });

  it('refuses a learner with no enrolment, two enrolments or a different grade', async () => {
    for (const enrollments of [
      [],
      [
        { student_id: 's-1', grade_level_id: 'grade-1' },
        { student_id: 's-1', grade_level_id: 'grade-1' },
      ],
      [{ student_id: 's-1', grade_level_id: 'grade-9' }],
    ]) {
      (readCompleteSet as jest.Mock).mockResolvedValue(enrollments);
      await expect(run(mk(cohortVersion()))).rejects.toThrow(
        'outside the fee-policy version cohort',
      );
    }
  });

  it('reads enrolment pages scoped to the tenant, year and term', async () => {
    const prisma = mk(cohortVersion());
    prisma.student_enrollments.findMany.mockResolvedValue([]);
    (readCompleteSet as jest.Mock).mockImplementation(
      async (
        _label: string,
        page: (take: number, cursor?: string) => Promise<unknown>,
      ) => {
        await page(200, 'cur-1');
        return [{ student_id: 's-1', grade_level_id: 'grade-1' }];
      },
    );
    await run(prisma);
    expect(prisma.student_enrollments.findMany.mock.calls[0][0]).toMatchObject({
      where: {
        tenant_id: 'tenant-1',
        academic_year_id: 'ay-1',
        term_id: 'term-1',
        deleted_at: null,
      },
      cursor: { id: 'cur-1' },
      skip: 1,
      take: 200,
    });
  });
});
