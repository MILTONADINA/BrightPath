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

  const txWith = (invoice: unknown) =>
    ({
      invoices: { findFirst: jest.fn().mockResolvedValue(invoice) },
    }) as unknown as Prisma.TransactionClient;

  it('returns null when the plan is a standalone arrangement', async () => {
    const tx = txWith(null);
    await expect(
      resolvePlanInvoiceId(tx, TENANT, STUDENT, undefined),
    ).resolves.toBeNull();
    // No id supplied means no lookup at all.
    expect(tx.invoices.findFirst).not.toHaveBeenCalled();
  });

  it('returns the id when the invoice belongs to this tenant and student', async () => {
    const tx = txWith({ id: INVOICE });
    await expect(
      resolvePlanInvoiceId(tx, TENANT, STUDENT, INVOICE),
    ).resolves.toBe(INVOICE);
  });

  it('scopes the lookup by tenant AND student, and excludes soft-deleted invoices', async () => {
    // Prisma runs as service_role and bypasses RLS, so this WHERE is the only
    // thing stopping a caller linking their plan to another family's invoice
    // and crediting it down by settling their own installments.
    const tx = txWith({ id: INVOICE });
    await resolvePlanInvoiceId(tx, TENANT, STUDENT, INVOICE);

    expect(tx.invoices.findFirst).toHaveBeenCalledWith({
      where: {
        id: INVOICE,
        tenant_id: TENANT,
        student_id: STUDENT,
        deleted_at: null,
      },
      select: { id: true },
    });
  });

  it('REGRESSION: refuses an invoice that is not this student’s', async () => {
    const tx = txWith(null);
    await expect(
      resolvePlanInvoiceId(tx, TENANT, STUDENT, 'someone-elses-invoice'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
