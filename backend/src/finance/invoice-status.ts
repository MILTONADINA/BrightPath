import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * Canonical invoice-status vocabulary — the single source of truth for the
 * invoice lifecycle. Writers and readers across finance/financial must use
 * these constants (and the helpers below) so the same logical state is never
 * spelled two ways. Published on the OpenAPI contract via the invoice DTOs and
 * enforced at the database by an `invoices_status_check` CHECK constraint.
 */
export const INVOICE_STATUSES = [
  'draft', // created, not yet issued to the payer
  'pending', // issued, awaiting payment
  'partial', // partially paid
  'paid', // fully paid
  'overdue', // past due date and still owing
  'cancelled', // voided / written off
  'refunded', // fully refunded after payment
] as const;

export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

const CANONICAL = new Set<string>(INVOICE_STATUSES);

/** Legacy / alternate spellings → canonical status. */
const SYNONYMS: Record<string, InvoiceStatus> = {
  issued: 'pending',
  sent: 'pending',
  unpaid: 'pending',
  partially_paid: 'partial',
  'partially-paid': 'partial',
  completed: 'paid',
  complete: 'paid',
  settled: 'paid',
  void: 'cancelled',
  voided: 'cancelled',
  canceled: 'cancelled',
  refund: 'refunded',
};

/**
 * Invoice states that still owe money — used by every "outstanding" /
 * "matchable for reconciliation" query so they all agree on what counts as
 * unpaid. (draft is excluded: it is not yet a real obligation.)
 */
export const OUTSTANDING_INVOICE_STATUSES: InvoiceStatus[] = [
  'pending',
  'partial',
  'overdue',
];

/**
 * Statuses an operator may set directly. Payment-derived states (partial,
 * paid) and terminal states (cancelled, refunded) are excluded: those must go
 * through the payment/refund/cancel flows that update the monetary ledger too.
 */
export const CLIENT_AUTHORED_INVOICE_STATUSES: InvoiceStatus[] = [
  'draft',
  'pending',
  'overdue',
];

export const PATCHABLE_INVOICE_STATUSES: InvoiceStatus[] =
  CLIENT_AUTHORED_INVOICE_STATUSES;

/**
 * Terminal (written-off) statuses that a POSITIVE credit must NEVER resurrect.
 * A `cancelled`/`void` invoice was written off (amount_paid reset to 0) and a
 * `refunded` one was reversed — crediting any of them flips status back to
 * paid/partial and silently reverses the write-off (over-collection / revenue
 * fabrication). Shared by every credit path so they agree: the guarded
 * creditInvoice() atomic filter AND the direct-increment reconciliation apply.
 * ('void' is a legacy synonym of 'cancelled' — see LEGACY_STATUS_SYNONYMS.)
 */
export const TERMINAL_CREDIT_STATUSES: string[] = [
  'cancelled',
  'void',
  'refunded',
];

/**
 * Coerce any spelling to a canonical status. A genuinely unknown value passes
 * through unchanged (lower-cased) rather than being silently rewritten — the
 * DTO `@IsIn` and the DB CHECK reject invalid input at the edge, so this never
 * masks a real data problem.
 */
export function normalizeInvoiceStatus(raw: string | null | undefined): string {
  if (!raw) return raw ?? '';
  const key = raw.trim().toLowerCase();
  if (CANONICAL.has(key)) return key;
  return SYNONYMS[key] ?? key;
}

/** Payment-derived and terminal states may never be authored by a client. */
export function assertClientInvoiceStatus(
  raw: string | null | undefined,
): void {
  if (raw === undefined || raw === null) return;
  const status = normalizeInvoiceStatus(raw);
  if (!CLIENT_AUTHORED_INVOICE_STATUSES.includes(status as InvoiceStatus)) {
    throw new BadRequestException(
      `Invoice status ${status} must be derived from payments or a dedicated lifecycle action`,
    );
  }
}

/**
 * The single transition function for a payment or refund applied to an invoice.
 *   nothing paid (or fully reversed) → pending
 *   covered after rounding both values to stored cents, or overpaid → paid
 *   something in between → partial
 * Replaces the per-call-site ternaries that diverged on overpayment handling
 * and on the partial/partially_paid spelling.
 */
export function invoiceStatusForPaid(
  amountPaid: Prisma.Decimal.Value | null | undefined,
  totalAmount: Prisma.Decimal.Value | null | undefined,
): InvoiceStatus {
  const exact = (
    value: Prisma.Decimal.Value | null | undefined,
  ): Prisma.Decimal => {
    try {
      const parsed = new Prisma.Decimal(value ?? 0);
      return parsed.isFinite()
        ? parsed.toDecimalPlaces(2)
        : new Prisma.Decimal(0);
    } catch {
      return new Prisma.Decimal(0);
    }
  };
  const paid = exact(amountPaid);
  const total = exact(totalAmount);
  // Covered (or overpaid, or a zero-balance invoice) ⇒ paid. Checked before the
  // pending guard so a $0 invoice settles as paid rather than pending.
  // Integer cents matter: 10.11 - 10.10 is 0.009999… as a JS float, which used
  // to mark a still-owing one-cent invoice paid and hide it from collections.
  if (paid.greaterThanOrEqualTo(total)) return 'paid';
  if (paid.lessThanOrEqualTo(0)) return 'pending'; // nothing paid yet, or fully reversed
  return 'partial';
}

/**
 * Guard the generic invoice PATCH against illegal BACKWARD status transitions on
 * an invoice that has already collected money. The DTO's `@IsIn` + the
 * TERMINAL_CREDIT_STATUSES source-CAS only stop written-off invoices from being
 * resurrected; they do NOT stop a fully-`paid` (or `partial`) invoice from being
 * silently downgraded to `draft`/`pending`/`overdue` via a plain status edit —
 * which either erases collected revenue from every report (`draft` is excluded
 * from OUTSTANDING + collected denominators) or re-lists a paid invoice as owing
 * and re-duns a payer who already paid. Those transitions must go through the
 * dedicated refund/void/write-off flow, never a generic PATCH.
 *
 * Throws BadRequestException on an illegal transition; a no-op or an
 * operator-managed transition such as pending→overdue passes. `amountPaid` is
 * the invoice's CURRENT collected total (before this PATCH).
 */
export function assertGenericInvoiceTransition(
  fromStatus: string | null | undefined,
  toStatus: string | null | undefined,
  amountPaid: Prisma.Decimal.Value | null | undefined,
): void {
  if (toStatus === undefined || toStatus === null) return; // status not changing
  const from = normalizeInvoiceStatus(fromStatus ?? '');
  const to = normalizeInvoiceStatus(String(toStatus));
  if (from === to) return; // no transition
  assertClientInvoiceStatus(to);
  const paid = new Prisma.Decimal(amountPaid ?? 0);
  // A fully-paid invoice is settled: its only exits are refund/void (dedicated
  // endpoints). The generic PATCH must never downgrade it to an earlier/owing
  // status (hides collected revenue OR re-duns a paid payer).
  if (from === 'paid') {
    throw new BadRequestException(
      'Invoice is paid — reverse it through the refund or void flow, not a status edit',
    );
  }
  // `draft` is pre-obligation (excluded from outstanding + collected reports).
  // An invoice that has collected any money must never revert to draft — that
  // erases the collected amount from every report.
  if (to === 'draft' && (from === 'partial' || paid.greaterThan(0))) {
    throw new BadRequestException(
      'Invoice has payments recorded and cannot be reverted to draft',
    );
  }
}
