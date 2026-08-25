// Post-reservation revalidation for mobile-money subscription collections.
//
// Bug class (F1264): every mobile-money initiator reads the invoice status and
// its completed-payment coverage BEFORE it takes the per-tenant/invoice lock and
// inserts the single pending row. The partial unique index
// (20260814193500_one_pending_subscription_collection_per_invoice.sql) is scoped
// `WHERE status = 'pending'`, and neither webhook settlement nor backend cleanup
// takes the initiator's lock. So a settlement that commits in that window turns
// the old pending row 'completed' and the invoice 'paid'
// (20260731203000_preserve_late_mobile_money_receipts.sql), freeing the pending
// slot — and the initiator then reserves and dispatches a SECOND live provider
// collection for a balance that no longer exists. The late-receipt path can only
// label the second receipt refund_required after the payer has been debited.
//
// The Stripe path already closes this by locking the invoice and recomputing
// coverage inside one transaction
// (20260814220000_atomic_stripe_subscription_lifecycle.sql). Mobile money has no
// such RPC deployed, and an edge function that called a not-yet-applied RPC
// would fail every payment (42 migrations are unapplied), so the equivalent
// check is done here: once the durable pending row is held, re-read the invoice
// and its coverage and refuse to dispatch unless the balance is still exactly
// what was reserved.
//
// supabase-js resolves with `{ error }` and never throws, so every read result
// is inspected explicitly and anything unverifiable aborts before dispatch — an
// outage must never be rendered as "nothing was paid yet".
import { isTerminalInvoiceStatus } from "./payable-status.ts";
import {
  decimalMinorUnits,
  type DecimalMoneyString,
  subtractDecimalMoney,
} from "../_shared/exact-money.ts";

type DbError = { code?: string; message?: string } | null;

export interface ReservedInvoiceSnapshot {
  status?: string | null;
  total_amount?: DecimalMoneyString | null;
  currency?: string | null;
}

export interface CompletedPaymentAmount {
  amount: DecimalMoneyString;
}

export type OutstandingRevalidation =
  | { outcome: "unchanged"; outstanding: DecimalMoneyString }
  | { outcome: "settled"; reason: string }
  | { outcome: "changed"; outstanding: DecimalMoneyString; reason: string }
  | { outcome: "currency_changed"; reason: string }
  | { outcome: "unverifiable"; reason: string };

/**
 * Outstanding balance as an exact Decimal(…,2) transport string.
 */
export function computeOutstandingBalance(
  totalAmount: DecimalMoneyString | null | undefined,
  completedPayments: ReadonlyArray<CompletedPaymentAmount> | null | undefined,
): DecimalMoneyString | null {
  return subtractDecimalMoney(
    totalAmount,
    (completedPayments ?? []).map((row) => row.amount),
  );
}

/**
 * Re-derive the invoice's payability and outstanding balance AFTER the pending
 * reservation is held, and report whether the reserved charge is still valid.
 *
 * `readCompletedPayments` must use the SAME filter as the initiator's pre-read
 * so the two sums are comparable; a filter change would report a permanent
 * "changed" and block legitimate payments.
 */
export async function revalidateReservedOutstanding(options: {
  expectedOutstanding: DecimalMoneyString;
  /**
   * The provider's settlement-currency guard. The pre-reservation guard ran on a
   * snapshot read outside the lock, so re-check it here: the amount dispatched
   * below carries a hardcoded provider currency and must never be sent for an
   * invoice that is no longer denominated in it.
   */
  isSupportedCurrency: (currency?: string | null) => boolean;
  readInvoice: () => PromiseLike<
    { data: ReservedInvoiceSnapshot | null; error: DbError }
  >;
  readCompletedPayments: () => PromiseLike<
    { data: CompletedPaymentAmount[] | null; error: DbError }
  >;
}): Promise<OutstandingRevalidation> {
  const invoice = await options.readInvoice();
  if (invoice.error) {
    return {
      outcome: "unverifiable",
      reason: invoice.error.message ?? "reserved invoice re-read failed",
    };
  }
  if (!invoice.data) {
    return {
      outcome: "unverifiable",
      reason: "reserved invoice was no longer readable for this tenant",
    };
  }
  if (isTerminalInvoiceStatus(invoice.data.status)) {
    return {
      outcome: "settled",
      reason: `invoice reached terminal status ${
        String(invoice.data.status).toLowerCase()
      } while the collection was being prepared`,
    };
  }

  if (!options.isSupportedCurrency(invoice.data.currency)) {
    return {
      outcome: "currency_changed",
      reason:
        "invoice is no longer denominated in a currency this provider settles",
    };
  }

  const completed = await options.readCompletedPayments();
  if (completed.error) {
    return {
      outcome: "unverifiable",
      reason: completed.error.message ??
        "completed subscription payment re-read failed",
    };
  }
  if (!completed.data) {
    return {
      outcome: "unverifiable",
      reason: "completed subscription payments were not readable",
    };
  }

  const outstanding = computeOutstandingBalance(
    invoice.data.total_amount,
    completed.data,
  );
  if (outstanding === null) {
    return {
      outcome: "unverifiable",
      reason: "outstanding balance did not resolve to a finite amount",
    };
  }
  const outstandingMinor = decimalMinorUnits(outstanding);
  if (outstandingMinor === null) {
    return {
      outcome: "unverifiable",
      reason: "outstanding balance did not resolve to a finite amount",
    };
  }
  if (outstandingMinor <= 0n) {
    return {
      outcome: "settled",
      reason:
        "invoice became fully covered by completed payments while the collection was being prepared",
    };
  }
  if (outstanding !== options.expectedOutstanding) {
    return {
      outcome: "changed",
      outstanding,
      reason:
        `outstanding balance moved from ${options.expectedOutstanding} to ${outstanding} while the collection was being prepared`,
    };
  }
  return { outcome: "unchanged", outstanding };
}

/**
 * Response for a revalidation that must abort dispatch. Reuses the codes these
 * functions already return: INVOICE_NOT_PAYABLE (409) for a settled invoice and
 * PAYMENT_PRECHECK_FAILED (503) for an unverifiable precondition.
 */
export function reservationRevalidationFailure(
  revalidation: OutstandingRevalidation,
): { status: number; body: { error: string; code: string } } {
  switch (revalidation.outcome) {
    case "settled":
      return {
        status: 409,
        body: {
          error: "Invoice was settled while this payment was being prepared",
          code: "INVOICE_NOT_PAYABLE",
        },
      };
    case "changed":
      return {
        status: 409,
        body: {
          error:
            "The invoice balance changed while this payment was being prepared; please retry",
          code: "PAYMENT_BALANCE_CHANGED",
        },
      };
    case "currency_changed":
      // Same code/status as the pre-reservation guard so clients need no new
      // handling: the invoice must be routed to card/Stripe instead.
      return {
        status: 400,
        body: {
          error:
            "This invoice is no longer denominated in a currency this provider supports; use card/Stripe for this invoice.",
          code: "CURRENCY_NOT_SUPPORTED",
        },
      };
    case "unverifiable":
      return {
        status: 503,
        body: {
          error: "Could not verify prior payments; please retry",
          code: "PAYMENT_PRECHECK_FAILED",
        },
      };
    default:
      throw new Error(
        "reservationRevalidationFailure called for an unchanged revalidation",
      );
  }
}
