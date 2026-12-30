import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import { chargeableBalance } from './finance-chargeable-balance.helper';
import { ConflictException } from '@nestjs/common';
import {
  lockAndAssertInvoiceRelations,
  lockAndAssertPaymentRelations,
  lockFinanceTenantWriter,
} from './finance-exact-relation-guard.helper';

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

export type PaymentAttemptReservation = {
  key: string;
  token: string;
  tenantId: string;
  requestState: 'reserved' | 'indeterminate';
};

export type InvoiceCreditArbiter = {
  key: string;
  token: string;
  tenantId: string;
};

const OUTSTANDING_INVOICE_STATUS_SET = new Set<string>(
  OUTSTANDING_INVOICE_STATUSES,
);

function inPaymentTransaction<T>(
  client: PrismaService | Prisma.TransactionClient,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return '$transaction' in client ? client.$transaction(work) : work(client);
}

function reservationMarker(
  token: string,
  paymentMethod: string,
  requestState: PaymentAttemptReservation['requestState'] = 'reserved',
) {
  return {
    __idempotencyIndeterminate: true,
    __feePaymentAttempt: true,
    token,
    paymentMethod,
    requestState,
  };
}

export function invoicePaymentAttemptKey(
  tenantId: string,
  invoiceId: string,
): string {
  return `finance:fee-payment-attempt:${tenantId}:${invoiceId}`;
}

function creditMarker(token: string, source: string) {
  return { __invoiceCreditArbiter: true, token, source };
}

/**
 * Make an ordinary invoice credit contend with every live provider attempt.
 * The row lives only inside the caller's transaction and is released after
 * the exact credit lands; rollback also removes it. Provider reservation and
 * ordinary credit therefore have one database arbiter, not two racing reads.
 */
export async function claimInvoiceCreditArbiter(
  tx: Prisma.TransactionClient,
  tenantId: string,
  invoiceId: string,
  source: string,
): Promise<InvoiceCreditArbiter> {
  await lockFinanceTenantWriter(tx, tenantId);
  const key = invoicePaymentAttemptKey(tenantId, invoiceId);
  const token = randomUUID();
  try {
    await tx.idempotency_keys.create({
      data: {
        key,
        tenant_id: tenantId,
        method: 'POST',
        path: `/finance/invoice-credit/${invoiceId}`,
        response: creditMarker(token, source),
        expires_at: new Date(Date.now() + PENDING_PAYMENT_DEDUPE_WINDOW_MS),
      },
    });
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2002') {
      throw new ConflictException(
        'A live provider payment attempt exists for this invoice',
      );
    }
    throw error;
  }
  return { key, token, tenantId };
}

export async function releaseInvoiceCreditArbiter(
  tx: Prisma.TransactionClient,
  arbiter: InvoiceCreditArbiter,
  source: string,
): Promise<void> {
  const released = await tx.idempotency_keys.deleteMany({
    where: {
      key: arbiter.key,
      tenant_id: arbiter.tenantId,
      response: { equals: creditMarker(arbiter.token, source) },
    },
  });
  if (released.count !== 1) {
    throw new ConflictException('Invoice credit arbitration changed');
  }
}

/**
 * Runs under the tenant finance writer lock and the invoice row lock: the
 * charge must fit the shared obligation headroom (aid, credits, waivers and
 * ledger allocations included), not just total minus amount_paid.
 */
async function chargeMatchesObligation(
  tx: Prisma.TransactionClient,
  tenantId: string,
  invoiceId: string,
  invoice: LockedObligation | null,
  amount: Prisma.Decimal.Value,
): Promise<boolean> {
  if (!invoice || !OUTSTANDING_INVOICE_STATUS_SET.has(invoice.status)) {
    return false;
  }
  const outstanding = await chargeableBalance(tx, {
    tenantId,
    invoiceId,
    organizationId: invoice.organization_id,
    totalAmount: invoice.total_amount,
    amountPaid: invoice.amount_paid,
  });
  const requested = new Prisma.Decimal(amount);
  return requested.greaterThan(0) && requested.lessThanOrEqualTo(outstanding);
}

type LockedObligation = {
  status: string;
  total_amount: Prisma.Decimal.Value | null;
  amount_paid: Prisma.Decimal.Value | null;
  organization_id: string | null;
};

