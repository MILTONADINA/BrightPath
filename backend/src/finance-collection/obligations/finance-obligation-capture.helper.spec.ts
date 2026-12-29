import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  captureCohort,
  cohortDigest,
  computeDueDate,
  itemIntentId,
  linesTotal,
  loadPublishedVersion,
  type PublishedVersion,
} from './finance-obligation-capture.helper';

const scope = { tenantWide: false, organizationIds: ['school-1'] };
const row = (over: Record<string, unknown> = {}) => ({
  id: 'v1',
  policy_id: 'p1',
  organization_id: 'school-1',
  status: 'published',
  version_no: 1,
  cohort_grade_level_id: 'g1',
  cohort_all_grades: false,
  academic_year_id: 'ay1',
  currency: 'KES',
  due_rule: 'days_after_issue',
  due_offset: 14,
  lines: [
    {
      fee_structure_id: 'fs',
      fee_item_id: 'fi',
      name: ' Tuition ',
      amount: '100.50',
    },
  ],
  ...over,
});
const txWith = (r: unknown) =>
  ({
    fee_policy_versions: { findFirst: jest.fn().mockResolvedValue(r) },
    fee_structures: { findMany: jest.fn().mockResolvedValue([{ id: 'fs', billing_frequency: 'annual' }]) },
    finance_fee_items: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { id: 'fi', cohort_grade_level_id: 'g1', term_id: null },
        ]),
    },
  }) as never;

