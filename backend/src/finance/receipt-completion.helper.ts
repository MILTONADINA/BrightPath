import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { creditLockedRequired } from './required-invoice-credit.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { paymentOrganizationWhere } from './finance-organization-scope.helper';
import { assertReceiptVerificationMethod } from './payment-provenance-guard';
import {
  lockAndAssertInvoiceRelations,
  lockAndAssertPaymentRelations,
} from './finance-exact-relation-guard.helper';

const COMPLETABLE_RECEIPT_STATES = ['pending', 'verified'] as const;

/** Claim one intake-state receipt and credit its linked invoice exactly once. */
export async function completeReceipt(
  tx: Prisma.TransactionClient,
  tenantId: string,
  receiptId: string,
  notesPatch: { notes?: string },
  actorScope?: ActorOrganizationScope,
): Promise<{ changed: boolean; previousStatus: string | null }> {
  await lockAndAssertPaymentRelations(tx, {
    tenantId,
    paymentId: receiptId,
    context: 'Receipt completion',
    actorScope,
  });
  const receipt = await tx.payments.findFirst({
    where: {
      id: receiptId,
      tenant_id: tenantId,
      deleted_at: null,
      ...paymentOrganizationWhere(actorScope, tenantId),
    },
    select: {
      status: true,
      invoice_id: true,
      amount: true,
      payment_method: true,
    },
  });
  if (!receipt) throw new NotFoundException('Receipt not found');
  assertReceiptVerificationMethod(receipt.payment_method);
  if (receipt.status === 'completed') {
    return { changed: false, previousStatus: receipt.status };
  }
  if (
    !COMPLETABLE_RECEIPT_STATES.includes(
      receipt.status as (typeof COMPLETABLE_RECEIPT_STATES)[number],
    )
  ) {
    throw new ConflictException(
      `Receipt in ${receipt.status ?? 'unknown'} status cannot be completed`,
    );
  }
  const invoiceLock = receipt.invoice_id
    ? await lockAndAssertInvoiceRelations(tx, {
        tenantId,
        invoiceId: receipt.invoice_id,
        context: 'Receipt completion invoice',
        actorScope,
      })
    : null;

  const claimed = await tx.payments.updateMany({
    where: {
      id: receiptId,
      tenant_id: tenantId,
      deleted_at: null,
      status: receipt.status ?? undefined,
      ...paymentOrganizationWhere(actorScope, tenantId),
    },
    data: { status: 'completed', ...notesPatch, updated_at: new Date() },
  });
  if (claimed.count === 0) {
    const current = await tx.payments.findFirst({
      where: { id: receiptId, tenant_id: tenantId, deleted_at: null },
      select: { status: true },
    });
    if (current?.status === 'completed') {
      return { changed: false, previousStatus: receipt.status };
    }
    throw new ConflictException(
      `Receipt changed to ${current?.status ?? 'unavailable'} while completing`,
    );
  }
  if (invoiceLock) {
    await creditLockedRequired(tx, invoiceLock, receipt.amount);
  }
  await lockAndAssertPaymentRelations(tx, {
    tenantId,
    paymentId: receiptId,
    context: 'Receipt completion final state',
    actorScope,
  });
  if (invoiceLock) {
    await lockAndAssertInvoiceRelations(tx, {
      tenantId,
      invoiceId: invoiceLock.invoiceId,
      context: 'Receipt completion invoice final state',
      actorScope,
    });
  }
  return { changed: true, previousStatus: receipt.status };
}