async function lockInvoiceObligation(
  tx: Prisma.TransactionClient,
  tenantId: string,
  invoiceId: string,
) {
  const rows = await tx.$queryRaw<LockedObligation[]>(Prisma.sql`
    SELECT status, total_amount, amount_paid,
      COALESCE(
        invoices.organization_id,
        (SELECT student.organization_id FROM students student
          WHERE student.id = invoices.student_id
            AND student.tenant_id = invoices.tenant_id)
      ) AS organization_id
    FROM invoices
    WHERE id = ${invoiceId}::uuid
      AND tenant_id = ${tenantId}::uuid
      AND deleted_at IS NULL
    FOR UPDATE OF invoices
  `);
  return rows[0] ?? null;
}

async function hasLiveInvoiceProviderPayment(
  tx: Prisma.TransactionClient,
  tenantId: string,
  invoiceId: string,
) {
  return tx.payments.findFirst({
    where: {
      tenant_id: tenantId,
      invoice_id: invoiceId,
      OR: [
        { status: 'pending' },
        { payment_method: 'stripe', status: 'failed' },
      ],
      deleted_at: null,
    },
    select: { id: true },
  });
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
  prisma: PrismaService | Prisma.TransactionClient,
  args: {
    tenantId: string;
    invoiceId: string;
    paymentMethod: string;
    amount: Prisma.Decimal.Value;
    nowMs: number;
    windowMs?: number;
  },
): Promise<PaymentAttemptReservation | null> {
  const key = invoicePaymentAttemptKey(args.tenantId, args.invoiceId);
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

  return inPaymentTransaction(prisma, async (tx) => {
    await lockFinanceTenantWriter(tx, args.tenantId);
    let created = false;
    try {
      await tx.idempotency_keys.create({ data });
      created = true;
    } catch (error) {
      if ((error as { code?: string })?.code !== 'P2002') throw error;
    }

    // The invoice row lock serializes this exact-balance decision with every
    // invoice credit. Because a callback's pending row remains visible until
    // its transaction commits, a concurrent callback/reconciliation is also a
    // hard stop rather than a stale-balance provider dispatch.
    await lockAndAssertInvoiceRelations(tx, {
      tenantId: args.tenantId,
      invoiceId: args.invoiceId,
      context: 'Provider payment attempt invoice',
    });
    const invoice = await lockInvoiceObligation(
      tx,
      args.tenantId,
      args.invoiceId,
    );
    const livePayment = await hasLiveInvoiceProviderPayment(
      tx,
      args.tenantId,
      args.invoiceId,
    );
    if (livePayment) {
      await lockAndAssertPaymentRelations(tx, {
        tenantId: args.tenantId,
        paymentId: livePayment.id,
        context: 'Live provider payment attempt',
      });
    }
    const state: PaymentAttemptReservation = {
      key,
      token,
      tenantId: args.tenantId,
      requestState: 'reserved',
    };
    if (
      livePayment ||
      !(await chargeMatchesObligation(
        tx,
        args.tenantId,
        args.invoiceId,
        invoice,
        args.amount,
      ))
    ) {
      if (created) {
        await tx.idempotency_keys.deleteMany({
          where: {
            key,
            tenant_id: args.tenantId,
            response: {
              equals: reservationMarker(token, args.paymentMethod),
            },
          },
        });
      }
      return null;
    }
    if (created) return state;

    const takeover = await tx.idempotency_keys.updateMany({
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
    return takeover.count === 1 ? state : null;
  });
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
      response: {
        equals: reservationMarker(
          reservation.token,
          paymentMethod,
          reservation.requestState,
        ),
      },
    },
  });
}

/**
 * Retire the exact provider-contact marker in the same transaction that made
 * its pending payment durable. The payment row becomes the live arbiter; a
 * retained indeterminate marker would incorrectly replay this old provider
 * generation after it later settles and the invoice still has headroom.
 */
