import { BadRequestException } from '@nestjs/common';
import { resolveBulkInvoicePreflight } from './bulk-invoice-preflight.helper';
import { assertBulkInvoiceApplicabilityLocked } from './bulk-invoice-applicability.helper';
import { publishedFeeVersions } from './fee-policy-version.spec-helper';

const dto = {
  studentIds: ['student-1'],
  feeStructureIds: ['fee-1'],
  academicYearId: 'year-1',
  termId: 'term-1',
  dueDate: '2026-09-01',
};

function prismaFor(gradeId: string | null, enrolledGrade?: string) {
  return {
    academic_years: {
      findFirst: jest.fn().mockResolvedValue({ id: 'year-1' }),
    },
    terms: { findFirst: jest.fn().mockResolvedValue({ id: 'term-1' }) },
    fee_structures: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'fee-1',
          name: 'Grade tuition',
          amount: '100.00',
          academic_year_id: 'year-1',
          organization_id: 'school-1',
          grade_level_id: gradeId,
        },
      ]),
    },
    students: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: 'student-1', organization_id: 'school-1' }]),
    },
    student_enrollments: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          enrolledGrade
            ? [{ student_id: 'student-1', grade_level_id: enrolledGrade }]
            : [],
        ),
    },
    tenants: { findUnique: jest.fn().mockResolvedValue({ currency: 'KES' }) },
    // US-19.2: preflight resolves the published version covering the fee.
    ...publishedFeeVersions({
      lines: [
        { feeStructureId: 'fee-1', name: 'Grade tuition', amount: '100.00' },
      ],
    }),
  } as never;
}

const preflight = (prisma: never) =>
  resolveBulkInvoicePreflight({
    prisma,
    tenantId: 'tenant-1',
    userId: 'user-1',
    dto,
    authorizedRoleRows: [{ role: 'admin', organization_id: null }],
  });

describe('bulk invoice fee applicability (INV-MONEY-012)', () => {
  it('rejects a grade fee when the selected-term live enrollment has another grade', async () => {
    const prisma = prismaFor('grade-1', 'grade-2');
    await expect(preflight(prisma)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.student_enrollments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          academic_year_id: 'year-1',
          term_id: 'term-1',
          status: { in: ['active', 'enrolled'] },
          deleted_at: null,
        }),
      }),
    );
  });

  it('accepts the fee when the live enrollment grade matches', async () => {
    await expect(
      preflight(prismaFor('grade-1', 'grade-1')),
    ).resolves.toMatchObject({
      currency: 'KES',
    });
  });

  it('keeps an all-grades fee applicable without inventing an enrollment', async () => {
    await expect(preflight(prismaFor(null))).resolves.toMatchObject({
      structures: [expect.objectContaining({ grade_level_id: null })],
    });
  });

  const lockedSnapshot = {
    tenantId: 'tenant-1',
    studentId: 'student-1',
    academicYearId: 'year-1',
    termId: 'term-1',
    structures: [
      {
        id: 'fee-1',
        name: 'Grade tuition',
        amount: '100.00',
        academic_year_id: 'year-1',
        organization_id: 'school-1',
        grade_level_id: 'grade-1',
      },
    ],
    scope: { tenantWide: true, organizationIds: [] },
    lockedStudent: { id: 'student-1', organization_id: 'school-1' },
  };

  function lockedTx(options: {
    fee?: Record<string, unknown>;
    enrolledGrade?: string;
  }) {
    const query = jest.fn((sql) => {
      const text = sql.strings.join(' ');
      if (text.includes('FROM fee_structures')) {
        return Promise.resolve([
          {
            ...lockedSnapshot.structures[0],
            is_active: true,
            deleted_at: null,
            ...options.fee,
          },
        ]);
      }
      if (text.includes('FROM student_enrollments')) {
        return Promise.resolve([
          {
            student_id: 'student-1',
            grade_level_id: options.enrolledGrade ?? 'grade-1',
            status: 'active',
            deleted_at: null,
          },
        ]);
      }
      throw new Error(`Unexpected lock query: ${text}`);
    });
    return { $queryRaw: query };
  }

  it.each([
    ['inactive fee', { fee: { is_active: false } }],
    ['re-scoped fee', { fee: { organization_id: 'school-2' } }],
    ['re-graded fee', { fee: { grade_level_id: 'grade-2' } }],
    ['changed enrollment grade', { enrolledGrade: 'grade-2' }],
  ])(
    'rejects a locked %s mutation before the debt write',
    async (_name, change) => {
      const tx = lockedTx(change);
      await expect(
        assertBulkInvoiceApplicabilityLocked(tx as never, lockedSnapshot),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );

  it('locks the authoritative fee and enrollment predicates on a valid write', async () => {
    const tx = lockedTx({});
    await expect(
      assertBulkInvoiceApplicabilityLocked(tx as never, lockedSnapshot),
    ).resolves.toBeUndefined();
    const sql = tx.$queryRaw.mock.calls.map(([query]) =>
      query.strings.join(' '),
    );
    expect(sql).toHaveLength(2);
    expect(sql.every((query) => /FOR UPDATE/i.test(query))).toBe(true);
  });
});
