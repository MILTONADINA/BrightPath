import { PrismaService } from '../prisma/prisma.service';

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
 * The global IdempotencyInterceptor is inert on these routes (clients send
 * `idempotency-key`, the interceptor keys on `x-idempotency-key`).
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
 * RESIDUAL RACE: two truly-concurrent initiates can both pass this read before
 * either insert commits. The proposed partial @@unique([tenant_id, invoice_id,
 * amount, payment_method]) WHERE status='pending' AND deleted_at IS NULL index
 * (docs/audit/proposed-migrations/r77_idempotency_unique_indexes.sql) makes the
 * guard durable; we do NOT add it here (read-only on schema — owner-gated).
 */

/** Default recency window (ms): a double-click / offline-replay lands well inside this. */
export const PENDING_PAYMENT_DEDUPE_WINDOW_MS = 5 * 60 * 1000;

export async function findRecentPendingPayment(
  prisma: PrismaService,
  args: {
    tenantId: string;
    invoiceId: string;
    amount: number;
    paymentMethod: string;
    nowMs: number;
    windowMs?: number;
  },
): Promise<{ id: string; payment_reference: string | null } | null> {
  if (!Number.isFinite(args.amount) || args.amount <= 0) return null;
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
    select: { id: true, payment_reference: true },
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
    amount: number;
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
    amount: number;
    nowMs: number;
  },
): Promise<string | null> {
  const dup = await findRecentPendingPayment(prisma, {
    tenantId: args.tenantId,
    invoiceId: args.invoiceId,
    amount: args.amount,
    paymentMethod: 'stripe',
    nowMs: args.nowMs,
  });
  return dup?.payment_reference ?? null;
}
