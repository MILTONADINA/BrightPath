import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { currentPaymentDateForWrite } from '../finance/payment-date-guard';
import { createPaymentWithReceiptRetry } from './financial-receipt-number.helper';
import {
  lockAndAssertInvoiceRelations,
  lockAndAssertPaymentRelations,
} from '../finance/finance-exact-relation-guard.helper';

export interface PendingMpesaPayment {
  tenantId: string;
  studentId: string;
  organizationId: string | null;
  amount: number; // justified: whole-KES safe integer validated before Daraja is contacted.
  invoiceId: string | undefined;
  userId: string;
  /** Daraja CheckoutRequestID — the reconciliation key the webhook looks up. */
  checkoutRequestId: string;
  merchantRequestId: string;
}

/**
 * R12-05: persist the `pending` M-Pesa payments row AFTER a confirmed STK push.
 *
 * By the time this runs, the STK prompt is already LIVE on the parent's phone —
 * Safaricom will collect the money the moment the PIN is entered. The
 * mpesa-webhook reconciles that collection by looking up a pending payments row
 * via `payment_reference = CheckoutRequestID`; without this row the webhook
 * finds nothing, returns "Payment not found", and the invoice is never credited.
 *
 * The original bare `payments.create` had no failure handling: a DB hiccup
 * (connection drop, P2002, timeout) here would reject the request with a raw 500
 * while leaving the charge orphaned — money collected, invoice never credited,
 * no signal for an operator to reconcile. This mirrors the hardened sibling
 * initiators (finance-momo.service.ts L114-151, finance-gateway-payments): wrap
 * the persist, log the orphaned CheckoutRequestID so the money path is
 * reconcilable, and surface a 502 PAYMENT_GATEWAY_ERROR (not a silent 500).
 */
export async function persistPendingMpesaPayment(
  prisma: PrismaService,
  logger: Logger,
  p: PendingMpesaPayment,
): Promise<void> {
  try {
    // payment_date is @db.Date; use a Prisma-safe UTC-midnight Date derived
    // from the tenant-local day so early-morning UTC+ creates stay on that day.
    const paymentDate = await currentPaymentDateForWrite(prisma, p.tenantId);
    // Bounded P2002-retry: regenerate a colliding receipt_number rather than
    // orphaning a live STK charge on a rare per-tenant collision.
    await prisma.$transaction(async (tx) => {
      if (p.invoiceId) {
        await lockAndAssertInvoiceRelations(tx, {
          tenantId: p.tenantId,
          invoiceId: p.invoiceId,
          context: 'Accepted M-Pesa invoice',
        });
      }
      const payment = await createPaymentWithReceiptRetry(
        tx.payments,
        'MPE',
        {
          tenant_id: p.tenantId,
          student_id: p.studentId,
          organization_id: p.organizationId,
          amount: p.amount,
          currency: 'KES',
          payment_method: 'mpesa',
          payment_date: paymentDate,
          status: 'pending',
          payment_reference: p.checkoutRequestId,
          invoice_id: p.invoiceId,
          processed_by: p.userId,
          notes: `MerchantRequestID: ${p.merchantRequestId}`,
        },
        { select: { id: true } },
      );
      await lockAndAssertPaymentRelations(tx, {
        tenantId: p.tenantId,
        paymentId: payment.id,
        context: 'Accepted M-Pesa pending payment',
      });
    });
  } catch (e) {
    logger.error(
      `M-Pesa STK push was accepted for invoice ${p.invoiceId ?? '(none)'} ` +
        `(tenant ${p.tenantId}, CheckoutRequestID ${p.checkoutRequestId}) but the ` +
        `pending payments row failed to persist — manual reconciliation required: ` +
        `${(e as { message?: string })?.message ?? String(e)}`,
    );
    throw new DomainException(
      ErrorCode.PAYMENT_GATEWAY_ERROR,
      'Payment was initiated but could not be recorded. Please contact support before retrying.',
      { checkoutRequestId: p.checkoutRequestId, invoiceId: p.invoiceId },
    );
  }
}
