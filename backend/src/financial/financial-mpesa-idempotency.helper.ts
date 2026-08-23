import { PrismaService } from '../prisma/prisma.service';
import { mpesaDuplicatePendingResponse } from '../finance/pending-payment-idempotency.helper';

/**
 * R78 idempotency for the financial/ STK-push path (POST /financial/mpesa/stk-push).
 *
 * The route is @Throttle-limited but still allows several rapid taps, and an
 * offline-sync replay can re-fire the same charge. Without a guard each call
 * raises a SEPARATE live STK PIN prompt on the parent's phone AND writes a fresh
 * pending payments row keyed by a NEW CheckoutRequestID (so the
 * @@unique([tenant_id, payment_reference]) never collides) — if the parent
 * confirms two prompts the mpesa-webhook credits the invoice twice (real
 * over-collection). Every sibling initiator (finance gateway mpesa/momo/stripe,
 * the manual financial path) already dedupes; only this path was unguarded.
 *
 * Returns a success-shaped response re-pointing the client at the in-flight
 * checkout when a recent still-pending row exists for (tenant, invoice, amount),
 * else null. amount is rounded to match what persistPendingMpesaPayment stores
 * and what the helper's natural-key read compares against. Mirrors
 * finance-gateway-payments.initiateMpesa.
 */
export async function mpesaInFlightResponse(
  prisma: PrismaService,
  tenantId: string,
  invoiceId: string,
  amount: number, // justified: whole-KES safe integer already validated by the charge guard.
) {
  const dup = await mpesaDuplicatePendingResponse(prisma, {
    tenantId,
    invoiceId,
    amount,
    nowMs: Date.now(),
  });
  if (!dup) return null;
  return {
    success: true,
    simulation: false,
    checkout_request_id: dup.checkoutRequestId,
    merchant_request_id: '',
    message: 'Payment already in progress',
  };
}
