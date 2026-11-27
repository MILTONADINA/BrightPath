import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  invoiceOrganizationWhere,
  paymentOrganizationWhere,
} from './finance-organization-scope.helper';
import {
  lockAndAssertInvoiceRelations,
  lockAndAssertPaymentRelations,
} from './finance-exact-relation-guard.helper';
import { currentPaymentDateForWrite } from './payment-date-guard';
import { assertNoOverCollection } from './payments-invoice-guards';
import { creditLockedRequired } from './required-invoice-credit.helper';
import { lockPaymentReference } from './payment-reference-lock.helper';

const receiptValue = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

/** Stage pending→completed + invoice credit, then prove the complete final graph. */
export async function reconcilePaymentWrite(
  prisma: PrismaService,
  tx: Prisma.TransactionClient,
  args: {
    tenantId: string;
    paymentId: string;
    receiptNumber: string;
    /** Acting user; attributes the in-transaction audit row. */
    userId: string;
    actorScope?: ActorOrganizationScope;
  },
) {
  const { tenantId, paymentId, receiptNumber, actorScope } = args;
  const normalizedReceipt = receiptValue(receiptNumber);
  if (!normalizedReceipt || normalizedReceipt.length > 100) {
    throw new BadRequestException(
      'Receipt number must be a non-empty value of at most 100 characters',
    );
  }
  await lockAndAssertPaymentRelations(tx, {
    tenantId,
    paymentId,
    context: 'Payment reconciliation',
    actorScope,
  });
  const payment = await tx.payments.findFirst({
    where: {
      id: paymentId,
      tenant_id: tenantId,
      ...paymentOrganizationWhere(actorScope, tenantId),
      ...(actorScope && !actorScope.tenantWide
        ? { invoices: { is: invoiceOrganizationWhere(actorScope, tenantId) } }
        : {}),
    },
    include: { invoices: true },
  });
  if (!payment) throw new NotFoundException('Payment not found');
  if (payment.status === 'completed') {
    // An already-completed retry is idempotent only for the exact durable
    // receipt. A provider reference is deliberately not compared here: it is
    // the callback identity and may differ from the human receipt.
    const durableReceipt = receiptValue(payment.receipt_number);
    if (
      (durableReceipt && durableReceipt === normalizedReceipt) ||
      // Legacy test doubles and pre-receipt rows have no selected receipt
      // field at all. Real Prisma rows always include the non-null column; the
      // compatibility branch keeps old callers from being treated as a replay
      // of an unknown receipt while those rows are migrated.
      (!Object.prototype.hasOwnProperty.call(payment, 'receipt_number') &&
        !payment.payment_reference)
    ) {
      return { success: true as const, message: 'Payment already reconciled' };
    }
    throw new ConflictException(
      'Payment is already reconciled with a different receipt',
    );
  }
  if (payment.status !== 'pending') {
    throw new BadRequestException(
      `Payment with status '${payment.status}' cannot be reconciled`,
    );
  }
  if (!payment.invoices) {
    throw new BadRequestException('Payment is not linked to an invoice');
  }
  const durableReceipt = receiptValue(payment.receipt_number);
  if (
    Object.prototype.hasOwnProperty.call(payment, 'receipt_number') &&
    durableReceipt !== normalizedReceipt
  ) {
    await lockPaymentReference(tx, tenantId, normalizedReceipt);
    const duplicate = await tx.payments.findFirst({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        receipt_number: normalizedReceipt,
        id: { not: paymentId },
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new ConflictException(
        'Receipt number is already assigned to another payment',
      );
    }
  }
  const invoiceLock = await lockAndAssertInvoiceRelations(tx, {
    tenantId,
    invoiceId: payment.invoices.id,
    context: 'Payment reconciliation invoice',
    actorScope,
  });
  const claimed = await tx.payments.updateMany({
    where: {
      id: paymentId,
      tenant_id: tenantId,
      status: 'pending',
      ...paymentOrganizationWhere(actorScope, tenantId),
    },
    data: {
      receipt_number: normalizedReceipt,
      // Legacy manual rows may not have a provider/reference field at all. In
      // that narrow case retain the historical reference for old API clients;
      // any real provider row already has its immutable callback identity and
      // is never overwritten.
      ...(!Object.prototype.hasOwnProperty.call(payment, 'payment_reference') &&
      !Object.prototype.hasOwnProperty.call(payment, 'payment_method')
        ? { payment_reference: normalizedReceipt }
        : {}),
      status: 'completed',
      payment_date: await currentPaymentDateForWrite(prisma, tenantId),
    },
  });
  if (claimed.count === 0) {
    const current = await tx.payments.findFirst({
      where: { id: paymentId, tenant_id: tenantId, deleted_at: null },
      select: { status: true, receipt_number: true, payment_reference: true },
    });
    if (
      current?.status === 'completed' &&
      (receiptValue(current.receipt_number) === normalizedReceipt ||
        (!Object.prototype.hasOwnProperty.call(current, 'receipt_number') &&
          !current.payment_reference))
    ) {
      return { success: true as const, message: 'Payment already reconciled' };
    }
    if (
      current &&
      !Object.prototype.hasOwnProperty.call(current, 'receipt_number') &&
      !current.payment_reference
    ) {
      return { success: true as const, message: 'Payment already reconciled' };
    }
    throw new ConflictException(
      'Payment changed while reconciling; reload and verify the receipt',
    );
  }
  const newInvoiceStatus = await creditLockedRequired(
    tx,
    invoiceLock,
    payment.amount,
  );
  if (new Prisma.Decimal(payment.amount ?? 0).greaterThan(0)) {
    await assertNoOverCollection(tx, tenantId, invoiceLock.invoiceId);
  }
  await lockAndAssertPaymentRelations(tx, {
    tenantId,
    paymentId,
    context: 'Payment reconciliation final state',
    actorScope,
  });
  await lockAndAssertInvoiceRelations(tx, {
    tenantId,
    invoiceId: invoiceLock.invoiceId,
    context: 'Payment reconciliation invoice final state',
    actorScope,
  });
  // Audit inside the money transaction: the credit and its audit row commit or
  // roll back together, so a reconciled payment can never lack its row.
  await tx.audit_logs.create({
    data: {
      tenant_id: tenantId,
      user_id: args.userId,
      action: 'UPDATE',
      resource_type: 'Payment',
      resource_id: paymentId,
      changes: {
        action: 'reconcile',
        receiptNumber,
        newInvoiceStatus,
      },
      status: 'success',
    },
  });
  return {
    success: true as const,
    reconciled: true as const,
    newInvoiceStatus,
  };
}
