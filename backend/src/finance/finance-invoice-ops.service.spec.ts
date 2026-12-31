import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { FinanceInvoiceOpsService } from './finance-invoice-ops.service';
import { InvoicesService } from './invoices.service';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { feeGrantRows } from './fee-grant.spec-helper';

jest.mock('../auth/role-grants/session-second-factor', () => ({
  ...jest.requireActual<object>('../auth/role-grants/session-second-factor'),
  sessionFactorProven: () => true,
}));

const U = 'user-1';
const T = 'tenant-1';

const fee = (id: string, name: string, amount: Prisma.Decimal.Value) => ({
  id,
  name,
  amount: new Prisma.Decimal(amount),
  academic_year_id: 'ay1',
  organization_id: null,
});

describe('FinanceInvoiceOpsService', () => {
  let service: FinanceInvoiceOpsService;
  let prisma: any;
  let invoices: { create: jest.Mock };

  let frequency: string;
  beforeEach(async () => {
    frequency = 'annual';
    prisma = {
      ...feeGrantRows('school-1'),
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      tenants: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ timezone: 'UTC', currency: 'KES' }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      academic_years: {
        findFirst: jest.fn().mockResolvedValue({ id: 'ay1' }),
      },
      terms: { findFirst: jest.fn().mockResolvedValue({ id: 'term1' }) },
      students: {
        findMany: jest.fn().mockImplementation(({ where }) =>
          Promise.resolve(
            where.id.in.map((id: string) => ({
              id,
              organization_id: 'school-1',
            })),
          ),
        ),
      },
      invoices: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      invoice_items: {
        findMany: jest.fn().mockResolvedValue([]),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      fee_structures: { findMany: jest.fn().mockResolvedValue([]) },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      // US-19.2: bulk runs issue from a published, frozen fee-policy version.
      // This one was published from the selected fees as the spec states them
      // (a fee retired since publication keeps its frozen line).
      fee_policy_versions: {
        findMany: jest.fn(async () => {
          const live: Array<{ id: string; name: string; amount: unknown }> =
            (await prisma.fee_structures.findMany.mock.results.at(-1)?.value) ??
            [];
          // The selected fees, as the preflight asked for them beside this read.
          const ids: string[] =
            prisma.fee_structures.findMany.mock.calls.at(-1)?.[0].where.id.in ??
            [];
          return [
            {
              id: 'fpv-1',
              policy_id: 'policy-1',
              organization_id: 'school-1',
              currency: 'KES',
              cohort_all_grades: true,
              cohort_grade_level_id: null,
              fee_structure_ids: ids,
              fee_item_ids: [],
              lines: ids.map((id) => {
                const fee = live.find((row) => row.id === id);
                return {
                  fee_structure_id: id,
                  name: fee?.name ?? 'Retired fee',
                  billing_frequency: frequency,
                  amount: new Prisma.Decimal(
                    (fee?.amount as Prisma.Decimal.Value) ?? 1,
                  ).toFixed(2),
                };
              }),
            },
          ];
        }),
      },
    };
    prisma.invoices.findFirst.mockImplementation(
      async ({ where }: { where: { id?: string } }) => {
        const latest =
          (await prisma.invoices.findMany.mock.results.at(-1)?.value) ?? [];
        return Array.isArray(latest)
          ? (latest.find((row: { id: string }) => row.id === where.id) ?? null)
          : null;
      },
    );
    prisma.$queryRaw = jest.fn(async (query) => {
      const sql = query.strings.join(' ');
      if (sql.includes('locked_invoice AS MATERIALIZED')) {
        return [{ invoices: 1 }];
      }
      if (sql.includes('poisoned_invoice_relation')) {
        return [
          {
            poisoned_invoice_relation: false,
            poisoned_payment_relation: false,
          },
        ];
      }
      if (sql.includes('FROM students')) {
        const selected =
          (await prisma.students.findMany.mock.results.at(-1)?.value) ?? [];
        return selected
          .filter((student: { id: string }) => student.id === query.values[0])
          .map((student: Record<string, unknown>) => ({
            ...student,
            deleted_at: null,
          }));
      }
      if (sql.includes('FROM fee_structures')) {
        const selected =
          (await prisma.fee_structures.findMany.mock.results.at(-1)?.value) ??
          [];
        return selected.map((structure: Record<string, unknown>) => ({
          ...structure,
          organization_id: structure.organization_id ?? null,
          grade_level_id: structure.grade_level_id ?? null,
          is_active: true,
          deleted_at: null,
        }));
      }
      if (sql.includes('FROM student_enrollments')) return [];
      return [];
    });
    prisma.$transaction = jest.fn((fn) => fn(prisma));
    invoices = { create: jest.fn().mockResolvedValue({ id: 'inv' }) };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceInvoiceOpsService,
        { provide: PrismaService, useValue: prisma },
        { provide: InvoicesService, useValue: invoices },
      ],
    }).compile();
    service = module.get(FinanceInvoiceOpsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('getPdfData scopes an opaque id by tenant and authorizing school', async () => {
    prisma.invoices.findFirst.mockResolvedValueOnce({ id: 'inv-1' });
    await service.getPdfData(U, 'inv-1', {
      tenantWide: false,
      organizationIds: ['school-a'],
    });
    const where = prisma.invoices.findFirst.mock.calls.at(-1)[0].where;
    expect(where).toMatchObject({
      id: 'inv-1',
      tenant_id: T,
      deleted_at: null,
    });
    expect(where.AND).toEqual(
      expect.arrayContaining([
        {
          students: {
            is: { organization_id: { in: ['school-a'] } },
          },
        },
      ]),
    );
  });

  it('exportInvoices applies a date range + maps flat rows the report consumer reads', async () => {
    const created = new Date('2026-02-01T00:00:00Z');
    prisma.invoices.findMany.mockResolvedValueOnce([
      {
        invoice_number: 'INV1',
        total_amount: 5000,
        amount_paid: 2000,
        currency: 'KES',
        status: 'partial',
        issue_date: null,
        due_date: null,
        created_at: created,
        students: {
          first_name: 'Ada',
          last_name: 'L',
          admission_number: 'A1',
          profiles: { email: 'ada@example.com' },
        },
        terms: { name: 'Term 1' },
      },
    ]);
    const res = await service.exportInvoices(U, '2026-01-01', '2026-12-31');
    // The FinanceReports export mapper reads exactly these flat fields; the
    // student identity, paid amount, and term must survive (were previously
    // dropped, giving N/A names and Total Collected 0).
    expect(res[0]).toMatchObject({
      invoice_number: 'INV1',
      student_name: 'Ada L',
      admission_number: 'A1',
      student_email: 'ada@example.com',
      term_name: 'Term 1',
      total_amount: '5000.00',
      amount_paid: '2000.00',
      balance: '3000.00',
      created_at: created,
    });
    const args = prisma.invoices.findMany.mock.calls.at(-1)[0];
    expect(args.where.issue_date.gte).toBeInstanceOf(Date);
    expect(args.where.issue_date.lte).toBeInstanceOf(Date);
    // The select must fetch the email + term the flat rows expose.
    expect(args.include.students.select.profiles.select.email).toBe(true);
    expect(args.include.terms.select.name).toBe(true);
  });

  it('bulkGenerate sums fee structures + creates one invoice per student', async () => {
    prisma.fee_structures.findMany.mockResolvedValueOnce([
      fee('f1', 'Tuition', 8000),
      fee('f2', 'Lab', 2000),
    ]);
    const res = await service.bulkGenerate(
      U,
      {
        studentIds: ['s1', 's2'],
        academicYearId: 'ay1',
        feeStructureIds: ['f1', 'f2'],
        dueDate: '2026-07-31',
      },
      1_700_000_000_000,
    );
    expect(res).toEqual({ created: 2, failed: 0, errors: [] });
    expect(invoices.create).toHaveBeenCalledTimes(2);
    const dto = invoices.create.mock.calls[0][1];
    // R122 / INV-MONEY: bulk totals are summed in Prisma.Decimal and handed to
    // InvoicesService as an exact 2dp decimal STRING — a JS number would have
    // gone through IEEE-754 before ever reaching the Decimal(15,2) column.
    expect(dto.total_amount).toBe('10000.00');
    expect(dto.status).toBe('pending');
    expect(dto.items).toHaveLength(2);
    // Per-run entropy segment guards @@unique([tenant_id, invoice_number]).
    expect(dto.invoice_number).toMatch(/^BULK-1700000000000-[0-9A-F]+-0$/);
  });

  it('stamps the issue date in the tenant calendar, not the server UTC day', async () => {
    prisma.tenants.findUnique.mockResolvedValue({
      timezone: 'Africa/Nairobi',
      currency: 'KES',
    });
    prisma.fee_structures.findMany.mockResolvedValueOnce([
      fee('f1', 'Tuition', 8000),
    ]);

    await service.bulkGenerate(
      U,
      {
        studentIds: ['s1'],
        academicYearId: 'ay1',
        feeStructureIds: ['f1'],
        dueDate: '2026-09-30',
      },
      Date.parse('2026-08-31T22:00:00.000Z'),
    );

    expect(invoices.create.mock.calls[0][1].issue_date).toBe('2026-09-01');
  });

  it('INV-TRUTH-004 follows logical-invoice pages before creating a duplicate', async () => {
    prisma.fee_structures.findMany.mockResolvedValue([
      fee('f1', 'Tuition', 8000),
    ]);
    const candidate = (index: number, feeId: string) => ({
      id: `invoice-${index}`,
      currency: 'KES',
      subtotal: 8000,
      discount_amount: 0,
      total_amount: 8000,
      amount_paid: 0,
      status: 'pending',
      invoiceItems: [{ fee_structure_id: feeId, amount: 8000 }],
    });
    prisma.invoices.findMany.mockImplementation(({ cursor }) =>
      Promise.resolve(
        cursor
          ? [candidate(50, 'f1')]
          : Array.from({ length: 50 }, (_, index) =>
              candidate(index, `other-${index}`),
            ),
      ),
    );

    const result = await service.bulkGenerate(
      U,
      {
        studentIds: ['s1'],
        academicYearId: 'ay1',
        feeStructureIds: ['f1'],
        dueDate: '2026-07-31',
      },
      1_700_000_000_000,
    );

    expect(result).toEqual({ created: 1, failed: 0, errors: [] });
    expect(invoices.create).not.toHaveBeenCalled();
    expect(prisma.invoices.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ cursor: { id: 'invoice-49' }, skip: 1 }),
    );
  });

  it('rejects an empty or entirely retired fee selection instead of creating zero-value invoices', async () => {
    prisma.fee_structures.findMany.mockResolvedValueOnce([]);

    await expect(
      service.bulkGenerate(
        U,
        {
          studentIds: ['s1'],
          academicYearId: 'ay1',
          feeStructureIds: ['retired-fee'],
          dueDate: '2026-07-31',
        },
        1_700_000_000_000,
      ),
    ).rejects.toThrow('Every selected fee must be active');
    expect(invoices.create).not.toHaveBeenCalled();
  });

  it('bulkGenerate: concurrent runs in the same millisecond mint distinct numbers (no @@unique collision)', async () => {
    prisma.fee_structures.findMany.mockResolvedValue([
      fee('f1', 'Tuition', 8000),
    ]);
    const dto = {
      studentIds: ['s1'],
      academicYearId: 'ay1',
      feeStructureIds: ['f1'],
      dueDate: '2026-07-31',
    };
    // Same stamp (same ms) for both runs — only the per-run token differs.
    await service.bulkGenerate(U, dto, 1_700_000_000_000);
    await service.bulkGenerate(U, dto, 1_700_000_000_000);
    const n1 = invoices.create.mock.calls[0][1].invoice_number;
    const n2 = invoices.create.mock.calls[1][1].invoice_number;
    expect(n1).not.toBe(n2);
  });

  it('persists each logical student obligation once across concurrent bulk replays', async () => {
    frequency = 'per_term';
    prisma.fee_structures.findMany.mockResolvedValue([
      fee('f1', 'Tuition', 8000),
    ]);
    const persisted = new Map<string, Record<string, unknown>>();
    invoices.create.mockImplementation(
      async (_userId: string, input: Record<string, unknown>) => {
        const key = String(input.client_request_id ?? input.invoice_number);
        if (persisted.has(key)) {
          throw new Prisma.PrismaClientKnownRequestError('duplicate invoice', {
            code: 'P2002',
            clientVersion: 'test',
            meta: { target: ['id'] },
          });
        }
        const row = { ...input, id: key, tenant_id: T };
        persisted.set(key, row);
        return row;
      },
    );
    prisma.invoices.findFirst.mockImplementation(
      async ({ where }: { where: { id?: string; tenant_id?: string } }) => {
        const row = where.id ? persisted.get(where.id) : undefined;
        return row?.tenant_id === where.tenant_id ? row : null;
      },
    );
    const dto = {
      studentIds: ['s1'],
      academicYearId: 'ay1',
      termId: 'term1',
      feeStructureIds: ['f1'],
      dueDate: '2026-07-31',
    };

    const results = await Promise.all([
      service.bulkGenerate(U, dto, 1_700_000_000_000),
      service.bulkGenerate(U, dto, 1_700_000_000_000),
    ]);

    expect(persisted.size).toBe(1);
    expect(results).toEqual([
      { created: 1, failed: 0, errors: [] },
      { created: 1, failed: 0, errors: [] },
    ]);
  });

  // FR-014 (BP-FEE-ITEM-AC-001) / US-19.2: a corrected fee price never
  // mutates an issued obligation; it is corrected by a credit or issued from
  // a new fee-policy version.
  it('refuses to re-price the original uncollected obligation when a fee price is corrected', async () => {
    prisma.fee_structures.findMany
      .mockResolvedValueOnce([fee('f1', 'Tuition', 8000)])
      .mockResolvedValueOnce([fee('f1', 'Tuition', 9000)]);
    prisma.invoices.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([
      {
        id: 'existing-bulk',
        tenant_id: T,
        currency: 'KES',
        subtotal: 8000,
        discount_amount: 0,
        total_amount: 8000,
        amount_paid: 0,
        status: 'pending',
        invoiceItems: [{ fee_structure_id: 'f1', amount: 8000 }],
      },
    ]);
    const dto = {
      studentIds: ['s1'],
      academicYearId: 'ay1',
      feeStructureIds: ['f1'],
      dueDate: '2026-07-31',
    };

    await service.bulkGenerate(U, dto, 1_700_000_000_000);
    const second = await service.bulkGenerate(U, dto, 1_700_000_000_001);

    expect(invoices.create).toHaveBeenCalledTimes(1);
    expect(second).toEqual({
      created: 0,
      failed: 1,
      errors: [
        {
          studentId: 's1',
          error:
            'An existing invoice is never re-priced in place; correct it with a credit or a new fee-policy version',
        },
      ],
    });
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
    expect(prisma.invoice_items.deleteMany).not.toHaveBeenCalled();
    expect(prisma.invoice_items.createMany).not.toHaveBeenCalled();
  });

  it('never rewrites operator-authored invoice lines when a bulk price changes', async () => {
    prisma.fee_structures.findMany.mockResolvedValueOnce([
      fee('f1', 'Tuition', 9000),
    ]);
    prisma.invoices.findMany.mockResolvedValueOnce([
      {
        id: 'mixed-obligation',
        currency: 'KES',
        subtotal: 13000,
        discount_amount: 0,
        total_amount: 13000,
        amount_paid: 0,
        status: 'pending',
        invoiceItems: [
          { fee_structure_id: 'f1', amount: 8000 },
          { fee_structure_id: null, amount: 5000 },
        ],
      },
    ]);

    const result = await service.bulkGenerate(
      U,
      {
        studentIds: ['s1'],
        academicYearId: 'ay1',
        feeStructureIds: ['f1'],
        dueDate: '2026-07-31',
      },
      1_700_000_000_001,
    );

    expect(result).toMatchObject({ created: 0, failed: 1 });
    expect(result.errors[0].error).toMatch(/never re-priced in place/);
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
    expect(prisma.invoice_items.deleteMany).not.toHaveBeenCalled();
    expect(prisma.invoice_items.createMany).not.toHaveBeenCalled();
  });

  it('does not rewrite or duplicate a bulk obligation after cash was collected', async () => {
    prisma.fee_structures.findMany.mockResolvedValueOnce([
      fee('f1', 'Tuition', 9000),
    ]);
    prisma.invoices.findMany.mockResolvedValueOnce([
      {
        id: 'part-paid',
        tenant_id: T,
        currency: 'KES',
        subtotal: 8000,
        discount_amount: 0,
        total_amount: 8000,
        amount_paid: 1000,
        status: 'partial',
        invoiceItems: [{ fee_structure_id: 'f1' }],
      },
    ]);

    const result = await service.bulkGenerate(
      U,
      {
        studentIds: ['s1'],
        academicYearId: 'ay1',
        feeStructureIds: ['f1'],
        dueDate: '2026-07-31',
      },
      1_700_000_000_001,
    );

    expect(result).toMatchObject({ created: 0, failed: 1 });
    // FR-014: collected cash never lets the obligation be re-priced in place.
    expect(result.errors[0].error).toMatch(
      /never re-priced in place; correct it with a credit/,
    );
    expect(invoices.create).not.toHaveBeenCalled();
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('treats an unchanged logical bulk obligation as a no-write replay', async () => {
    prisma.fee_structures.findMany.mockResolvedValueOnce([
      fee('f1', 'Tuition', 9000),
    ]);
    prisma.invoices.findMany.mockResolvedValueOnce([
      {
        id: 'same-bulk',
        tenant_id: T,
        currency: 'KES',
        subtotal: 9000,
        discount_amount: 0,
        total_amount: 9000,
        amount_paid: 0,
        status: 'pending',
        invoiceItems: [{ fee_structure_id: 'f1', amount: 9000 }],
      },
    ]);

    await expect(
      service.bulkGenerate(
        U,
        {
          studentIds: ['s1'],
          academicYearId: 'ay1',
          feeStructureIds: ['f1'],
          dueDate: '2026-07-31',
        },
        1_700_000_000_001,
      ),
    ).resolves.toEqual({ created: 1, failed: 0, errors: [] });
    expect(invoices.create).not.toHaveBeenCalled();
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
    expect(prisma.invoice_items.deleteMany).not.toHaveBeenCalled();
  });

  it('reports a cancelled keyed row as failed instead of created', async () => {
    prisma.fee_structures.findMany.mockResolvedValueOnce([
      fee('f1', 'Tuition', 8000),
    ]);
    invoices.create.mockResolvedValueOnce({ id: 'old', status: 'cancelled' });

    const result = await service.bulkGenerate(
      U,
      {
        studentIds: ['s1'],
        academicYearId: 'ay1',
        feeStructureIds: ['f1'],
        dueDate: '2026-07-31',
      },
      1_700_000_000_000,
    );

    expect(result.created).toBe(0);
    expect(result.failed).toBe(1);
  });

  it('rejects a partial live-fee result before billing any student', async () => {
    prisma.fee_structures.findMany.mockResolvedValueOnce([
      fee('f1', 'Tuition', 8000),
    ]);
    await expect(
      service.bulkGenerate(
        U,
        {
          studentIds: ['s1'],
          academicYearId: 'ay1',
          // f2 is retired/missing. A subset result must reject the complete
          // request; silently billing only f1 undercharges the whole cohort.
          feeStructureIds: ['f1', 'f2'],
          dueDate: '2026-07-31',
        },
        1_700_000_000_000,
      ),
    ).rejects.toThrow('Every selected fee must be active');
    // The fee-structure read must filter is_active=true AND deleted_at=null,
    // matching every other fee-structure reader (soft-delete sets is_active
    // false) so students are never billed for a retired fee.
    const where = prisma.fee_structures.findMany.mock.calls.at(-1)[0].where;
    expect(where).toMatchObject({
      id: { in: ['f1', 'f2'] },
      tenant_id: T,
      is_active: true,
      deleted_at: null,
    });
    expect(invoices.create).not.toHaveBeenCalled();
  });

  it('rejects a cross-school student before any cohort invoice is written', async () => {
    prisma.fee_structures.findMany.mockResolvedValueOnce([
      fee('f1', 'Tuition', 8000),
    ]);
    prisma.students.findMany.mockResolvedValueOnce([
      { id: 'student-b', organization_id: 'school-b' },
    ]);

    await expect(
      service.bulkGenerate(
        U,
        {
          studentIds: ['student-b'],
          academicYearId: 'ay1',
          feeStructureIds: ['f1'],
          dueDate: '2026-07-31',
        },
        1_700_000_000_000,
        [{ role: 'admin', organization_id: 'school-a' }],
      ),
    ).rejects.toThrow(/school/i);
    expect(invoices.create).not.toHaveBeenCalled();
    expect(prisma.invoices.findMany).not.toHaveBeenCalled();
  });

  it('rejects a term or fee outside the selected academic year before writes', async () => {
    frequency = 'per_term';
    prisma.terms.findFirst.mockResolvedValueOnce(null);
    prisma.fee_structures.findMany.mockResolvedValueOnce([
      fee('f1', 'Tuition', 8000),
    ]);

    await expect(
      service.bulkGenerate(
        U,
        {
          studentIds: ['s1'],
          academicYearId: 'ay1',
          termId: 'term-from-another-year',
          feeStructureIds: ['f1'],
          dueDate: '2026-07-31',
        },
        1_700_000_000_000,
      ),
    ).rejects.toThrow('Term does not belong');
    expect(invoices.create).not.toHaveBeenCalled();

    prisma.terms.findFirst.mockResolvedValueOnce({ id: 'term1' });
    prisma.fee_structures.findMany.mockResolvedValueOnce([
      {
        ...fee('f1', 'Tuition', 8000),
        academic_year_id: 'ay2',
      },
    ]);
    await expect(
      service.bulkGenerate(
        U,
        {
          studentIds: ['s1'],
          academicYearId: 'ay1',
          termId: 'term1',
          feeStructureIds: ['f1'],
          dueDate: '2026-07-31',
        },
        1_700_000_000_001,
      ),
    ).rejects.toThrow('Every selected fee');
    expect(invoices.create).not.toHaveBeenCalled();
  });

  it('refuses to amend an existing invoice in another currency', async () => {
    prisma.fee_structures.findMany.mockResolvedValueOnce([
      fee('f1', 'Tuition', 8000),
    ]);
    prisma.invoices.findMany.mockResolvedValueOnce([
      {
        id: 'usd-invoice',
        subtotal: '8000.00',
        discount_amount: '0.00',
        total_amount: '8000.00',
        amount_paid: '0.00',
        status: 'pending',
        currency: 'USD',
        invoiceItems: [{ fee_structure_id: 'f1', amount: '8000.00' }],
      },
    ]);

    const result = await service.bulkGenerate(
      U,
      {
        studentIds: ['s1'],
        academicYearId: 'ay1',
        feeStructureIds: ['f1'],
        dueDate: '2026-07-31',
      },
      1_700_000_000_000,
    );
    expect(result).toMatchObject({ created: 0, failed: 1 });
    // FR-009: another or a missing currency is refused, never assumed.
    expect(result.errors[0].error).toMatch(/another or no currency/i);
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
    expect(invoices.create).not.toHaveBeenCalled();
  });

  it('issues an exact draft obligation without rewriting its line items', async () => {
    prisma.fee_structures.findMany.mockResolvedValueOnce([
      fee('f1', 'Tuition', 8000),
    ]);
    prisma.invoices.findMany.mockResolvedValueOnce([
      {
        id: 'draft-invoice',
        subtotal: '8000.00',
        discount_amount: '0.00',
        total_amount: '8000.00',
        amount_paid: '0.00',
        status: 'draft',
        currency: 'KES',
        invoiceItems: [{ fee_structure_id: 'f1', amount: '8000.00' }],
      },
    ]);

    await expect(
      service.bulkGenerate(
        U,
        {
          studentIds: ['s1'],
          academicYearId: 'ay1',
          feeStructureIds: ['f1'],
          dueDate: '2026-07-31',
        },
        1_700_000_000_000,
      ),
    ).resolves.toEqual({ created: 1, failed: 0, errors: [] });
    expect(prisma.invoices.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'draft-invoice',
          status: 'draft',
        }),
        data: expect.objectContaining({ status: 'pending' }),
      }),
    );
    expect(prisma.invoice_items.deleteMany).not.toHaveBeenCalled();
    expect(invoices.create).not.toHaveBeenCalled();
    // FR-004: issuing the draft writes its audit fact in the same transaction.
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('bulkGenerate counts failures without aborting', async () => {
    prisma.fee_structures.findMany.mockResolvedValueOnce([
      fee('f1', 'Tuition', 8000),
    ]);
    invoices.create
      .mockResolvedValueOnce({ id: 'ok' })
      .mockRejectedValueOnce(new Error('dup'));
    const res = await service.bulkGenerate(
      U,
      {
        studentIds: ['s1', 's2'],
        academicYearId: 'ay1',
        feeStructureIds: ['f1'],
        dueDate: '2026-07-31',
      },
      1_700_000_000_000,
    );
    expect(res).toEqual({
      created: 1,
      failed: 1,
      errors: [{ studentId: 's2', error: 'Row 2 could not be imported' }],
    });
  });

  it('exportInvoices omits the date filter and blanks a missing student', async () => {
    prisma.invoices.findMany.mockResolvedValueOnce([
      {
        invoice_number: 'INV2',
        total_amount: null,
        amount_paid: null,
        currency: 'KES',
        status: 'draft',
        issue_date: null,
        due_date: null,
        students: null,
      },
    ]);
    const res = await service.exportInvoices(U);
    expect(res[0]).toMatchObject({
      student_name: '',
      admission_number: '',
      total_amount: '0.00',
      amount_paid: '0.00',
      balance: '0.00',
    });
    const where = prisma.invoices.findMany.mock.calls.at(-1)[0].where;
    expect(where).not.toHaveProperty('issue_date');
  });

  it('exportInvoices refuses a row that has no currency', async () => {
    prisma.invoices.findMany.mockResolvedValueOnce([
      {
        invoice_number: 'INV-X',
        total_amount: '1.00',
        amount_paid: '0.00',
        currency: null,
        status: 'draft',
        students: null,
      },
    ]);
    await expect(service.exportInvoices(U)).rejects.toThrow(
      /INV-X has no authoritative currency/,
    );
  });

  it('exportInvoices rejects an invalid calendar key before Prisma', async () => {
    await expect(
      service.exportInvoices(U, 'notadate', '2026-12-31'),
    ).rejects.toThrow('Dates must use valid YYYY-MM-DD keys');
    expect(prisma.invoices.findMany).not.toHaveBeenCalled();
  });

  it('exportInvoices rejects a reversed calendar range', async () => {
    await expect(
      service.exportInvoices(U, '2026-12-31', '2026-01-01'),
    ).rejects.toThrow('Start date must be before or equal to end date');
    expect(prisma.invoices.findMany).not.toHaveBeenCalled();
  });

  it('exportInvoices applies only the lower bound when toDate is omitted', async () => {
    prisma.invoices.findMany.mockResolvedValueOnce([]);
    await service.exportInvoices(U, '2026-03-01');
    const where = prisma.invoices.findMany.mock.calls.at(-1)[0].where;
    expect(where.issue_date.gte).toBeInstanceOf(Date);
    expect(where.issue_date.lte).toBeUndefined();
  });

  it('exports every matching row beyond the old 5,000-row truncation', async () => {
    const rows = Array.from({ length: 5001 }, (_, index) => ({
      id: `invoice-${String(index).padStart(5, '0')}`,
      invoice_number: `INV-${index}`,
      currency: 'USD',
      total_amount: '0.30',
      amount_paid: '0.20',
      status: 'partial',
      issue_date: new Date('2026-01-01T00:00:00.000Z'),
      due_date: null,
      created_at: null,
      students: null,
      terms: null,
    }));
    prisma.invoices.findMany.mockImplementation(
      ({ cursor, skip = 0, take }) => {
        const boundary = cursor
          ? rows.findIndex((row) => row.id === cursor.id) + skip
          : 0;
        return Promise.resolve(rows.slice(boundary, boundary + take));
      },
    );

    const result = await service.exportInvoices(U);

    expect(result).toHaveLength(5001);
    expect(result.at(-1)).toMatchObject({
      invoice_number: 'INV-5000',
      total_amount: '0.30',
      amount_paid: '0.20',
      balance: '0.10',
    });
    expect(prisma.invoices.findMany).toHaveBeenCalledTimes(11);
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 30_000,
    });
  });

  it('bulkGenerate stringifies a non-Error rejection', async () => {
    prisma.fee_structures.findMany.mockResolvedValueOnce([
      fee('f1', 'Tuition', 8000),
    ]);
    invoices.create.mockRejectedValueOnce('boom');
    const res = await service.bulkGenerate(
      U,
      {
        studentIds: ['s1'],
        academicYearId: 'ay1',
        feeStructureIds: ['f1'],
        dueDate: '2026-07-31',
      },
      1_700_000_000_000,
    );
    expect(res).toEqual({
      created: 0,
      failed: 1,
      errors: [{ studentId: 's1', error: 'Row 1 could not be imported' }],
    });
  });

  it('degrades / guards without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.getPdfData(U, 'inv-1')).toBeNull();
    expect(await service.exportInvoices(U)).toEqual([]);
    await expect(
      service.bulkGenerate(
        U,
        {
          studentIds: ['s1'],
          academicYearId: 'ay1',
          feeStructureIds: ['f1'],
          dueDate: '2026-07-31',
        },
        1,
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
