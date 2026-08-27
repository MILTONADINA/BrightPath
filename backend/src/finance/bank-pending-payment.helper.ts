import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  lockAndAssertInvoiceRelations,
  lockAndAssertPaymentRelations,
} from './finance-exact-relation-guard.helper';
import { isValidChargeAmount } from './finance-gateway-invoice.helper';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import { currentPaymentDateForWrite } from './payment-date-guard';

/** Re-derive the obligation and persist the local-only bank intent under one lock. */
export async function createBankPendingPayment(
  prisma: PrismaService | Prisma.TransactionClient,
  args: {
    tenantId: string;
    invoiceId: string;
    amount: Prisma.Decimal.Value;
    description?: string;
  },
): Promise<string> {
  const paymentDate = await currentPaymentDateForWrite(
    prisma as PrismaService,
    args.tenantId,
  );
  const create = async (tx: Prisma.TransactionClient) => {
    await lockAndAssertInvoiceRelations(tx, {
      tenantId: args.tenantId,
      invoiceId: args.invoiceId,
      context: 'Bank initiation invoice',
    });
    const invoice = await tx.invoices.findFirst({
      where: {
        id: args.invoiceId,
        tenant_id: args.tenantId,
        deleted_at: null,
      },
      select: {
        student_id: true,
        organization_id: true,
        total_amount: true,
        amount_paid: true,
        status: true,
        currency: true,
      },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    const balance = new Prisma.Decimal(invoice.total_amount ?? 0).minus(
      invoice.amount_paid ?? 0,
    );
    if (
      !OUTSTANDING_INVOICE_STATUSES.some(
        (status) => status === invoice.status,
      ) ||
      !isValidChargeAmount(args.amount, balance)
    ) {
      throw new BadRequestException('Invalid amount for invoice balance');
    }
    const reference = `BANK-${randomUUID()}`;
    const created = await tx.payments.create({
      data: {
        tenant_id: args.tenantId,
        invoice_id: args.invoiceId,
        student_id: invoice.student_id,
        organization_id: invoice.organization_id,
        amount: args.amount,
        currency: (invoice.currency || 'KES').toUpperCase(),
        payment_method: 'bank_transfer',
        payment_reference: reference,
        receipt_number: reference,
        payment_date: paymentDate,
        status: 'pending',
        ...(args.description ? { notes: args.description } : {}),
      },
      select: { id: true },
    });
    await lockAndAssertPaymentRelations(tx, {
      tenantId: args.tenantId,
      paymentId: created.id,
      context: 'Created bank payment intent',
    });
    return created.id;
  };
  return '$transaction' in prisma
    ? prisma.$transaction(create)
    : create(prisma);
}