export async function closeInvoicePaymentAttemptAfterPending(
  tx: Prisma.TransactionClient,
  reservation: PaymentAttemptReservation,
  paymentMethod: string,
): Promise<void> {
  const closed = await tx.idempotency_keys.deleteMany({
    where: {
      key: reservation.key,
      tenant_id: reservation.tenantId,
      response: {
        equals: reservationMarker(
          reservation.token,
          paymentMethod,
          reservation.requestState,
        ),
      },
    },
  });
  if (closed.count !== 1) {
    throw new ConflictException('Provider attempt ownership changed');
  }
}

/** Preserve one provider idempotency generation after an ambiguous dispatch. */
export async function markInvoicePaymentAttemptIndeterminate(
  prisma: PrismaService,
  reservation: PaymentAttemptReservation,
  paymentMethod: string,
): Promise<PaymentAttemptReservation> {
  const next = reservationMarker(
    reservation.token,
    paymentMethod,
    'indeterminate',
  );
  const changed = await prisma.idempotency_keys.updateMany({
    where: {
      key: reservation.key,
      tenant_id: reservation.tenantId,
      response: {
        equals: reservationMarker(
          reservation.token,
          paymentMethod,
          reservation.requestState,
        ),
      },
    },
    data: {
      response: next,
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });
  if (changed.count !== 1) {
    throw new ConflictException('Provider attempt ownership changed');
  }
  return { ...reservation, requestState: 'indeterminate' };
}

function indeterminateStripeMarker(
  value: Prisma.JsonValue,
): { token: string } | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const marker = value as Record<string, unknown>;
  const keys = Object.keys(marker).sort();
  const expected = [
    '__feePaymentAttempt',
    '__idempotencyIndeterminate',
    'paymentMethod',
    'requestState',
    'token',
  ].sort();
  if (
    keys.length !== expected.length ||
    !keys.every((key, index) => key === expected[index]) ||
    marker.__feePaymentAttempt !== true ||
    marker.__idempotencyIndeterminate !== true ||
    marker.paymentMethod !== 'stripe' ||
    marker.requestState !== 'indeterminate' ||
    typeof marker.token !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      marker.token,
    )
  ) {
    return null;
  }
  return { token: marker.token };
}

/** Resume only the exact ambiguous Stripe POST with its original key. */
export async function resumeIndeterminateStripePaymentAttempt(
  prisma: PrismaService,
  args: {
    tenantId: string;
    invoiceId: string;
    amount: Prisma.Decimal.Value;
    nowMs: number;
  },
): Promise<PaymentAttemptReservation | null> {
  return prisma.$transaction(async (tx) => {
    await lockFinanceTenantWriter(tx, args.tenantId);
    await lockAndAssertInvoiceRelations(tx, {
      tenantId: args.tenantId,
      invoiceId: args.invoiceId,
      context: 'Ambiguous Stripe payment attempt invoice',
    });
    const invoice = await lockInvoiceObligation(
      tx,
      args.tenantId,
      args.invoiceId,
    );
    const livePayment = await hasLiveInvoiceProviderPayment(
      tx,
      args.tenantId,
      args.invoiceId,
    );
    if (
      livePayment ||
      !(await chargeMatchesObligation(
        tx,
        args.tenantId,
        args.invoiceId,
        invoice,
        args.amount,
      ))
    ) {
      return null;
    }
    const key = invoicePaymentAttemptKey(args.tenantId, args.invoiceId);
    const rows = await tx.$queryRaw<Array<{ response: Prisma.JsonValue }>>(
      Prisma.sql`
        SELECT response FROM public.idempotency_keys
        WHERE key = ${key} AND tenant_id = ${args.tenantId}::uuid
        FOR UPDATE
      `,
    );
    const marker = indeterminateStripeMarker(rows[0]?.response ?? null);
    if (!marker) return null;
    const response = reservationMarker(marker.token, 'stripe', 'indeterminate');
    const extended = await tx.idempotency_keys.updateMany({
      where: { key, tenant_id: args.tenantId, response: { equals: response } },
      data: {
        expires_at: new Date(args.nowMs + PENDING_PAYMENT_DEDUPE_WINDOW_MS),
      },
    });
    return extended.count === 1
      ? {
          key,
          token: marker.token,
          tenantId: args.tenantId,
          requestState: 'indeterminate',
        }
      : null;
  });
}

