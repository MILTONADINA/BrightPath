// Regression + preservation tests for F1264: a settling mobile-money callback
// could release the single 'pending'-scoped collection slot between an
// initiator's stale invoice/coverage read and its provider dispatch, so the
// initiator reserved and charged the full outstanding balance a second time.
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/initiate-mpesa-payment/outstanding-revalidation_test.ts
import {
  assert,
  assertEquals,
  assertFalse,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import type { IdentifierLockStore } from "../_shared/identifier-rate-limit.ts";
import {
  decimalMinorUnits,
  type DecimalMoneyString,
  positiveWholeProviderUnits,
  type ProviderInteger,
} from "../_shared/exact-money.ts";
import {
  requireExactSubscriptionReservationWrite,
  reserveSubscriptionCollection,
  type SubscriptionCollectionInsert,
} from "../_shared/subscription-collection-reservation.ts";
import { isMpesaSupportedCurrency } from "./currency-guard.ts";
import { isWholeKesAmount } from "./whole-kes.ts";
import { isTerminalInvoiceStatus } from "./payable-status.ts";
import {
  computeOutstandingBalance,
  type OutstandingRevalidation,
  reservationRevalidationFailure,
  revalidateReservedOutstanding,
} from "./outstanding-revalidation.ts";

const TENANT = "tenant-f1264";
const INVOICE = "invoice-f1264";

// --------------------------------------------------------------------------
// computeOutstandingBalance
// --------------------------------------------------------------------------

Deno.test("computeOutstandingBalance mirrors the initiators' 2dp formula", () => {
  // @db.Decimal columns arrive as JSON strings; distinct tagged values so a
  // wrong-source amount cannot coincidentally match.
  assertEquals(computeOutstandingBalance("480.50", []), "480.50");
  assertEquals(
    computeOutstandingBalance("480.50", [{ amount: "130.25" }]),
    "350.25",
  );
  assertEquals(
    computeOutstandingBalance("480.50", [
      { amount: "130.25" },
      { amount: "350.25" },
    ]),
    "0.00",
  );
  // Null/undefined coverage must NOT be read as "nothing paid yet" by callers;
  // the revalidation treats an unreadable list as unverifiable (below).
  assertEquals(computeOutstandingBalance("480.50", null), "480.50");
});

// --------------------------------------------------------------------------
// revalidateReservedOutstanding
// --------------------------------------------------------------------------

function readers(options: {
  invoice?: {
    status?: string | null;
    total_amount?: DecimalMoneyString | null;
    currency?: string | null;
  };
  invoiceError?: { message: string } | null;
  completed?: Array<{ amount: DecimalMoneyString }> | null;
  completedError?: { message: string } | null;
}) {
  return {
    isSupportedCurrency: isMpesaSupportedCurrency,
    readInvoice: () =>
      Promise.resolve({
        data: options.invoiceError ? null : (options.invoice ?? null),
        error: options.invoiceError ?? null,
      }),
    readCompletedPayments: () =>
      Promise.resolve({
        // `completed: null` must reach the helper as a genuine null payload (an
        // unreadable list), not be silently defaulted to an empty array.
        data: options.completedError
          ? null
          : ("completed" in options ? (options.completed ?? null) : []),
        error: options.completedError ?? null,
      }),
  };
}

Deno.test("PRESERVATION: an untouched invoice keeps its reserved balance", async () => {
  const result = await revalidateReservedOutstanding({
    expectedOutstanding: "350.25",
    ...readers({
      invoice: { status: "sent", total_amount: "480.50", currency: "KES" },
      completed: [{ amount: "130.25" }],
    }),
  });
  assertEquals(result, { outcome: "unchanged", outstanding: "350.25" });
});

Deno.test("REGRESSION: an invoice that turned terminal during the window is settled", async () => {
  for (const status of ["paid", "PAID", "cancelled", "void", "refunded"]) {
    const result = await revalidateReservedOutstanding({
      expectedOutstanding: "480.50",
      ...readers({
        // The settlement RPC flips the pending row to completed AND the invoice
        // to paid, so the coverage read may lag behind the status read.
        invoice: { status, total_amount: "480.50", currency: "KES" },
        completed: [],
      }),
    });
    assertEquals(result.outcome, "settled", `status ${status} must abort`);
  }
});

Deno.test("REGRESSION: coverage that caught up with the total is settled", async () => {
  const result = await revalidateReservedOutstanding({
    expectedOutstanding: "480.50",
    ...readers({
      invoice: { status: "sent", total_amount: "480.50", currency: "KES" },
      completed: [{ amount: "480.50" }],
    }),
  });
  assertEquals(result.outcome, "settled");
});

Deno.test("REGRESSION: a partial settlement during the window reports changed", async () => {
  const result = await revalidateReservedOutstanding({
    expectedOutstanding: "480.50",
    ...readers({
      invoice: { status: "partial", total_amount: "480.50", currency: "KES" },
      completed: [{ amount: "130.25" }],
    }),
  });
  assertEquals(result, {
    outcome: "changed",
    outstanding: "350.25",
    reason:
      "outstanding balance moved from 480.50 to 350.25 while the collection was being prepared",
  });
});

Deno.test("REGRESSION: an invoice re-denominated during the window is not charged", async () => {
  // The pre-reservation currency guard ran on a snapshot read outside the lock;
  // the dispatched amount carries a hardcoded provider currency.
  for (const currency of ["USD", null, "", "UGX"]) {
    const result = await revalidateReservedOutstanding({
      expectedOutstanding: "480.50",
      ...readers({
        invoice: { status: "sent", total_amount: "480.50", currency },
        completed: [],
      }),
    });
    assertEquals(
      result.outcome,
      "currency_changed",
      `currency ${String(currency)} must abort`,
    );
  }
});

Deno.test("an outage is never rendered as a payable balance (fail closed)", async () => {
  const invoiceOutage = await revalidateReservedOutstanding({
    expectedOutstanding: "480.50",
    ...readers({ invoiceError: { message: "invoice read exploded" } }),
  });
  assertEquals(invoiceOutage.outcome, "unverifiable");

  const coverageOutage = await revalidateReservedOutstanding({
    expectedOutstanding: "480.50",
    ...readers({
      invoice: { status: "sent", total_amount: "480.50", currency: "KES" },
      completedError: { message: "coverage read exploded" },
    }),
  });
  assertEquals(coverageOutage.outcome, "unverifiable");

  const vanished = await revalidateReservedOutstanding({
    expectedOutstanding: "480.50",
    ...readers({ invoice: undefined, completed: [] }),
  });
  assertEquals(vanished.outcome, "unverifiable");

  const unreadableCoverage = await revalidateReservedOutstanding({
    expectedOutstanding: "480.50",
    ...readers({
      invoice: { status: "sent", total_amount: "480.50", currency: "KES" },
      completed: null,
    }),
  });
  assertEquals(unreadableCoverage.outcome, "unverifiable");

  const nonNumeric = await revalidateReservedOutstanding({
    expectedOutstanding: "480.50",
    ...readers({
      invoice: {
        status: "sent",
        total_amount: "not-a-decimal",
        currency: "KES",
      },
      completed: [],
    }),
  });
  assertEquals(nonNumeric.outcome, "unverifiable");
});

// --------------------------------------------------------------------------
// reservationRevalidationFailure
// --------------------------------------------------------------------------

Deno.test("abort outcomes map to the functions' existing response codes", () => {
  assertEquals(
    reservationRevalidationFailure({ outcome: "settled", reason: "r" }),
    {
      status: 409,
      body: {
        error: "Invoice was settled while this payment was being prepared",
        code: "INVOICE_NOT_PAYABLE",
      },
    },
  );
  assertEquals(
    reservationRevalidationFailure({
      outcome: "changed",
      outstanding: "350.25",
      reason: "r",
    }),
    {
      status: 409,
      body: {
        error:
          "The invoice balance changed while this payment was being prepared; please retry",
        code: "PAYMENT_BALANCE_CHANGED",
      },
    },
  );
  assertEquals(
    reservationRevalidationFailure({
      outcome: "currency_changed",
      reason: "r",
    }),
    {
      status: 400,
      body: {
        error:
          "This invoice is no longer denominated in a currency this provider supports; use card/Stripe for this invoice.",
        code: "CURRENCY_NOT_SUPPORTED",
      },
    },
  );
  assertEquals(
    reservationRevalidationFailure({ outcome: "unverifiable", reason: "r" }),
    {
      status: 503,
      body: {
        error: "Could not verify prior payments; please retry",
        code: "PAYMENT_PRECHECK_FAILED",
      },
    },
  );
  assertThrows(() =>
    reservationRevalidationFailure(
      { outcome: "unchanged", outstanding: "1.00" } as OutstandingRevalidation,
    )
  );
});

// --------------------------------------------------------------------------
// End-to-end initiator sequence (real reservation + real revalidation)
// --------------------------------------------------------------------------

interface PaymentRow {
  id: string;
  tenant_id: string;
  invoice_id: string;
  amount: DecimalMoneyString;
  currency: string;
  payment_method: string;
  payment_reference: string;
  status: string;
}

class MemoryLockStore implements IdentifierLockStore {
  rows = new Map<string, { key: string; path: string }>();
  insert(row: { key: string; path: string }) {
    if (this.rows.has(row.key)) {
      return Promise.resolve({
        data: null,
        error: { code: "23505", message: "duplicate lock" },
      });
    }
    this.rows.set(row.key, row);
    return Promise.resolve({ data: [{ key: row.key }], error: null });
  }
  deleteExpired() {
    return Promise.resolve({ data: [], error: null });
  }
  release(key: string, ownerPath: string) {
    const row = this.rows.get(key);
    if (!row || row.path !== ownerPath) {
      return Promise.resolve({ data: [], error: null });
    }
    this.rows.delete(key);
    return Promise.resolve({ data: [{ key }], error: null });
  }
}

class MemoryBilling {
  invoice = {
    status: "sent" as string,
    total_amount: "481.00" as string,
    currency: "KES" as string | null,
  };
  payments: PaymentRow[] = [];
  nextId = 1;

  /** Emulates settle_mobile_money_receipt: pending -> completed, invoice paid. */
  settlePendingReceipt() {
    const row = this.payments.find((p) => p.status === "pending");
    assert(row, "fixture must have a pending row to settle");
    row.status = "completed";
    this.invoice.status = "paid";
  }

  /** Emulates an out-of-band completed receipt (e.g. Stripe/manual capture). */
  recordOutOfBandSettlement(amount: string) {
    this.payments.push({
      id: `out-of-band-${this.nextId++}`,
      tenant_id: TENANT,
      invoice_id: INVOICE,
      amount,
      currency: "KES",
      payment_method: "stripe",
      payment_reference: "out-of-band-receipt",
      status: "completed",
    });
    this.invoice.status = "paid";
  }

  readInvoice() {
    return Promise.resolve({
      data: {
        status: this.invoice.status,
        total_amount: this.invoice.total_amount,
        currency: this.invoice.currency,
      },
      error: null,
    });
  }

  readCompleted() {
    return Promise.resolve({
      data: this.payments
        .filter((p) => p.invoice_id === INVOICE && p.status === "completed")
        .map((p) => ({ amount: p.amount })),
      error: null,
    });
  }

  readPending() {
    return Promise.resolve({
      data: this.payments
        .filter((p) =>
          p.tenant_id === TENANT && p.invoice_id === INVOICE &&
          p.status === "pending"
        )
        .slice(0, 1)
        .map((p) => ({ id: p.id, payment_reference: p.payment_reference })),
      error: null,
    });
  }

  readReservation(reference: string) {
    return Promise.resolve({
      data: this.payments
        .filter((p) =>
          p.tenant_id === TENANT && p.invoice_id === INVOICE &&
          p.payment_reference === reference && p.status === "pending"
        )
        .map((p) => ({ id: p.id, payment_reference: p.payment_reference })),
      error: null,
    });
  }

  insertPending(row: SubscriptionCollectionInsert) {
    if (
      this.payments.some((p) =>
        p.tenant_id === row.tenant_id && p.invoice_id === row.invoice_id &&
        p.status === "pending"
      )
    ) {
      return Promise.resolve({
        data: null,
        error: { code: "23505", message: "one pending collection per invoice" },
      });
    }
    const inserted: PaymentRow = { id: `reservation-${this.nextId++}`, ...row };
    this.payments.push(inserted);
    return Promise.resolve({
      data: { id: inserted.id, payment_reference: inserted.payment_reference },
      error: null,
    });
  }

  retire(id: string, reference: string) {
    const row = this.payments.find((p) =>
      p.id === id && p.tenant_id === TENANT &&
      p.payment_reference === reference && p.status === "pending"
    );
    if (!row) return Promise.resolve({ data: [], error: null });
    row.status = "failed";
    return Promise.resolve({ data: [{ id: row.id }], error: null });
  }
}

interface InitiatorOutcome {
  status: number;
  code?: string;
  dispatched: Array<{ amount: ProviderInteger; currency: string }>;
}

/**
 * Faithful reproduction of the shared mobile-money initiator order:
 * pre-read invoice + coverage -> reserve the single pending slot -> revalidate
 * -> dispatch. `settleDuringWindow` commits a concurrent settlement in the exact
 * gap the finding describes (after the reads, before the reservation).
 */
async function runInitiator(
  db: MemoryBilling,
  options: { settleDuringWindow?: () => void; lockStore?: MemoryLockStore } =
    {},
): Promise<InitiatorOutcome> {
  const dispatched: Array<{ amount: ProviderInteger; currency: string }> = [];

  const invoiceRead = await db.readInvoice();
  if (isTerminalInvoiceStatus(invoiceRead.data.status)) {
    return { status: 409, code: "INVOICE_NOT_PAYABLE", dispatched };
  }
  const coverage = await db.readCompleted();
  const amount = computeOutstandingBalance(
    invoiceRead.data.total_amount,
    coverage.data,
  );
  const amountMinor = amount === null ? null : decimalMinorUnits(amount);
  if (amountMinor === null || amountMinor <= 0n) {
    return { status: 409, code: "INVOICE_NOT_PAYABLE", dispatched };
  }
  if (!isMpesaSupportedCurrency(invoiceRead.data.currency)) {
    return { status: 400, code: "CURRENCY_NOT_SUPPORTED", dispatched };
  }
  const providerAmount = positiveWholeProviderUnits(amount);
  if (providerAmount === null || !isWholeKesAmount(providerAmount)) {
    return { status: 400, code: "WHOLE_KES_REQUIRED", dispatched };
  }

  options.settleDuringWindow?.();

  const reference = `mpesa-reservation:${db.nextId}-test`;
  const reservation = await reserveSubscriptionCollection({
    lockStore: options.lockStore ?? new MemoryLockStore(),
    tenantId: TENANT,
    invoiceId: INVOICE,
    amount,
    currency: "KES",
    paymentMethod: "mpesa",
    paymentReference: reference,
    readPending: () => db.readPending(),
    readReservation: () => db.readReservation(reference),
    insertPending: (row) => db.insertPending(row),
  });
  if (!reservation.allowed) {
    return { status: 429, code: "PAYMENT_COOLDOWN", dispatched };
  }
  const reserved = reservation.value;

  const revalidation = await revalidateReservedOutstanding({
    expectedOutstanding: amount,
    isSupportedCurrency: isMpesaSupportedCurrency,
    readInvoice: () => db.readInvoice(),
    readCompletedPayments: () => db.readCompleted(),
  });
  if (revalidation.outcome !== "unchanged") {
    const retired = await db.retire(reserved.id, reference);
    requireExactSubscriptionReservationWrite(retired, reserved.id, "test");
    const failure = reservationRevalidationFailure(revalidation);
    return { status: failure.status, code: failure.body.code, dispatched };
  }

  dispatched.push({ amount: providerAmount, currency: "KES" });
  return { status: 200, dispatched };
}

Deno.test("REGRESSION: a settlement committing in the reserve window blocks the second live collection", async () => {
  const db = new MemoryBilling();
  // A live M-Pesa prompt is already outstanding for the full balance.
  const first = await runInitiator(db);
  assertEquals(first.status, 200);
  assert(first.dispatched.length === 1, "the first attempt must dispatch once");
  assertEquals(first.dispatched[0], { amount: 481, currency: "KES" });

  // Second initiator: reads the stale full balance, then that first collection's
  // webhook settles the invoice and frees the 'pending'-scoped slot.
  const second = await runInitiator(db, {
    settleDuringWindow: () => db.settlePendingReceipt(),
  });

  assertEquals(second.dispatched.length, 0, "no second provider debit");
  assertEquals(second.status, 409);
  assertEquals(second.code, "INVOICE_NOT_PAYABLE");

  // The reservation it took must not be left squatting the invoice slot.
  const reserved = db.payments.filter((p) => p.payment_method === "mpesa");
  assert(reserved.length === 2, "both attempts inserted a row");
  assertEquals(reserved[0].status, "completed");
  assertEquals(reserved[1].status, "failed");
  assertFalse(
    db.payments.some((p) => p.status === "pending"),
    "no pending row may be stranded on the settled invoice",
  );
});

Deno.test("REGRESSION: an out-of-band settlement in the window also blocks dispatch", async () => {
  const db = new MemoryBilling();
  const outcome = await runInitiator(db, {
    settleDuringWindow: () => db.recordOutOfBandSettlement("481.00"),
  });
  assertEquals(outcome.dispatched.length, 0);
  assertEquals(outcome.status, 409);
  assertEquals(outcome.code, "INVOICE_NOT_PAYABLE");
});

Deno.test("REGRESSION: an invoice re-denominated in the window is never dispatched as KES", async () => {
  const db = new MemoryBilling();
  const outcome = await runInitiator(db, {
    settleDuringWindow: () => {
      db.invoice.currency = "USD";
    },
  });
  assertEquals(outcome.dispatched.length, 0);
  assertEquals(outcome.status, 400);
  assertEquals(outcome.code, "CURRENCY_NOT_SUPPORTED");
  assertFalse(
    db.payments.some((p) => p.status === "pending"),
    "the reservation must be retired, not left holding the invoice slot",
  );
});

Deno.test("PRESERVATION: an undisturbed invoice still charges the outstanding balance once", async () => {
  const db = new MemoryBilling();
  const outcome = await runInitiator(db);
  assertEquals(outcome.status, 200);
  assert(
    outcome.dispatched.length === 1,
    "the legitimate caller must dispatch",
  );
  assertEquals(outcome.dispatched[0], { amount: 481, currency: "KES" });
  const pending = db.payments.filter((p) => p.status === "pending");
  assert(
    pending.length === 1,
    "the reservation stays pending for the callback",
  );
  assertEquals(pending[0].amount, "481.00");
});

Deno.test("REGRESSION: a fractional KES balance is rejected without rounding or reserving", async () => {
  const db = new MemoryBilling();
  db.invoice.total_amount = "480.50";
  const outcome = await runInitiator(db);
  assertEquals(outcome.status, 400);
  assertEquals(outcome.code, "WHOLE_KES_REQUIRED");
  assertEquals(outcome.dispatched, []);
  assertEquals(db.payments, []);
});

Deno.test("PRESERVATION: a partial invoice still charges only the remainder", async () => {
  const db = new MemoryBilling();
  db.payments.push({
    id: "earlier-completed",
    tenant_id: TENANT,
    invoice_id: INVOICE,
    amount: "131.00",
    currency: "KES",
    payment_method: "mpesa",
    payment_reference: "earlier-receipt",
    status: "completed",
  });
  db.invoice.status = "partial";

  const outcome = await runInitiator(db);
  assertEquals(outcome.status, 200);
  assert(outcome.dispatched.length === 1, "a top-up must still be dispatched");
  // 481.00 - 131.00 = 350 whole KES, preserved exactly.
  assertEquals(outcome.dispatched[0], { amount: 350, currency: "KES" });
});

Deno.test("PRESERVATION: an in-flight (uncommitted) settlement still yields the 429 cooldown", async () => {
  const db = new MemoryBilling();
  const first = await runInitiator(db);
  assertEquals(first.status, 200);

  // The settlement has NOT committed: the pending row is still pending, so the
  // pre-existing reservation guard rejects before any revalidation.
  const second = await runInitiator(db);
  assertEquals(second.dispatched.length, 0);
  assertEquals(second.status, 429);
  assertEquals(second.code, "PAYMENT_COOLDOWN");
});

// --------------------------------------------------------------------------
// Wiring: the deployed M-Pesa initiator must apply the revalidation
// --------------------------------------------------------------------------

const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("initiate-mpesa-payment revalidates after reserving and before the STK push", () => {
  const reserveAt = src.indexOf("reserveSubscriptionCollection({");
  const revalidateAt = src.indexOf("revalidateReservedOutstanding({");
  const dispatchAt = src.indexOf("/mpesa/stkpush/v1/processrequest");
  assert(reserveAt > 0, "the reservation must exist");
  assert(
    revalidateAt > reserveAt,
    "revalidation must run AFTER the pending row is held",
  );
  assert(
    dispatchAt > revalidateAt,
    "revalidation must run BEFORE the live STK push",
  );
  assert(
    src.includes("expectedOutstanding: outstandingAmount"),
    "the reserved outstanding balance must be the compared expectation",
  );
  assert(
    src.includes("isSupportedCurrency: isMpesaSupportedCurrency"),
    "the re-read must be re-checked against the KES settlement guard",
  );
  const block = src.slice(revalidateAt, revalidateAt + 900);
  assert(
    block.includes('.from("subscription_invoices")') &&
      block.includes('.eq("tenant_id", userTenantId ?? "")'),
    "the invoice re-read must stay tenant-scoped (service_role bypasses RLS)",
  );
  assert(
    block.includes('.eq("status", "completed")'),
    "the coverage re-read must mirror the pre-read's completed filter",
  );
  const retireAt = src.indexOf(
    "M-Pesa reservation revalidation",
    revalidateAt,
  );
  assert(
    retireAt > revalidateAt && retireAt < dispatchAt,
    "an aborted dispatch must retire the reservation it took, before dispatch",
  );
  assert(
    src.lastIndexOf("retireDefiniteFailure(", retireAt) > revalidateAt,
    "the revalidation abort must call retireDefiniteFailure",
  );
  const failureAt = src.indexOf(
    "reservationRevalidationFailure(revalidation)",
    revalidateAt,
  );
  assert(
    failureAt > revalidateAt && failureAt < dispatchAt,
    "the abort must return the mapped failure response before dispatch",
  );
});
