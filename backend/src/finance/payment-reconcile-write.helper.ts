import { BadRequestException, NotFoundException } from '@nestjs/common';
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

/** Stage pending→completed + invoice credit, then prove the complete final graph. */
export async function reconcilePaymentWrite(
  prisma: PrismaService,
  tx: Prisma.TransactionClient,
  args: {
    tenantId: string;
    paymentId: string;
    receiptNumber: string;
    actorScope?: ActorOrganizationScope;
  },
) {
  const { tenantId, paymentId, receiptNumber, actorScope } = args;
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
    return { success: true as const, message: 'Payment already reconciled' };
  }
  if (payment.status !== 'pending') {
    throw new BadRequestException(
      `Payment with status '${payment.status}' cannot be reconciled`,
    );
  }
  if (!payment.invoices) {
    throw new BadRequestException('Payment is not linked to an invoice');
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
      payment_reference: receiptNumber,
      status: 'completed',
      payment_date: await currentPaymentDateForWrite(prisma, tenantId),
    },
  });
  if (claimed.count === 0) {
    return { success: true as const, message: 'Payment already reconciled' };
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
  return {
    success: true as const,
    reconciled: true as const,
    newInvoiceStatus,
  };
}
