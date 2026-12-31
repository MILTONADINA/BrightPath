import { bulkGenerateInvoices } from './bulk-invoice-generation.helper';
import { feeGrantRows } from './fee-grant.spec-helper';
jest.mock('../auth/role-grants/session-second-factor', () => ({
  ...jest.requireActual('../auth/role-grants/session-second-factor'),
  sessionFactorProven: () => true,
}));
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';
import { publishedFeeVersions } from './fee-policy-version.spec-helper';

jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn(),
  lockFinanceTenantWriter: jest.fn(),
}));
jest.mock('./finance-relation-integrity-preflight.helper', () => ({
  readFinanceCohortSnapshot: jest.fn((client, _args, read) => read(client)),
}));

const cohortSnapshot = readFinanceCohortSnapshot as jest.Mock;

const dto = {
  studentIds: ['student-1'],
  feeStructureIds: ['fee-1'],
  academicYearId: 'year-1',
  termId: 'term-1',
  dueDate: '2026-09-01',
};

function applicabilityLockQuery(amount: string, enrolledGrade?: string) {
  return jest.fn((query) => {
    const sql = query.strings.join(' ');
    if (sql.includes('FROM students')) {
      return Promise.resolve([
        {
          id: 'student-1',
          organization_id: 'school-1',
          deleted_at: null,
        },
      ]);
    }
    if (sql.includes('FROM fee_structures')) {
      return Promise.resolve([
        {
          id: 'fee-1',
          name: 'Tuition',
          amount,
          academic_year_id: 'year-1',
          organization_id: null,
          grade_level_id: null,
          is_active: true,
          deleted_at: null,
        },
      ]);
    }
    if (sql.includes('FROM student_enrollments')) {
      return Promise.resolve(
        enrolledGrade
          ? [
              {
                student_id: 'student-1',
                grade_level_id: enrolledGrade,
                status: 'active',
                deleted_at: null,
              },
            ]
          : [],
      );
    }
    throw new Error(`Unexpected lock query: ${sql}`);
  });
}

function prismaWith(overrides: Record<string, unknown> = {}) {
  return {
    tenants: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ timezone: 'Africa/Nairobi', currency: 'KES' }),
    },
    academic_years: {
      findFirst: jest.fn().mockResolvedValue({ id: 'year-1' }),
    },
    terms: { findFirst: jest.fn().mockResolvedValue({ id: 'term-1' }) },
    students: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: 'student-1', organization_id: 'school-1' }]),
    },
    student_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
    fee_structures: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'fee-1',
          name: 'Tuition',
          amount: '300.00',
          academic_year_id: 'year-1',
          organization_id: null,
        },
      ]),
    },
    invoices: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn(),
    },
    // US-19.2: the run issues from the published version's frozen line.
    ...publishedFeeVersions({
      lines: [{ feeStructureId: 'fee-1', name: 'Tuition', amount: '300.00' }],
    }),
    ...overrides,
  } as never;
}

