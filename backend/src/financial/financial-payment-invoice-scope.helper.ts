import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { setLockedInvoiceStatusFromCurrentPaid } from '../finance/credit-invoice';
import { invoiceOrganizationWhere } from '../finance/finance-organization-scope.helper';
import { TERMINAL_CREDIT_STATUSES } from '../finance/invoice-status';
import {
  lockAndAssertInvoiceRelations,
  type LockedInvoiceRelations,
} from '../finance/finance-exact-relation-guard.helper';

export interface RecordPaymentInvoice {
  amount_paid: unknown;
  total_amount: unknown;
  student_id: string;
  status: string | null;
  currency: string | null;
  organization_id: string | null;
  students: { organization_id: string } | null;
}

/** Resolve and validate the invoice before any payment row can be created. */
export async function resolveRecordPaymentInvoice(
  tx: Prisma.TransactionClient,
  tenantId: string,
  invoiceId: string | undefined,
  amount: Prisma.Decimal.Value,
  scope?: ActorOrganizationScope,
): Promise<{
  invoice: RecordPaymentInvoice | null;
  total: Prisma.Decimal;
  lockedInvoice: LockedInvoiceRelations | null;
}> {
  if (!invoiceId) {
    return {
      invoice: null,
      total: new Prisma.Decimal(0),
      lockedInvoice: null,
    };
  }
  const lockedInvoice = await lockAndAssertInvoiceRelations(tx, {
    tenantId,
    invoiceId,
    context: 'Legacy record-payment invoice',
    actorScope: scope,
  });
  const invoice = await tx.invoices.findFirst({
    where: {
      id: invoiceId,
      tenant_id: tenantId,
      deleted_at: null,
      ...invoiceOrganizationWhere(scope, tenantId),
    },
    select: {
      amount_paid: true,
      total_amount: true,
      student_id: true,
      status: true,
      currency: true,
      organization_id: true,
      students: { select: { organization_id: true } },
    },
  });
  if (!invoice) throw new BadRequestException('Invoice not found');
  if (
    invoice.status &&
    TERMINAL_CREDIT_STATUSES.includes(String(invoice.status).toLowerCase())
  ) {
    throw new BadRequestException(
      `Invoice is ${invoice.status} and cannot accept a payment`,
    );
  }
  const paymentAmount = new Prisma.Decimal(amount);
  const total = new Prisma.Decimal(invoice.total_amount ?? 0);
  if (paymentAmount.greaterThan(0) && total.lessThanOrEqualTo(0)) {
    throw new BadRequestException(
      'Invoice must have a positive total before accepting a payment',
    );
  }
  return { invoice, total, lockedInvoice };
}

/** Credit only the school-scoped invoice used for validation. */
export async function creditRecordPaymentInvoice(
  tx: Prisma.TransactionClient,
  args: {
    tenantId: string;
    invoiceId: string;
    amount: Prisma.Decimal.Value;
    total: Prisma.Decimal.Value;
    lockedInvoice: LockedInvoiceRelations;
  },
): Promise<void> {
  if (
    args.lockedInvoice.tx !== tx ||
    args.lockedInvoice.tenantId !== args.tenantId ||
    args.lockedInvoice.invoiceId !== args.invoiceId
  ) {
    throw new BadRequestException(
      'Record-payment invoice lock is not valid for this transaction',
    );
  }
  const amount = new Prisma.Decimal(args.amount);
  const total = new Prisma.Decimal(args.total);
  const incremented = await tx.invoices.updateMany({
    where: {
      id: args.invoiceId,
      tenant_id: args.tenantId,
      status: { notIn: TERMINAL_CREDIT_STATUSES },
      ...(total.greaterThan(0)
        ? {
            amount_paid: {
              lte: total.minus(amount),
            },
          }
        : {}),
      ...invoiceOrganizationWhere(args.lockedInvoice.actorScope, args.tenantId),
    },
    data: { amount_paid: { increment: amount } },
  });
  if (incremented.count !== 1) {
    throw new BadRequestException(
      `Payment amount (${amount.toFixed(2)}) exceeds outstanding balance`,
    );
  }
  // INV-MONEY-043: refuse above the shared headroom (aid, credits, waivers)
  // here, as a clean typed 400 inside the transaction, instead of leaving it
  // to the deferred database trigger to fail the whole request at COMMIT.
  await setLockedInvoiceStatusFromCurrentPaid(
    tx,
    args.tenantId,
    args.invoiceId,
    { enforceNoOverCredit: true },
  );
}
