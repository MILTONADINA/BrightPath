import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import type { IdentifierLockStore } from "../_shared/identifier-rate-limit.ts";
import {
  reserveSubscriptionCollection,
  type SubscriptionCollectionInsert,
} from "../_shared/subscription-collection-reservation.ts";
import {
  buildStripeSubscriptionCollectionReference,
  handoffStripeSubscriptionCollection,
  retireStripeSubscriptionCollection,
  type StripeSubscriptionCollectionIdentity,
  type StripeSubscriptionCollectionStore,
  stripeSubscriptionReservationKey,
} from "./subscription-collection-lifecycle.ts";
import type { DecimalMoneyString } from "../_shared/exact-money.ts";

Deno.test("local Stripe references preserve the exact provider idempotency key", () => {
  const reference = buildStripeSubscriptionCollectionReference(
    "intent-handoff-tagged-431",
  );
  assertEquals(reference, "stripe-reservation:intent-handoff-tagged-431");
  assertEquals(
    stripeSubscriptionReservationKey(reference),
    "intent-handoff-tagged-431",
  );
  assertEquals(stripeSubscriptionReservationKey("pi_real_431"), null);
});

type LedgerRow = Omit<SubscriptionCollectionInsert, "status"> & {
  id: string;
  status: "pending" | "failed" | "cancelled";
  processed_at?: string;
};

class MemoryLockStore implements IdentifierLockStore {
  private rows = new Map<string, { path: string }>();

