import { PrismaService } from '../prisma/prisma.service';
import { currentPaymentDateForWrite } from './payment-date-guard';
import { createProviderCorrelation } from './provider-correlation.helper';
import {
  lockAndAssertInvoiceRelations,
  lockAndAssertPaymentRelations,
} from './finance-exact-relation-guard.helper';

/** Persist the webhook-reconcilable row after a MoMo request-to-pay succeeds. */
export async function createMomoPendingPayment(
  prisma: PrismaService,
  args: {
    tenantId: string;
    invoiceId: string;
    studentId: string;
    organizationId: string | null;
    payerUserId: string;
    phone: string;
    amount: string;
    currency: string;
    gateway: 'mtn' | 'airtel';
    reference: string;
    reservationToken: string;
  },
): Promise<string> {
  const paymentDate = await currentPaymentDateForWrite(prisma, args.tenantId);
  return prisma.$transaction(async (tx) => {
    await lockAndAssertInvoiceRelations(tx, {
      tenantId: args.tenantId,
      invoiceId: args.invoiceId,
      context: 'MoMo pending payment invoice',
    });
    const created = await tx.payments.create({
      data: {
        tenant_id: args.tenantId,
        invoice_id: args.invoiceId,
        student_id: args.studentId,
        organization_id: args.organizationId,
        processed_by: args.payerUserId,
        phone_number: args.phone,
        amount: args.amount,
        currency: args.currency,
        payment_method: args.gateway,
        payment_reference: args.reference,
        receipt_number: args.reference,
        payment_date: paymentDate,
        status: 'pending',
        metadata: {
          initiated_by_user_id: args.payerUserId,
          reservation_token: args.reservationToken,
        },
      },
      select: { id: true },
    });
    await createProviderCorrelation(tx, {
      provider: args.gateway,
      reference: args.reference,
      tenantId: args.tenantId,
      paymentTable: 'payments',
      paymentId: created.id,
    });
    await lockAndAssertPaymentRelations(tx, {
      tenantId: args.tenantId,
      paymentId: created.id,
      context: 'Created MoMo pending payment',
    });
    return created.id;
  });
}
