import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * Resolve the invoice a payment plan will settle, or null when the plan is a
 * standalone arrangement.
 *
 * payment_plans.invoice_id has always existed, and
 * payment-installment-settlement.helper.ts has always had a
 * `if (plan.invoice_id) creditRequired(...)` branch — but nothing ever WROTE
 * the column, so that branch was unreachable: settling an installment recorded
 * a payments ledger row while the invoice balance never moved. A family could
 * pay every installment of a plan and still be chased for the full invoice.
 *
 * The tenant AND student check is the security half. Prisma connects as
 * service_role and bypasses RLS, so an unvalidated id would let a caller link
 * their plan to another family's invoice and then credit it down by settling
 * their own installments.
 */
export async function resolvePlanInvoiceId(
  tx: Prisma.TransactionClient,
  tenantId: string,
  studentId: string,
  invoiceId: string | undefined,
  planCurrency: string,
): Promise<string | null> {
  if (!invoiceId) return null;

  const invoice = await tx.invoices.findFirst({
    where: {
      id: invoiceId,
      tenant_id: tenantId,
      student_id: studentId,
      deleted_at: null,
    },
    select: { id: true, currency: true },
  });
  if (!invoice) {
    throw new NotFoundException(
      `Invoice ${invoiceId} not found for this student`,
    );
  }

  // Reject the mismatch HERE, at link time, with a message the caller can act
  // on. The settlement path also compares these two currencies and throws, but
  // by then the plan and all its installments exist: every settlement attempt
  // would fail identically and the plan could never be closed. Refusing the
  // link is the difference between a rejected request and a stranded plan.
  const invoiceCurrency = (invoice.currency ?? 'KES').toUpperCase();
  const planned = planCurrency.toUpperCase();
  if (invoiceCurrency !== planned) {
    throw new BadRequestException(
      `Payment plan currency ${planned} does not match invoice ` +
        `${invoiceId} currency ${invoiceCurrency}; the plan could never be ` +
        `settled against it.`,
    );
  }

  return invoice.id;
}