  insert(row: {
    key: string;
    method: string;
    path: string;
    expires_at: string;
  }) {
    if (this.rows.has(row.key)) {
      return Promise.resolve({
        data: null,
        error: { code: "23505", message: "duplicate lock" },
      });
    }
    this.rows.set(row.key, { path: row.path });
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

function collectionStore(rows: LedgerRow[]): StripeSubscriptionCollectionStore {
  const exactPending = (identity: StripeSubscriptionCollectionIdentity) =>
    rows.filter((row) =>
      row.id === identity.id &&
      row.tenant_id === identity.tenantId &&
      row.invoice_id === identity.invoiceId &&
      row.payment_reference === identity.localReference &&
      row.status === "pending"
    );

  return {
    handoff(identity, providerReference) {
      const matches = exactPending(identity);
      for (const row of matches) row.payment_reference = providerReference;
      return Promise.resolve({
        data: matches.map(({ id }) => ({ id })),
        error: null,
      });
    },
    retire(identity, status, processedAt) {
      const matches = exactPending(identity);
      for (const row of matches) {
        row.status = status;
        row.processed_at = processedAt;
      }
      return Promise.resolve({
        data: matches.map(({ id }) => ({ id })),
        error: null,
      });
    },
  };
}

function reservationOptions(input: {
  rows: LedgerRow[];
  lockStore: IdentifierLockStore;
  tenantId: string;
  invoiceId: string;
  paymentMethod: string;
  paymentReference: string;
  amount: DecimalMoneyString;
}) {
  return {
    lockStore: input.lockStore,
    tenantId: input.tenantId,
    invoiceId: input.invoiceId,
    amount: input.amount,
    currency: "KES",
    paymentMethod: input.paymentMethod,
    paymentReference: input.paymentReference,
    readPending: () =>
      Promise.resolve({
        data: input.rows
          .filter((row) =>
            row.tenant_id === input.tenantId &&
            row.invoice_id === input.invoiceId &&
            row.status === "pending"
          )
          .slice(0, 2)
          .map(({ id, payment_reference }) => ({ id, payment_reference })),
        error: null,
      }),
    readReservation: () =>
      Promise.resolve({
        data: input.rows
          .filter((row) =>
            row.tenant_id === input.tenantId &&
            row.invoice_id === input.invoiceId &&
            row.payment_reference === input.paymentReference &&
            row.status === "pending"
          )
          .slice(0, 2)
          .map(({ id, payment_reference }) => ({ id, payment_reference })),
        error: null,
      }),
    insertPending: (row: SubscriptionCollectionInsert) => {
      const persisted: LedgerRow = {
        ...row,
        id: `ledger-row-${input.rows.length + 1}`,
      };
      input.rows.push(persisted);
      return Promise.resolve({
        data: {
          id: persisted.id,
          payment_reference: persisted.payment_reference,
        },
        error: null,
      });
    },
  };
}

async function initiateStripe(input: {
  rows: LedgerRow[];
  lockStore: IdentifierLockStore;
  tenantId: string;
  invoiceId: string;
  localReference: string;
  providerReference: string;
  providerAttempts: string[];
  authorizedProviderCalls: string[];
  terminalStatus?: "failed" | "cancelled";
}) {
  const reservation = await reserveSubscriptionCollection(
    reservationOptions({
      ...input,
      paymentMethod: "card",
      paymentReference: input.localReference,
      amount: "431",
    }),
  );
  if (!reservation.allowed) {
    return { status: 409, code: "PAYMENT_IN_PROGRESS" };
  }

  const identity = {
    id: reservation.value.id,
    tenantId: input.tenantId,
    invoiceId: input.invoiceId,
    localReference: input.localReference,
  };
  input.providerAttempts.push(input.providerReference);
  if (input.terminalStatus) {
    await retireStripeSubscriptionCollection(
      collectionStore(input.rows),
      identity,
      input.terminalStatus,
      "2026-08-14T16:31:00.000Z",
    );
    return { status: 402, code: "PAYMENT_DECLINED" };
  }

  input.authorizedProviderCalls.push(input.providerReference);
  await handoffStripeSubscriptionCollection(
    collectionStore(input.rows),
    identity,
    input.providerReference,
  );
  return { status: 200, code: "AUTHORIZED" };
}

Deno.test("a single Stripe collection reserves, authorizes, and persists one exact provider row", async () => {
  const rows: LedgerRow[] = [];
  const providerAttempts: string[] = [];
  const authorizedProviderCalls: string[] = [];
  const outcome = await initiateStripe({
    rows,
    lockStore: new MemoryLockStore(),
    tenantId: "tenant-single-431",
    invoiceId: "invoice-single-431",
    localReference: buildStripeSubscriptionCollectionReference(
      "stripe-intent-key-single-431",
    ),
    providerReference: "pi_single_tagged_431",
    providerAttempts,
    authorizedProviderCalls,
  });

  assertEquals(outcome, { status: 200, code: "AUTHORIZED" });
  assertEquals(providerAttempts, ["pi_single_tagged_431"]);
  assertEquals(authorizedProviderCalls.length, 1);
  assertEquals(authorizedProviderCalls, ["pi_single_tagged_431"]);
  assertEquals(rows.length, 1);
  assertEquals(rows[0], {
    id: "ledger-row-1",
    tenant_id: "tenant-single-431",
    invoice_id: "invoice-single-431",
    amount: "431",
    currency: "KES",
    payment_method: "card",
    payment_reference: "pi_single_tagged_431",
    status: "pending",
  });
});

Deno.test("a genuine Stripe retry succeeds after a declined or cancelled reservation is released", async () => {
  for (const terminalStatus of ["failed", "cancelled"] as const) {
    const rows: LedgerRow[] = [];
    const lockStore = new MemoryLockStore();
    const providerAttempts: string[] = [];
    const authorizedProviderCalls: string[] = [];
    const tenantId = `tenant-retry-${terminalStatus}-431`;
    const invoiceId = `invoice-retry-${terminalStatus}-431`;

    const first = await initiateStripe({
      rows,
      lockStore,
      tenantId,
      invoiceId,
      localReference: `stripe-reservation:${terminalStatus}-tagged-431`,
      providerReference: `pi_${terminalStatus}_tagged_431`,
      providerAttempts,
      authorizedProviderCalls,
      terminalStatus,
    });
    const retry = await initiateStripe({
      rows,
      lockStore,
      tenantId,
      invoiceId,
      localReference: `stripe-reservation:retry-${terminalStatus}-tagged-431`,
      providerReference: `pi_retry_${terminalStatus}_tagged_431`,
      providerAttempts,
      authorizedProviderCalls,
    });

    assertEquals(first, { status: 402, code: "PAYMENT_DECLINED" });
    assertEquals(retry, { status: 200, code: "AUTHORIZED" });
    assertEquals(providerAttempts.length, 2);
    assertEquals(authorizedProviderCalls.length, 1);
    assertEquals(authorizedProviderCalls, [
      `pi_retry_${terminalStatus}_tagged_431`,
    ]);
    assertEquals(rows.length, 2);
    assertEquals(rows[0].status, terminalStatus);
    assertEquals(
      rows[0].payment_reference,
      `stripe-reservation:${terminalStatus}-tagged-431`,
    );
    assertEquals(rows[0].processed_at, "2026-08-14T16:31:00.000Z");
    assertEquals(rows[1], {
      id: "ledger-row-2",
      tenant_id: tenantId,
      invoice_id: invoiceId,
      amount: "431",
      currency: "KES",
      payment_method: "card",
      payment_reference: `pi_retry_${terminalStatus}_tagged_431`,
      status: "pending",
    });
  }
});

Deno.test("a failed reference handoff retries one idempotent PaymentIntent and repairs the sentinel", async () => {
  const rows: LedgerRow[] = [{
    id: "ledger-handoff-tagged-431",
    tenant_id: "tenant-handoff-tagged-431",
    invoice_id: "invoice-handoff-tagged-431",
    amount: "431.00",
    currency: "USD",
    payment_method: "card",
    payment_reference: "stripe-reservation:key-handoff-tagged-431",
    status: "pending",
  }];
  const identity: StripeSubscriptionCollectionIdentity = {
    id: rows[0].id,
    tenantId: rows[0].tenant_id,
    invoiceId: rows[0].invoice_id,
    localReference: rows[0].payment_reference,
  };
  const providerObjects = new Map<string, string>();
  const providerAttempts: string[] = [];
  const createIdempotently = (key: string) => {
    providerAttempts.push(key);
    const existing = providerObjects.get(key);
    if (existing) return existing;
    const created = "pi_handoff_tagged_431";
    providerObjects.set(key, created);
    return created;
  };
  const providerReference = createIdempotently("key-handoff-tagged-431");
  const failingStore: StripeSubscriptionCollectionStore = {
    ...collectionStore(rows),
    handoff: () =>
      Promise.resolve({
        data: null,
        error: { message: "database handoff unavailable" },
      }),
  };

  await assertRejects(
    () =>
      handoffStripeSubscriptionCollection(
        failingStore,
        identity,
        providerReference,
      ),
    Error,
    "database handoff unavailable",
  );
  assertEquals(rows[0].payment_reference, identity.localReference);
  assertEquals(rows[0].status, "pending");

  const retryKey = stripeSubscriptionReservationKey(
    rows[0].payment_reference,
  );
  assertEquals(retryKey, "key-handoff-tagged-431");
  const retriedProviderReference = createIdempotently(retryKey!);
  await handoffStripeSubscriptionCollection(
    collectionStore(rows),
    identity,
    retriedProviderReference,
  );

  assertEquals(providerAttempts, [
    "key-handoff-tagged-431",
    "key-handoff-tagged-431",
  ]);
  assertEquals([...providerObjects.values()], ["pi_handoff_tagged_431"]);
  assertEquals(rows[0].payment_reference, "pi_handoff_tagged_431");
  assertEquals(rows[0].status, "pending");
});

Deno.test("Stripe collections for two different invoices both proceed", async () => {
  const rows: LedgerRow[] = [];
  const lockStore = new MemoryLockStore();
  const providerAttempts: string[] = [];
  const authorizedProviderCalls: string[] = [];

  const outcomes = await Promise.all(
    ["invoice-different-a-431", "invoice-different-b-725"].map(
      (invoiceId, index) =>
        initiateStripe({
          rows,
          lockStore,
          tenantId: "tenant-different-invoices",
          invoiceId,
          localReference: `stripe-reservation:different-${index}`,
          providerReference: `pi_different_tagged_${index}`,
          providerAttempts,
          authorizedProviderCalls,
        }),
    ),
  );

  assertEquals(outcomes, [
    { status: 200, code: "AUTHORIZED" },
    { status: 200, code: "AUTHORIZED" },
  ]);
  assertEquals(authorizedProviderCalls.length, 2);
  assertEquals(rows.length, 2);
  // The two reservations run concurrently and each awaits crypto.subtle
  // (thread-pool completion order), so insertion order is not part of the
  // contract: compare the rows by invoice.
  assertEquals(
    rows
      .map(({ invoice_id, payment_reference, status }) => ({
        invoice_id,
        payment_reference,
        status,
      }))
      .sort((left, right) => left.invoice_id.localeCompare(right.invoice_id)),
    [
      {
        invoice_id: "invoice-different-a-431",
        payment_reference: "pi_different_tagged_0",
        status: "pending",
      },
      {
        invoice_id: "invoice-different-b-725",
        payment_reference: "pi_different_tagged_1",
        status: "pending",
      },
    ],
  );
});

Deno.test("a mobile-money-only collection remains a single tagged provider effect", async () => {
  const rows: LedgerRow[] = [];
  const outcome = await reserveSubscriptionCollection(
    reservationOptions({
      rows,
      lockStore: new MemoryLockStore(),
      tenantId: "tenant-mobile-only-725",
      invoiceId: "invoice-mobile-only-725",
      amount: "725.00",
      paymentMethod: "mpesa",
      paymentReference: "mpesa_mobile_only_tagged_725",
    }),
  );
  const authorizedProviderCalls = outcome.allowed
    ? [outcome.value.payment_reference]
    : [];

  assertEquals(outcome.allowed, true);
  assertEquals(authorizedProviderCalls.length, 1);
  assertEquals(authorizedProviderCalls, ["mpesa_mobile_only_tagged_725"]);
  assertEquals(rows.length, 1);
  assertEquals(rows[0], {
    id: "ledger-row-1",
    tenant_id: "tenant-mobile-only-725",
    invoice_id: "invoice-mobile-only-725",
    amount: "725.00",
    currency: "KES",
    payment_method: "mpesa",
    payment_reference: "mpesa_mobile_only_tagged_725",
    status: "pending",
  });
});

Deno.test("the Stripe handler wires atomic reserve, provider effect, recoverable handoff, and terminal retirement", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  const reserveAt = source.indexOf("reserveStripeSubscriptionCollection(");
  const providerAt = source.indexOf("paymentIntents.create");
  const handoffAt = source.indexOf("handoffStripeSubscriptionCollection(");
  assert(reserveAt >= 0 && providerAt > reserveAt);
  assert(handoffAt > providerAt);
  assertEquals(source.includes("reservation.amount"), true);
  assertEquals(source.includes("reservation.reservationKey"), true);
  assertEquals(source.includes('code: "PAYMENT_IN_PROGRESS"'), true);
  assertEquals(source.includes("retireStripeSubscriptionCollection("), true);
  assertEquals(
    source.includes("Do not retire this sentinel if the checked write fails"),
    true,
  );
});
