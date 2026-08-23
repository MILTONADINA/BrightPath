import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

/**
 * R77-02: idempotency lookup for the gateway initiate paths
 * (POST /finance/mpesa|stripe|momo /initiate).
 *
 * Each initiate creates a NEW pending `payments` row keyed on a FRESH per-call
 * provider reference (a CheckoutRequestID / Stripe PaymentIntent id / momo
 * externalId), so the @@unique([tenant_id, payment_reference]) constraint NEVER
 * collides on a double-click / offline-replay: a warden/parent who taps "Pay"
 * twice raises a 2nd STK / Stripe / request-to-pay prompt AND writes a 2nd
 * pending row against one invoice (duplicate ledger / possible over-collection).
 * The global IdempotencyInterceptor protects clients that send a stable
 * idempotency key, but the header is optional and two different gateway routes
 * necessarily have different endpoint keys. These finance-specific guards are
 * therefore still required.
 *
 * Mirrors findExistingFinanceInvoice (R72-13) / financial invoice-create.helper
 * (R71-03): a tenant-scoped natural-key read short-circuits to an existing
 * in-flight pending row instead of creating a duplicate. The natural key is the
 * tuple a genuine double-submit shares — (tenant_id, invoice_id, amount,
 * payment_method) with status='pending' — bounded to a short RECENCY window so a
 * legitimately re-attempted payment minutes later (after the first prompt
 * expired/was cancelled without settling) is NOT absorbed by a stale row.
 *
 * Tenant-scoped because the Prisma `postgres` role bypasses RLS — an unscoped
 * read could match another tenant's row.
 *
 * The natural-key read handles ordinary replays. A separate invoice-level,
 * atomic reservation below closes the read-before-provider-call race and also
 * serializes attempts made through different gateways.
 */

/** Default recency window (ms): a double-click / offline-replay lands well inside this. */
export const PENDING_PAYMENT_DEDUPE_WINDOW_MS = 5 * 60 * 1000;

type PaymentAttemptReservation = {
  key: string;
  token: string;
  tenantId: string;
};

function reservationMarker(token: string, paymentMethod: string) {
  return {
    __feePaymentAttempt: true,
    token,
    paymentMethod,
  };
}

/**
 * Atomically reserve the right to contact a payment provider for an invoice.
 *
 * The key deliberately excludes gateway and amount: while one attempt is live,
 * a concurrent M-Pesa/Stripe/MoMo request for the same invoice must not create a
 * second external charge. `idempotency_keys.key` is a global PK, so create is
 * the cross-instance compare-and-set. An expired reservation is taken over with
 * one conditional update; only its winner may proceed.
 *
 * Successful initiations retain the reservation for the same five-minute
 * window as the pending-row replay guard. Provider failures release it so a
 * legitimate retry is not delayed. A caller that receives null must not contact
 * its provider.
 */
export async function reserveInvoicePaymentAttempt(
  prisma: PrismaService,
  args: {
    tenantId: string;
    invoiceId: string;
    paymentMethod: string;
    nowMs: number;
    windowMs?: number;
  },
): Promise<PaymentAttemptReservation | null> {
  const key = `finance:fee-payment-attempt:${args.tenantId}:${args.invoiceId}`;
  const token = randomUUID();
  const expiresAt = new Date(
    args.nowMs + (args.windowMs ?? PENDING_PAYMENT_DEDUPE_WINDOW_MS),
  );
  const data = {
    key,
    tenant_id: args.tenantId,
    method: 'POST',
    path: `/finance/fee-payment-attempt/${args.invoiceId}`,
    response: reservationMarker(token, args.paymentMethod),
    expires_at: expiresAt,
  };

  try {
    await prisma.idempotency_keys.create({ data });
    return { key, token, tenantId: args.tenantId };
  } catch (error) {
    if ((error as { code?: string })?.code !== 'P2002') throw error;
  }

  // Expiry is only a lease on the backend caller; it is not evidence that the
  // external charge stopped existing. In particular, a Stripe PaymentIntent
  // remains confirmable after this short replay window. Refuse takeover while
  // any provider attempt for the invoice is still pending; the provider
  // callback/cleanup path must first settle or fail that durable payment row.
  // This is deliberately cross-gateway so an old Stripe intent cannot race a
  // new M-Pesa/MoMo prompt for the same invoice.
  const livePayment = await prisma.payments.findFirst({
    where: {
      tenant_id: args.tenantId,
      invoice_id: args.invoiceId,
      status: 'pending',
      deleted_at: null,
    },
    select: { id: true },
  });
  if (livePayment) return null;

  const takeover = await prisma.idempotency_keys.updateMany({
    where: {
      key,
      tenant_id: args.tenantId,
      expires_at: { lte: new Date(args.nowMs) },
    },
    data: {
      tenant_id: args.tenantId,
      method: data.method,
      path: data.path,
      response: data.response,
      expires_at: expiresAt,
    },
  });
  return takeover.count === 1 ? { key, token, tenantId: args.tenantId } : null;
}