describe('loadPublishedVersion', () => {
  it('queries within tenant and school scope and maps the frozen version', async () => {
    const tx = txWith(row());
    const v = await loadPublishedVersion(tx, 't1', scope, 'v1');
    expect((tx as any).fee_policy_versions.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'v1',
        tenant_id: 't1',
        organization_id: { in: ['school-1'] },
      },
    });
    expect(v).toEqual({
      id: 'v1',
      policyId: 'p1',
      versionNo: 1,
      organizationId: 'school-1',
      academicYearId: 'ay1',
      cohortGradeLevelId: 'g1',
      cohortAllGrades: false,
      currency: 'KES',
      dueRule: 'days_after_issue',
      dueOffset: 14,
      lines: [
        {
          fee_structure_id: 'fs',
          fee_item_id: 'fi',
          grade_level_id: 'g1',
          term_id: null,
          name: 'Tuition',
          amount: '100.50',
          frequency: 'annual',
          period: 'YEAR',
        },
      ],
    });
  });

  it('refuses a version whose item line has no readable fee item', async () => {
    const tx = {
      fee_policy_versions: { findFirst: jest.fn().mockResolvedValue(row()) },
      finance_fee_items: { findMany: jest.fn().mockResolvedValue([]) },
    } as never;
    await expect(
      loadPublishedVersion(tx, 't1', scope, 'v1'),
    ).rejects.toMatchObject({ code: 'FINANCE.FEE_VERSION.UNPUBLISHED' });
  });

  it('nulls a malformed currency and non-string line refs', async () => {
    const v = await loadPublishedVersion(
      txWith(
        row({
          currency: 'kes',
          lines: [{ name: 'A', amount: '1.00', fee_item_id: 5 }],
        }),
      ),
      't1',
      scope,
      'v1',
    );
    expect(v.currency).toBeNull();
    expect(v.lines[0]).toMatchObject({
      fee_structure_id: null,
      fee_item_id: null,
    });
  });

  it('is not found when absent or tenant-wide (no organization)', async () => {
    await expect(
      loadPublishedVersion(txWith(null), 't1', scope, 'v1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      loadPublishedVersion(
        txWith(row({ organization_id: null })),
        't1',
        scope,
        'v1',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it.each([
    ['draft', { status: 'draft' }],
    ['no version number', { version_no: null }],
    [
      'both cohort modes',
      { cohort_grade_level_id: 'g', cohort_all_grades: true },
    ],
    [
      'neither cohort mode',
      { cohort_grade_level_id: null, cohort_all_grades: false },
    ],
    ['no lines', { lines: [] }],
    ['non-array lines', { lines: null }],
    ['inexact amount', { lines: [{ name: 'A', amount: '1.5' }] }],
    ['nameless line', { lines: [{ name: '  ', amount: '1.00' }] }],
    ['null entry', { lines: [null] }],
  ])('refuses %s as unpublished', async (_n, over) => {
    await expect(
      loadPublishedVersion(txWith(row(over)), 't1', scope, 'v1'),
    ).rejects.toMatchObject({
      code: 'FINANCE.FEE_VERSION.UNPUBLISHED',
    });
  });
});

describe('computeDueDate', () => {
  it('adds whole days after issue', () => {
    expect(computeDueDate('2026-01-30', 'days_after_issue', 5)).toBe(
      '2026-02-04',
    );
  });
  it('finds the next day-of-month on or after issue, skipping short months', () => {
    expect(computeDueDate('2026-01-10', 'day_of_month', 10)).toBe('2026-01-10');
    expect(computeDueDate('2026-01-31', 'day_of_month', 5)).toBe('2026-02-05');
    expect(computeDueDate('2026-02-01', 'day_of_month', 31)).toBe('2026-03-31');
  });
  it.each([
    ['days_after_issue', 0],
    ['days_after_issue', 367],
    ['days_after_issue', null],
    ['day_of_month', 32],
    ['day_of_month', 0],
    ['weekly', 3],
    [null, 3],
  ])('refuses unusable rule %s/%s', (rule, offset) => {
    expect(() =>
      computeDueDate(
        '2026-01-01',
        rule as string | null,
        offset as number | null,
      ),
    ).toThrow(/no usable due rule/);
  });
});

const version = (over: Partial<PublishedVersion> = {}): PublishedVersion => ({
  id: 'v1',
  organizationId: 'school-1',
  academicYearId: 'ay1',
  cohortGradeLevelId: 'g1',
  cohortAllGrades: false,
  currency: 'KES',
  dueRule: null,
  dueOffset: null,
  lines: [],
  ...over,
});

describe('captureCohort', () => {
  it('scopes the enrolment read, groups by learner and drops ambiguous enrolments', async () => {
    const findMany = jest.fn().mockResolvedValue([
      { id: 'e3', student_id: 'b', grade_level_id: 'g1' },
      { id: 'e1', student_id: 'a', grade_level_id: 'g1' },
      { id: 'e2', student_id: 'a', grade_level_id: 'g1' },
    ]);
    const members = await captureCohort(
      { student_enrollments: { findMany } } as never,
      't1',
      version(),
      'term-1',
    );
    expect(members).toEqual([
      { student_id: 'a', enrollment_id: null, grade_level_id: null },
      { student_id: 'b', enrollment_id: 'e3', grade_level_id: 'g1' },
    ]);
    const where = findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: 't1',
      academic_year_id: 'ay1',
      term_id: 'term-1',
      grade_level_id: 'g1',
      deleted_at: null,
      students: {
        tenant_id: 't1',
        organization_id: 'school-1',
        deleted_at: null,
      },
    });
  });

  it('omits term and grade filters for an all-grades, termless cohort', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    await expect(
      captureCohort(
        { student_enrollments: { findMany } } as never,
        't1',
        version({ cohortAllGrades: true, cohortGradeLevelId: null }),
        null,
      ),
    ).resolves.toEqual([]);
    const where = findMany.mock.calls[0][0].where;
    expect(where).not.toHaveProperty('term_id');
    expect(where).not.toHaveProperty('grade_level_id');
  });

  it('refuses a cohort over the ceiling rather than truncating', async () => {
    const page = Array.from({ length: 500 }, (_, i) => ({
      id: `e${i}`,
      student_id: `s${i}`,
    }));
    const findMany = jest.fn().mockResolvedValue(page);
    await expect(
      captureCohort(
        { student_enrollments: { findMany } } as never,
        't1',
        version(),
        null,
      ),
    ).rejects.toThrow(/exceeds/);
  });
});

describe('digests and totals', () => {
  it('cohortDigest is deterministic and order/enrolment sensitive', () => {
    const a = [{ student_id: 'a', enrollment_id: 'e1' }];
    expect(cohortDigest(a)).toBe(cohortDigest([...a]));
    expect(cohortDigest(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(cohortDigest(a)).not.toBe(
      cohortDigest([{ student_id: 'a', enrollment_id: null }]),
    );
  });
  it('itemIntentId is a deterministic v5-shaped uuid per batch and learner', () => {
    const id = itemIntentId('b1', 's1');
    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(itemIntentId('b1', 's1')).toBe(id);
    expect(itemIntentId('b1', 's2')).not.toBe(id);
    expect(itemIntentId('b2', 's1')).not.toBe(id);
  });
  it('linesTotal sums exactly', () => {
    const total = linesTotal([
      { fee_structure_id: null, fee_item_id: null, name: 'a', amount: '0.10' },
      { fee_structure_id: null, fee_item_id: null, name: 'b', amount: '0.20' },
    ]);
    expect(total).toBeInstanceOf(Prisma.Decimal);
    expect(total.toFixed(2)).toBe('0.30');
    expect(linesTotal([]).toFixed(2)).toBe('0.00');
  });
});
