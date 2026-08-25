import { PrismaService } from '../prisma/prisma.service';
import { currentPaymentDateForWrite } from './payment-date-guard';

/** Create a pending payment row for an in-flight Stripe PaymentIntent. */
export async function createStripePendingPayment(
  prisma: PrismaService,
  args: {
    tenantId: string;
    invoiceId: string;
    studentId: string;
    organizationId: string | null;
    amount: string;
    reference: string;
    currency: string;
  },
): Promise<string> {
  // Returns the created row's id so the caller can hand it back: the portal
  // page tracks the payment by our OWN payments.id, not by the Stripe
  // `pi_…` intent id (GET /finance/payments/:id is behind a ParseUUIDPipe and
  // would 400 on one). The id was selected and thrown away.
  const row = await prisma.payments.create({
    data: {
      tenant_id: args.tenantId,
      invoice_id: args.invoiceId,
      student_id: args.studentId,
      organization_id: args.organizationId,
      amount: args.amount,
      currency: args.currency.toUpperCase(),
      payment_method: 'stripe',
      payment_reference: args.reference,
      receipt_number: args.reference,
      // payment_date is @db.Date (date-only). Writing new Date() (a UTC
      // timestamp) truncates to the UTC calendar date — off-by-one for an
      // early-morning create in a UTC+ tenant (and payment_date is indexed +
      // surfaces on receipts). Store the tenant-LOCAL calendar date.
      payment_date: await currentPaymentDateForWrite(prisma, args.tenantId),
      status: 'pending',
    },
    select: { id: true },
  });
  return row.id;
}
