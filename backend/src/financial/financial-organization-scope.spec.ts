import { ForbiddenException } from '@nestjs/common';
import { FinancialFeesService } from './financial-fees.service';
import { FinancialPaymentsService } from './financial-payments.service';
import { feeStatsForTenant } from './financial-fee-stats.helper';
import { buildInvoiceCreateData } from './invoice-create.helper';

const SCHOOL_A = {
  tenantWide: false,
  organizationIds: ['school-a'],
} as const;

const invoiceScopePredicate = {
  AND: [
    {
      OR: [
        { organization_id: { in: ['school-a'] } },
        {
          organization_id: null,
          students: {
            is: { organization_id: { in: ['school-a'] } },
          },
        },
      ],
    },
  ],
};

describe('legacy /financial organization scope', () => {
  it('filters invoice, payment, and fee-structure lists to the caller school', async () => {
    const prisma: any = {
      invoices: { findMany: jest.fn().mockResolvedValue([]) },
      payments: { findMany: jest.fn().mockResolvedValue([]) },
      fee_structures: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const fees = new FinancialFeesService(prisma);
    const payments = new FinancialPaymentsService(prisma);

    await fees.findAllInvoices('tenant-1', {}, undefined, SCHOOL_A);
    expect(prisma.invoices.findMany.mock.calls[0][0].where).toMatchObject(
      invoiceScopePredicate,
    );

    await payments.findAllPayments('tenant-1', {}, SCHOOL_A);
    expect(prisma.payments.findMany.mock.calls[0][0].where).toMatchObject(
      invoiceScopePredicate,
    );

    await fees.findAllFeeStructures('tenant-1', SCHOOL_A);
    expect(prisma.fee_structures.findMany.mock.calls[0][0].where).toMatchObject(
      {
        AND: [
          {
            OR: [
              { organization_id: { in: ['school-a'] } },
              { organization_id: null },
            ],
          },
        ],
      },
    );
  });

  it('rejects a school-A invoice writer targeting a school-B student', async () => {
    const prisma: any = {
      students: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'student-b',
          organization_id: 'school-b',
        }),
      },
      academic_years: { findFirst: jest.fn() },
    };
    await expect(
      buildInvoiceCreateData(
        prisma,
        'tenant-1',
        'bursar-a',
        { student_id: 'student-b', amount: '100.00' },
        SCHOOL_A,
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.academic_years.findFirst).not.toHaveBeenCalled();
  });

  it('persists the authoritative student school on a same-school invoice', async () => {
    const prisma: any = {
      students: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'student-a',
          organization_id: 'school-a',
        }),
      },
      academic_years: {
        findFirst: jest.fn().mockResolvedValue({ id: 'year-1' }),
      },
      tenants: {
        findUnique: jest.fn(
          ({ select }: { select: Record<string, boolean> }) =>
            select.currency
              ? Promise.resolve({ currency: 'KES' })
              : Promise.resolve({ timezone: 'Africa/Nairobi' }),
        ),
      },
      fee_structures: { findFirst: jest.fn() },
    };
    const data = await buildInvoiceCreateData(
      prisma,
      'tenant-1',
      'bursar-a',
      { student_id: 'student-a', amount: '100.00' },
      SCHOOL_A,
    );
    expect(data.organization_id).toBe('school-a');
  });

  it('rejects a foreign-school payment target before creating a payment row', async () => {
    const tx = {
      invoices: { findFirst: jest.fn().mockResolvedValue(null) },
      payments: { create: jest.fn(), findFirst: jest.fn() },
    };
    const prisma: any = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({
          timezone: 'Africa/Nairobi',
          currency: 'KES',
        }),
      },
      $transaction: jest.fn((callback: (client: unknown) => unknown) =>
        callback(tx),
      ),
    };
    const payments = new FinancialPaymentsService(prisma);
    await expect(
      payments.recordPayment(
        'tenant-1',
        'bursar-a',
        {
          invoice_id: 'invoice-b',
          amount: '10.00',
          payment_method: 'cash',
          payment_date: '2026-08-25',
        },
        SCHOOL_A,
      ),
    ).rejects.toThrow('Invoice not found');
    expect(tx.invoices.findFirst.mock.calls[0][0].where).toMatchObject(
      invoiceScopePredicate,
    );
    expect(tx.payments.create).not.toHaveBeenCalled();
  });

  it('scopes tenant financial aggregates to the caller school', async () => {
    const prisma: any = {
      tenants: { findUnique: jest.fn().mockResolvedValue({ currency: 'KES' }) },
      invoices: {
        aggregate: jest.fn().mockResolvedValue({
          _sum: { total_amount: null, amount_paid: null },
        }),
        groupBy: jest.fn().mockResolvedValue([]),
      },
    };
    await feeStatsForTenant(prisma, 'tenant-1', SCHOOL_A);
    for (const call of prisma.invoices.aggregate.mock.calls) {
      expect(call[0].where).toMatchObject(invoiceScopePredicate);
    }
    expect(prisma.invoices.groupBy.mock.calls[0][0].where).toMatchObject(
      invoiceScopePredicate,
    );
  });
});
