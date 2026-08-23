import { bulkGenerateInvoices } from './bulk-invoice-generation.helper';

const dto = {
  studentIds: ['student-1'],
  feeStructureIds: ['fee-1'],
  academicYearId: 'year-1',
  termId: 'term-1',
  dueDate: '2026-09-01',
};

function prismaWith(overrides: Record<string, unknown> = {}) {
  return {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    fee_structures: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { id: 'fee-1', name: 'Tuition', amount: '300.00' },
        ]),
    },
    invoices: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn(),
    },
    ...overrides,
  } as never;
}

describe('bulkGenerateInvoices R122 contract', () => {
  it('preserves unaddressed manual lines while replacing selected fee lines', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const deleteMany = jest.fn().mockResolvedValue({ count: 1 });
    const createMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = prismaWith({
      invoices: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'invoice-1',
            total_amount: '250.00',
            amount_paid: '0.00',
            status: 'pending',
            invoiceItems: [
              { fee_structure_id: 'fee-1', amount: '200.00' },
              { fee_structure_id: null, amount: '50.00' },
            ],
          },
        ]),
      },
      $transaction: jest.fn(async (work) =>
        work({
          invoices: { updateMany },
          invoice_items: { deleteMany, createMany },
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
      warn: jest.fn(),
    });

    expect(result).toEqual({ created: 1, failed: 0, errors: [] });
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          subtotal: '350.00',
          total_amount: '350.00',
          balance: '350.00',
        }),
      }),
    );
    expect(deleteMany).toHaveBeenCalledWith({
      where: {
        invoice_id: 'invoice-1',
        tenant_id: 'tenant-1',
        fee_structure_id: { in: ['fee-1'] },
      },
    });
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
      warn: jest.fn(),
    });

    expect(result.created).toBe(1);
    expect(create).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({ issue_date: '2026-08-22' }),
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
            total_amount: '200.00',
            amount_paid: '0.00',
            status: 'pending',
            invoiceItems: [{ fee_structure_id: 'fee-1', amount: '200.00' }],
          },
        ]),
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
});
