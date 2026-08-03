import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

/** Persist the webhook-reconcilable row after a MoMo request-to-pay succeeds. */
export async function createMomoPendingPayment(
  prisma: PrismaService,
  args: {
    tenantId: string;
    invoiceId: string;
    studentId: string;
    amount: number; // justified: validated charge value persisted to Prisma Decimal
    currency: string;
    gateway: 'mtn' | 'airtel';
    reference: string;
  },
): Promise<string> {
  const created = await prisma.payments.create({
    data: {
      tenant_id: args.tenantId,
      invoice_id: args.invoiceId,
      student_id: args.studentId,
      amount: args.amount,
      currency: args.currency,
      payment_method: args.gateway,
      payment_reference: args.reference,
      receipt_number: args.reference,
      // payment_date is @db.Date (date-only). Writing new Date() (a UTC
      // timestamp) truncates to the UTC calendar date — off-by-one for an
      // early-morning create in a UTC+ tenant (and payment_date is indexed +
      // surfaces on receipts). Store the tenant-LOCAL calendar date.
      payment_date: await resolveTenantLocalDate(prisma, args.tenantId),
      status: 'pending',
    },
    select: { id: true },
  });
  return created.id;
}
