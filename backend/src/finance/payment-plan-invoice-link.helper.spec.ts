import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { resolvePlanInvoiceId } from './payment-plan-invoice-link.helper';

/**
 * payment_plans.invoice_id was never written by any code path, so the
 * settlement helper's `if (plan.invoice_id) creditRequired(...)` branch was
 * dead: a family could pay every installment of a plan and still owe the full
 * invoice, because each settlement wrote a payments row and nothing else.
 *
 * These pin both halves — that the link is actually persisted, and that it
 * cannot be pointed at somebody else's invoice.
 */
describe('resolvePlanInvoiceId', () => {
  const TENANT = 'tenant-1';
  const STUDENT = 'student-1';
  const INVOICE = 'invoice-1';

  const CURRENCY = 'KES';
  const PLAN_TOTAL = '100.00';

  const txWith = (invoice: Record<string, unknown> | null) => {
    const row = invoice
      ? {
          status: 'pending',
          total_amount: '100.00',
          amount_paid: '0.00',
          students: { organization_id: 'school-1' },
          ...invoice,
        }
      : null;
    return {
      $queryRaw: jest.fn().mockImplementation((query) => {
        const sql = query.strings.join(' ');
        if (sql.includes('locked_invoice AS MATERIALIZED')) {
          return row ? [{ invoices: 1n }] : [{ invoices: 0n }];
        }
        return [
          {
            poisoned_invoice_relation: false,
            poisoned_payment_relation: false,
          },
        ];
      }),
      invoices: { findFirst: jest.fn().mockResolvedValue(row) },
      ledger_allocations: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
      },
      ledger_adjustments: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
      },
      finance_waivers: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
      },
      aid_credits: { groupBy: jest.fn().mockResolvedValue([]) },
    } as unknown as Prisma.TransactionClient;
  };

  it('returns null when the plan is a standalone arrangement', async () => {
    const tx = txWith(null);
    await expect(
      resolvePlanInvoiceId(
        tx,
        TENANT,
        STUDENT,
        undefined,
        CURRENCY,
        PLAN_TOTAL,
      ),
    ).resolves.toBeNull();
    // No id supplied means no lookup at all.
    expect(tx.invoices.findFirst).not.toHaveBeenCalled();
  });

  it('returns the id when the invoice belongs to this tenant and student', async () => {
    const tx = txWith({ id: INVOICE, currency: CURRENCY });
    await expect(
      resolvePlanInvoiceId(tx, TENANT, STUDENT, INVOICE, CURRENCY, PLAN_TOTAL),
    ).resolves.toBe(INVOICE);
  });

  it('scopes the lookup by tenant AND student, and excludes soft-deleted invoices', async () => {
    // Prisma runs as service_role and bypasses RLS, so this WHERE is the only
    // thing stopping a caller linking their plan to another family's invoice
    // and crediting it down by settling their own installments.
    const tx = txWith({ id: INVOICE, currency: CURRENCY });
    await resolvePlanInvoiceId(
      tx,
      TENANT,
      STUDENT,
      INVOICE,
      CURRENCY,
      PLAN_TOTAL,
    );

    expect(tx.invoices.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: INVOICE,
        tenant_id: TENANT,
        student_id: STUDENT,
        deleted_at: null,
      }),
      select: {
        id: true,
        currency: true,
        status: true,
        total_amount: true,
        amount_paid: true,
        students: { select: { organization_id: true } },
      },
    });
  });

  it('REGRESSION: refuses an invoice that is not this student’s', async () => {
    const tx = txWith(null);
    await expect(
      resolvePlanInvoiceId(
        tx,
        TENANT,
        STUDENT,
        'someone-elses-invoice',
        CURRENCY,
        PLAN_TOTAL,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('fails closed when a locked invoice disappears before the scoped lookup', async () => {
    const tx = txWith({ id: INVOICE, currency: CURRENCY });
    (tx.invoices.findFirst as jest.Mock).mockResolvedValueOnce(null);

    await expect(
      resolvePlanInvoiceId(tx, TENANT, STUDENT, INVOICE, CURRENCY, PLAN_TOTAL),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects a malformed active-plan reservation instead of inventing availability', async () => {
    const tx = txWith({ id: INVOICE, currency: CURRENCY });
    (tx.$queryRaw as jest.Mock)
      .mockResolvedValueOnce([{ invoices: 1n }])
      .mockResolvedValueOnce([
        { poisoned_invoice_relation: false, poisoned_payment_relation: false },
      ])
      .mockResolvedValueOnce([{ reserved: 'not-money' }]);

    await expect(
      resolvePlanInvoiceId(tx, TENANT, STUDENT, INVOICE, CURRENCY, PLAN_TOTAL),
    ).rejects.toThrow('reservation contains malformed money');
  });

  it('fails closed on a deep same-tenant relation mismatch before deriving balance', async () => {
    const tx = txWith({ id: INVOICE, currency: CURRENCY });
    (tx.$queryRaw as jest.Mock)
      .mockResolvedValueOnce([{ invoices: 1n }])
      .mockResolvedValueOnce([
        {
          poisoned_invoice_relation: true,
          poisoned_payment_relation: false,
        },
      ]);

    await expect(
      resolvePlanInvoiceId(tx, TENANT, STUDENT, INVOICE, CURRENCY, PLAN_TOTAL),
    ).rejects.toThrow(/relation ownership could not be established/);
    expect(tx.invoices.findFirst).not.toHaveBeenCalled();
  });

  it('REGRESSION: refuses an invoice whose currency differs from the plan', async () => {
    // The settlement path compares these two and throws. Accepting the link
    // here would create a plan plus every installment, and then fail
    // identically on every settlement attempt — a permanently stranded plan
    // instead of a rejected request.
    const tx = txWith({ id: INVOICE, currency: 'USD' });
    await expect(
      resolvePlanInvoiceId(tx, TENANT, STUDENT, INVOICE, 'KES', PLAN_TOTAL),
    ).rejects.toThrow(/does not match invoice/);
  });

  it('compares currency case-insensitively rather than rejecting kes vs KES', async () => {
    const tx = txWith({ id: INVOICE, currency: 'kes' });
    await expect(
      resolvePlanInvoiceId(tx, TENANT, STUDENT, INVOICE, 'KES', PLAN_TOTAL),
    ).resolves.toBe(INVOICE);
  });

  it('FR-009: refuses a null invoice currency instead of reading it as KES', async () => {
    const tx = txWith({ id: INVOICE, currency: null });
    await expect(
      resolvePlanInvoiceId(tx, TENANT, STUDENT, INVOICE, 'KES', PLAN_TOTAL),
    ).rejects.toMatchObject({
      code: 'FINANCE.CURRENCY.UNRESOLVED',
      status: 422,
    });
  });

  it('rejects a positive plan linked to a zero-total invoice', async () => {
    const tx = txWith({
      id: INVOICE,
      currency: CURRENCY,
      total_amount: '0.00',
    });
    await expect(
      resolvePlanInvoiceId(tx, TENANT, STUDENT, INVOICE, CURRENCY, PLAN_TOTAL),
    ).rejects.toThrow(/outstanding balance 0\.00/);
  });

  it('rejects a plan larger than the exact remaining invoice obligation', async () => {
    const tx = txWith({
      id: INVOICE,
      currency: CURRENCY,
      total_amount: '100.00',
      amount_paid: '40.00',
    });
    await expect(
      resolvePlanInvoiceId(tx, TENANT, STUDENT, INVOICE, CURRENCY, '60.01'),
    ).rejects.toThrow(/no greater than/);
  });
});
