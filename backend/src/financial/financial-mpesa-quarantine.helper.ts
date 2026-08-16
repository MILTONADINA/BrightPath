import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { creditInvoice } from '../finance/credit-invoice';
import { assertMpesaInvoiceCanSettle } from './financial-mpesa-settlement.guard';

type PendingMpesaPayment = {
  id: string;
  invoice_id: string | null;
  metadata: unknown;
  currency?: string | null;
  amount?: Prisma.Decimal | number | string | null;
};

/** Atomically flip the payment and, when applicable, credit its invoice. */
export async function settleQueriedMpesaPayment(
  prisma: PrismaService,
  tenantId: string,
  payment: PendingMpesaPayment,
  newStatus: string,
  darajaResult: string,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const flip = await tx.payments.updateMany({
      where: {
        id: payment.id,
        tenant_id: tenantId,
        status: 'pending',
        deleted_at: null,
      },
      data: {
        status: newStatus,
        notes: `Daraja result: ${darajaResult}`,
        updated_at: new Date(),
      },
    });
    if (flip.count === 0) return false;
    if (newStatus === 'completed' && payment.invoice_id) {
      const invoice = await tx.invoices.findFirst({
        where: { id: payment.invoice_id, tenant_id: tenantId },
        select: { id: true, status: true, currency: true },
      });
      assertMpesaInvoiceCanSettle(
        invoice,
        payment.currency ?? null,
        payment.invoice_id,
      );
      const credited = await creditInvoice(
        tx,
        tenantId,
        invoice.id,
        payment.amount,
      );
      if (credited === null) {
        throw new ConflictException(
          `Invoice ${invoice.id} changed while the M-Pesa payment was completing`,
        );
      }
    }
    return true;
  });
}

/** Persist provider-confirmed cash that cannot be applied to its old invoice. */
export async function quarantineProviderConfirmedMpesa(
  prisma: PrismaService,
  tenantId: string,
  payment: PendingMpesaPayment,
  darajaResult: string,
  settlementError: unknown,
): Promise<Date | null> {
  const now = new Date();
  const priorMetadata =
    payment.metadata &&
    typeof payment.metadata === 'object' &&
    !Array.isArray(payment.metadata)
      ? payment.metadata
      : {};
  const quarantined = await prisma.payments.updateMany({
    where: {
      id: payment.id,
      tenant_id: tenantId,
      status: 'pending',
      invoice_id: payment.invoice_id,
      deleted_at: null,
    },
    data: {
      status: 'completed',
      invoice_id: null,
      notes: `Daraja result: ${darajaResult}`,
      updated_at: now,
      metadata: {
        ...priorMetadata,
        needs_review: true,
        provider_confirmed: true,
        original_invoice_id: payment.invoice_id,
        review_reason: (settlementError as Error).message,
        resolved_by: 'status_query',
        resolved_at: now.toISOString(),
      },
    },
  });
  return quarantined.count === 1 ? now : null;
}
