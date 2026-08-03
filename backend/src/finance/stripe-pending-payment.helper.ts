import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

/** Create a pending payment row for an in-flight Stripe PaymentIntent. */
export async function createStripePendingPayment(
  prisma: PrismaService,
  args: {
    tenantId: string;
    invoiceId: string;
    studentId: string;
    amount: number; // justified: validated charge value is persisted to an @db.Decimal column.
    reference: string;
    currency: string;
  },
): Promise<void> {
  await prisma.payments.create({
    data: {
      tenant_id: args.tenantId,
      invoice_id: args.invoiceId,
      student_id: args.studentId,
      amount: args.amount,
      currency: args.currency.toUpperCase(),
      payment_method: 'stripe',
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
}