/** Release only the caller's still-owned reservation after provider failure. */
export async function releaseInvoicePaymentAttempt(
  prisma: PrismaService,
  reservation: PaymentAttemptReservation,
  paymentMethod: string,
): Promise<void> {
  await prisma.idempotency_keys.deleteMany({
    where: {
      key: reservation.key,
      tenant_id: reservation.tenantId,
      response: { equals: reservationMarker(reservation.token, paymentMethod) },
    },
  });
}

export async function findRecentPendingPayment(
  prisma: PrismaService,
  args: {
    tenantId: string;
    invoiceId: string;
    amount: Prisma.Decimal.Value;
    paymentMethod: string;
    nowMs: number;
    windowMs?: number;
  },
): Promise<{
  id: string;
  payment_reference: string | null;
  currency: string | null;
} | null> {
  try {
    if (new Prisma.Decimal(args.amount).lessThanOrEqualTo(0)) return null;
  } catch {
    return null;
  }
  const windowMs = args.windowMs ?? PENDING_PAYMENT_DEDUPE_WINDOW_MS;
  const since = new Date(args.nowMs - windowMs);
  return prisma.payments.findFirst({
    where: {
      tenant_id: args.tenantId,
      invoice_id: args.invoiceId,
      amount: args.amount,
      payment_method: args.paymentMethod,
      // Only a still-in-flight row is a replay candidate — a settled (completed)
      // or abandoned (failed) row must NOT absorb a fresh, legitimate re-attempt.
      status: 'pending',
      deleted_at: null,
      created_at: { gte: since },
    },
    select: { id: true, payment_reference: true, currency: true },
    orderBy: { created_at: 'desc' },
  });
}

/**
 * R77-02 M-Pesa idempotency: short-circuit a double-clicked initiateMpesa to any
 * recent still-pending row, returning its STK response shape (so the client
 * keeps polling the original CheckoutRequestID) — or null to proceed with a
 * fresh push.
 */
export async function mpesaDuplicatePendingResponse(
  prisma: PrismaService,
  args: {
    tenantId: string;
    invoiceId: string;
    amount: number; // justified: validated whole-shilling amount is used only for replay lookup.
    nowMs: number;
  },
): Promise<{
  paymentId: string;
  checkoutRequestId: string;
  status: 'pending';
} | null> {
  const dup = await findRecentPendingPayment(prisma, {
    tenantId: args.tenantId,
    invoiceId: args.invoiceId,
    amount: args.amount,
    paymentMethod: 'mpesa',
    nowMs: args.nowMs,
  });
  if (!dup) return null;
  return {
    paymentId: dup.id,
    checkoutRequestId: dup.payment_reference ?? '',
    status: 'pending',
  };
}

/**
 * R77-02 Stripe idempotency: the payment_reference (PaymentIntent id) of a
 * recent still-pending stripe row for re-fetch (returns the same client_secret),
 * or null to create a fresh intent.
 */
export async function stripeDuplicatePendingPaymentRef(
  prisma: PrismaService,
  args: {
    tenantId: string;
    invoiceId: string;
    amount: Prisma.Decimal.Value;
    nowMs: number;
  },
): Promise<{ reference: string; paymentId: string } | null> {
  try {
    if (new Prisma.Decimal(args.amount).lessThanOrEqualTo(0)) return null;
  } catch {
    return null;
  }
  // Unlike a mobile-money prompt, a Stripe PaymentIntent does not expire when
  // our five-minute UI replay window ends. Keep reusing the durable pending row
  // for as long as Stripe says the intent is live; a cancelled/failed intent is
  // transitioned by its callback or the payment-cleanup resolver.
  const dup = await prisma.payments.findFirst({
    where: {
      tenant_id: args.tenantId,
      invoice_id: args.invoiceId,
      amount: args.amount,
      payment_method: 'stripe',
      status: 'pending',
      deleted_at: null,
    },
    select: { id: true, payment_reference: true },
    orderBy: { created_at: 'desc' },
  });
  // The row ID travels with the reference: the caller hands it back so the
  // client tracks OUR payments.id (GET /finance/payments/:id is behind a
  // ParseUUIDPipe and would 400 on a Stripe `pi_…` id).
  return dup?.payment_reference
    ? { reference: dup.payment_reference, paymentId: dup.id }
    : null;
}