describe('bulkGenerateInvoices R122 contract', () => {
  beforeEach(() => {
    cohortSnapshot.mockImplementation((client, _args, read) => read(client));
  });

  // FR-014 (BP-FEE-ITEM-AC-001) / US-19.2: an issued obligation is never
  // re-priced in place. A matching invoice already at the frozen price is a
  // replay; an at-price draft is issued against the version, untouched.
  function existingInvoiceRun(live: Record<string, unknown>, claimCount = 1) {
    const updateMany = jest.fn().mockResolvedValue({ count: claimCount });
    const deleteMany = jest.fn().mockResolvedValue({ count: 1 });
    const createMany = jest.fn().mockResolvedValue({ count: 1 });
    const auditCreate = jest.fn().mockResolvedValue({});
    const prisma = prismaWith({
      invoices: {
        findMany: jest.fn().mockResolvedValue([live]),
        findFirst: jest.fn().mockResolvedValue(live),
      },
      $transaction: jest.fn(async (work) =>
        work({
          $queryRaw: applicabilityLockQuery('300.00'),
          invoices: {
            findFirst: (
              prisma as never as { invoices: { findFirst: jest.Mock } }
            ).invoices.findFirst,
            updateMany,
          },
          ...feeGrantRows('school-1'),
          invoice_items: { deleteMany, createMany, findMany: async () => [] },
          audit_logs: { create: auditCreate },
        }),
      ),
    });
    const run = bulkGenerateInvoices({
      prisma,
      invoices: { create: jest.fn() } as never,
      userId: 'user-1',
      tenantId: 'tenant-1',
      dto,
      stamp: Date.parse('2026-08-21T22:30:00.000Z'),
      authorizedRoleRows: [{ role: 'admin', organization_id: null }],
      warn: jest.fn(),
    });
    return { run, updateMany, deleteMany, createMany, auditCreate };
  }

  it('refuses to re-price an issued invoice in place, leaving its manual lines untouched', async () => {
    const { run, updateMany, deleteMany, createMany } = existingInvoiceRun({
      id: 'invoice-1',
      subtotal: '250.00',
      discount_amount: '0.00',
      total_amount: '250.00',
      amount_paid: '0.00',
      status: 'pending',
      currency: 'KES',
      invoiceItems: [
        { fee_structure_id: 'fee-1', amount: '200.00' },
        { fee_structure_id: null, amount: '50.00' },
      ],
    });

    const result = await run;
    expect(result).toEqual({
      created: 0,
      failed: 1,
      errors: [
        {
          studentId: 'student-1',
          error:
            'An existing invoice is never re-priced in place; correct it with a credit or a new fee-policy version',
        },
      ],
    });
    expect(updateMany).not.toHaveBeenCalled();
    expect(deleteMany).not.toHaveBeenCalled();
    expect(createMany).not.toHaveBeenCalled();
  });

  it('issues an at-price draft against the frozen version, preserving its manual lines', async () => {
    const { run, updateMany, deleteMany, createMany, auditCreate } =
      existingInvoiceRun({
        id: 'invoice-1',
        organization_id: 'school-1',
        subtotal: '350.00',
        discount_amount: '0.00',
        total_amount: '350.00',
        amount_paid: '0.00',
        status: 'draft',
        currency: 'KES',
        invoiceItems: [
          { fee_structure_id: 'fee-1', amount: '300.00' },
          { fee_structure_id: null, amount: '50.00' },
        ],
      });

    expect(await run).toEqual({ created: 1, failed: 0, errors: [] });
    expect(updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: 'invoice-1',
        tenant_id: 'tenant-1',
        amount_paid: 0,
        total_amount: '350.00',
        status: 'draft',
      }),
      data: expect.objectContaining({
        status: 'pending',
        fee_policy_version_id: 'fpv-1',
      }),
    });
    expect(updateMany.mock.calls[0][0].data).not.toHaveProperty('subtotal');
    expect(deleteMany).not.toHaveBeenCalled();
    expect(createMany).not.toHaveBeenCalled();
    expect(auditCreate).toHaveBeenCalledTimes(1);
  });

  it('stamps a new invoice with the tenant-local calendar day', async () => {
    const create = jest.fn().mockResolvedValue({ status: 'pending' });
    const prisma = prismaWith();

    const result = await bulkGenerateInvoices({
      prisma,
      invoices: { create } as never,
      userId: 'user-1',
      tenantId: 'tenant-1',
      dto,
      // 22:30 UTC is already the next school day in Nairobi.
      stamp: Date.parse('2026-08-21T22:30:00.000Z'),
      authorizedRoleRows: [{ role: 'admin', organization_id: null }],
      warn: jest.fn(),
    });

    expect(result.created).toBe(1);
    expect(create).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({ issue_date: '2026-08-22' }),
      expect.objectContaining({
        authorizedRoleRows: [{ role: 'admin', organization_id: null }],
        currency: 'KES',
      }),
    );
  });

  it('FR-004: each issued invoice writes its opaque audit fact on the insert transaction', async () => {
    const create = jest.fn().mockResolvedValue({ status: 'pending' });
    await bulkGenerateInvoices({
      prisma: prismaWith(),
      invoices: { create } as never,
      userId: 'user-1',
      tenantId: 'tenant-1',
      dto,
      stamp: Date.parse('2026-08-21T08:00:00.000Z'),
      authorizedRoleRows: [{ role: 'admin', organization_id: null }],
      warn: jest.fn(),
    });
    const context = create.mock.calls[0][2] as {
      afterInsert: (tx: unknown, row: unknown) => Promise<unknown>;
    };
    const auditCreate = jest.fn().mockResolvedValue({});
    await context.afterInsert(
      { audit_logs: { create: auditCreate } },
      { id: 'invoice-9', organization_id: 'school-1' },
    );
    expect(auditCreate).toHaveBeenCalledWith({
      data: {
        tenant_id: 'tenant-1',
        user_id: 'user-1',
        action: 'finance.invoice.bulk_issued',
        resource_type: 'Invoice',
        resource_id: 'invoice-9',
        school_id: 'school-1',
        status: 'success',
      },
    });
    // An audit failure propagates so the insert transaction rolls back.
    auditCreate.mockRejectedValueOnce(new Error('audit down'));
    await expect(
      context.afterInsert(
        { audit_logs: { create: auditCreate } },
        { id: 'invoice-9', organization_id: 'school-1' },
      ),
    ).rejects.toThrow('audit down');
  });

  it('rejects a due day before the tenant-local issue day before any invoice write', async () => {
    const create = jest.fn();
    await expect(
      bulkGenerateInvoices({
        prisma: prismaWith(),
        invoices: { create } as never,
        userId: 'user-1',
        tenantId: 'tenant-1',
        dto: { ...dto, dueDate: '2026-08-21' },
        stamp: Date.parse('2026-08-21T22:30:00.000Z'),
        authorizedRoleRows: [{ role: 'admin', organization_id: null }],
        warn: jest.fn(),
      }),
    ).rejects.toThrow(/on or after the tenant-local issue date/);
    expect(create).not.toHaveBeenCalled();
  });

  it('uses one canonical due day for lookup, idempotency identity, and write', async () => {
    const create = jest.fn().mockResolvedValue({ status: 'pending' });
    const prisma = prismaWith();
    await bulkGenerateInvoices({
      prisma,
      invoices: { create } as never,
      userId: 'user-1',
      tenantId: 'tenant-1',
      dto: { ...dto, dueDate: '2026-09-01T00:30:00+03:00' },
      stamp: Date.parse('2026-08-21T22:30:00.000Z'),
      authorizedRoleRows: [{ role: 'admin', organization_id: null }],
      warn: jest.fn(),
    });
    expect(prisma.invoices.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          due_date: new Date('2026-09-01T00:00:00.000Z'),
        }),
      }),
    );
    expect(create).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({ due_date: '2026-09-01' }),
      expect.any(Object),
    );
  });

  it('never returns a raw database error in a per-student result', async () => {
    const raw =
      'relation public.invoice_items missing; secret-value=foreign-tenant';
    const warn = jest.fn();
    const prisma = prismaWith({
      invoices: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'invoice-1',
            subtotal: '200.00',
            discount_amount: '0.00',
            total_amount: '200.00',
            amount_paid: '0.00',
            status: 'pending',
            invoiceItems: [{ fee_structure_id: 'fee-1', amount: '200.00' }],
          },
        ]),
        findFirst: jest.fn().mockResolvedValue({
          id: 'invoice-discounted',
          subtotal: '100.00',
          discount_amount: '10.00',
          total_amount: '90.00',
          amount_paid: '0.00',
          status: 'pending',
          currency: 'KES',
          invoiceItems: [{ fee_structure_id: 'fee-1', amount: '100.00' }],
        }),
      },
      $transaction: jest.fn().mockRejectedValue(new Error(raw)),
    });

    const result = await bulkGenerateInvoices({
      prisma,
      invoices: { create: jest.fn() } as never,
      userId: 'user-1',
      tenantId: 'tenant-1',
      dto,
      stamp: Date.parse('2026-08-21T22:30:00.000Z'),
      authorizedRoleRows: [{ role: 'admin', organization_id: null }],
      warn,
    });

    expect(result).toEqual({
      created: 0,
      failed: 1,
      errors: [
        { studentId: 'student-1', error: 'Row 1 could not be imported' },
      ],
    });
    expect(JSON.stringify(result)).not.toContain('foreign-tenant');
    expect(warn).toHaveBeenCalledWith(
      'Bulk invoice generation failed for student student-1',
    );
  });

  it('keeps an existing discount: a discounted invoice is never regenerated to a new price', async () => {
    const { run, updateMany, deleteMany } = existingInvoiceRun({
      id: 'invoice-discounted',
      subtotal: '100.00',
      discount_amount: '10.00',
      total_amount: '90.00',
      amount_paid: '0.00',
      status: 'pending',
      currency: 'KES',
      invoiceItems: [{ fee_structure_id: 'fee-1', amount: '100.00' }],
    });

    const result = await run;
    expect(result).toMatchObject({ created: 0, failed: 1 });
    expect(result.errors[0].error).toMatch(/never re-priced in place/);
    expect(updateMany).not.toHaveBeenCalled();
    expect(deleteMany).not.toHaveBeenCalled();
  });

  it('issues a discounted at-price draft with its discount pinned in the compare-and-swap', async () => {
    const { run, updateMany } = existingInvoiceRun({
      id: 'invoice-discounted',
      subtotal: '300.00',
      discount_amount: '10.00',
      total_amount: '290.00',
      amount_paid: '0.00',
      status: 'draft',
      currency: 'KES',
      invoiceItems: [{ fee_structure_id: 'fee-1', amount: '300.00' }],
    });

    expect(await run).toEqual({ created: 1, failed: 0, errors: [] });
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          discount_amount: '10.00',
          total_amount: '290.00',
        }),
        data: expect.objectContaining({ status: 'pending' }),
      }),
    );
  });

  it('revalidates a deterministic enrollment-grade interleaving inside the insert transaction', async () => {
    let enrolledGrade = 'grade-1';
    let invoiceLanded = false;
    const lockedQuery = jest.fn((query) => {
      const sql = query.strings.join(' ');
      if (sql.includes('FROM fee_structures')) {
        return Promise.resolve([
          {
            id: 'fee-1',
            name: 'Tuition',
            amount: '300.00',
            academic_year_id: 'year-1',
            organization_id: 'school-1',
            grade_level_id: 'grade-1',
            is_active: true,
            deleted_at: null,
          },
        ]);
      }
      if (sql.includes('FROM student_enrollments')) {
        return Promise.resolve([
          {
            student_id: 'student-1',
            grade_level_id: enrolledGrade,
            status: 'active',
            deleted_at: null,
          },
        ]);
      }
      throw new Error(`Unexpected lock query: ${sql}`);
    });
    const prisma = prismaWith({
      fee_structures: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'fee-1',
            name: 'Tuition',
            amount: '300.00',
            academic_year_id: 'year-1',
            organization_id: 'school-1',
            grade_level_id: 'grade-1',
          },
        ]),
      },
      student_enrollments: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'enrollment-1',
            student_id: 'student-1',
            grade_level_id: 'grade-1',
          },
        ]),
      },
    });
    const create = jest.fn(async (_userId, _data, context) => {
      // Deterministic interleaving: preflight saw grade-1, but the enrollment
      // writer commits grade-2 before the canonical insert transaction checks.
      enrolledGrade = 'grade-2';
      if (context.beforeInsert) {
        await context.beforeInsert(
          { ...feeGrantRows('school-1'), $queryRaw: lockedQuery } as never,
          {
            id: 'student-1',
            organization_id: 'school-1',
          },
        );
      }
      invoiceLanded = true;
      return { status: 'pending' };
    });

    const result = await bulkGenerateInvoices({
      prisma,
      invoices: { create } as never,
      userId: 'user-1',
      tenantId: 'tenant-1',
      dto,
      stamp: Date.parse('2026-08-21T22:30:00.000Z'),
      authorizedRoleRows: [{ role: 'admin', organization_id: null }],
      warn: jest.fn(),
    });

    expect(result).toEqual({
      created: 0,
      failed: 1,
      errors: [
        {
          studentId: 'student-1',
          error:
            'A grade-specific fee cannot be applied outside the student live enrollment grade',
        },
      ],
    });
    expect(invoiceLanded).toBe(false);
    expect(lockedQuery).toHaveBeenCalledTimes(2);
  });

  it('rejects an impossible Gregorian due day before preflight or writes', async () => {
    const prisma = prismaWith();
    const create = jest.fn();

    await expect(
      bulkGenerateInvoices({
        prisma,
        invoices: { create } as never,
        userId: 'user-1',
        tenantId: 'tenant-1',
        dto: { ...dto, dueDate: '2026-02-30' },
        stamp: Date.parse('2026-01-01T00:00:00.000Z'),
        authorizedRoleRows: [{ role: 'admin', organization_id: null }],
        warn: jest.fn(),
      }),
    ).rejects.toThrow('dueDate must be a real Gregorian date');
    expect(create).not.toHaveBeenCalled();
  });

  it.each([
    [
      'the locked invoice disappeared',
      null,
      { count: 1 },
      /changed concurrently/,
    ],
    [
      'its retained discount exceeds the frozen subtotal (never re-priced to fit)',
      {
        id: 'invoice-1',
        subtotal: '300.00',
        discount_amount: '400.00',
        total_amount: '0.00',
        amount_paid: '0.00',
        status: 'pending',
        currency: 'KES',
        invoiceItems: [{ fee_structure_id: 'fee-1', amount: '300.00' }],
      },
      { count: 1 },
      /never re-priced in place/,
    ],
    [
      'the draft-issue compare-and-swap loses',
      {
        id: 'invoice-1',
        subtotal: '300.00',
        discount_amount: '0.00',
        total_amount: '300.00',
        amount_paid: '0.00',
        status: 'draft',
        currency: 'KES',
        invoiceItems: [{ fee_structure_id: 'fee-1', amount: '300.00' }],
      },
      { count: 0 },
      /changed concurrently/,
    ],
  ])('fails the row when %s', async (_label, live, claim, expected) => {
    const updateMany = jest.fn().mockResolvedValue(claim);
    const prisma = prismaWith({
      invoices: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'invoice-1',
            subtotal: '100.00',
            discount_amount: '0.00',
            total_amount: '100.00',
            amount_paid: '0.00',
            status: 'pending',
            currency: 'KES',
            invoiceItems: [{ fee_structure_id: 'fee-1', amount: '100.00' }],
          },
        ]),
        findFirst: jest.fn().mockResolvedValue(live),
      },
      $transaction: jest.fn(async (work) =>
        work({
          $queryRaw: applicabilityLockQuery('300.00'),
          invoices: {
            findFirst: (
              prisma as never as { invoices: { findFirst: jest.Mock } }
            ).invoices.findFirst,
            updateMany,
          },
          invoice_items: {
            deleteMany: jest.fn(),
            createMany: jest.fn(),
            findMany: async () => [],
          },
          ...feeGrantRows('school-1'),
        }),
      ),
    });

    const result = await bulkGenerateInvoices({
      prisma,
      invoices: { create: jest.fn() } as never,
      userId: 'user-1',
      tenantId: 'tenant-1',
      dto,
      stamp: Date.parse('2026-08-21T22:30:00.000Z'),
      authorizedRoleRows: [{ role: 'admin', organization_id: null }],
      warn: jest.fn(),
    });

    expect(result).toMatchObject({ created: 0, failed: 1 });
    expect(result.errors[0].error).toMatch(expected);
  });
});