export async function findRecentPendingPayment(
  prisma: PrismaService | Prisma.TransactionClient,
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
  return inPaymentTransaction(prisma, async (tx) => {
    const payment = await tx.payments.findFirst({
      where: {
        tenant_id: args.tenantId,
        invoice_id: args.invoiceId,
        amount: args.amount,
        payment_method: args.paymentMethod,
        // Only a still-in-flight row is a replay candidate.
        status: 'pending',
        deleted_at: null,
        created_at: { gte: since },
      },
      select: { id: true, payment_reference: true, currency: true },
      orderBy: { created_at: 'desc' },
    });
    if (payment) {
      await lockAndAssertPaymentRelations(tx, {
        tenantId: args.tenantId,
        paymentId: payment.id,
        context: 'Pending provider payment replay',
      });
    }
    return payment;
  });
}

/**
 * A reservation loser can observe the winning marker before the winner's
 * pending payment row becomes visible. Wait briefly for that durable result so
 * a concurrent replay receives the winning payment id instead of starting a
 * second attempt. Exhaustion is deliberately represented as null: callers
 * must fail closed while the invoice-level reservation remains owned by the
 * other gateway/request.
 */
export async function waitForWinningPendingPayment(
  prisma: PrismaService,
  args: Parameters<typeof findRecentPendingPayment>[1],
  options: { attempts?: number; delayMs?: number } = {},
): ReturnType<typeof findRecentPendingPayment> {
  const attempts = Math.max(1, options.attempts ?? 20);
  const delayMs = Math.max(0, options.delayMs ?? 25);
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const payment = await findRecentPendingPayment(prisma, args);
    if (payment) return payment;
    if (attempt + 1 < attempts) {
      await new Promise<void>((resolve) => setTimeout(resolve, delayMs));
    }
  }
  return null;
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
    amount: Prisma.Decimal.Value;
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
  const dup = await inPaymentTransaction(prisma, async (tx) => {
    const payments = await tx.payments.findMany({
      where: {
        tenant_id: args.tenantId,
        invoice_id: args.invoiceId,
        amount: args.amount,
        payment_method: 'stripe',
        // Stripe payment_failed is retryable while the intent remains live.
        status: { in: ['pending', 'failed'] },
        deleted_at: null,
      },
      select: { id: true, payment_reference: true },
      orderBy: { created_at: 'desc' },
      take: 2,
    });
    if (payments.length > 1) {
      throw new ConflictException(
        'Multiple live Stripe attempts exist for this invoice obligation',
      );
    }
    const payment = payments[0] ?? null;
    if (payment) {
      await lockAndAssertPaymentRelations(tx, {
        tenantId: args.tenantId,
        paymentId: payment.id,
        context: 'Stripe pending payment replay',
      });
    }
    return payment;
  });
  // The row ID travels with the reference: the caller hands it back so the
  // client tracks OUR payments.id (GET /finance/payments/:id is behind a
  // ParseUUIDPipe and would 400 on a Stripe `pi_…` id).
  return dup?.payment_reference
    ? { reference: dup.payment_reference, paymentId: dup.id }
    : null;
}

/** Close local arbitration only after Stripe itself confirms cancellation. */
export async function closeProviderCancelledStripeAttempt(
  prisma: PrismaService,
  args: {
    tenantId: string;
    invoiceId: string;
    paymentId: string;
    paymentIntentId: string;
  },
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await lockAndAssertPaymentRelations(tx, {
      tenantId: args.tenantId,
      paymentId: args.paymentId,
      context: 'Stripe provider cancellation',
    });
    const closed = await tx.payments.updateMany({
      where: {
        id: args.paymentId,
        tenant_id: args.tenantId,
        invoice_id: args.invoiceId,
        payment_method: 'stripe',
        payment_reference: args.paymentIntentId,
        status: { in: ['pending', 'failed'] },
        deleted_at: null,
      },
      data: { status: 'cancelled', updated_at: new Date() },
    });
    if (closed.count !== 1) {
      throw new Error('Stripe cancellation could not close the local attempt');
    }
    await tx.idempotency_keys.deleteMany({
      where: {
        key: invoicePaymentAttemptKey(args.tenantId, args.invoiceId),
        tenant_id: args.tenantId,
      },
    });
  });
}
