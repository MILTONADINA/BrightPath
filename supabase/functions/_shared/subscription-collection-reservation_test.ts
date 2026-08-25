import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import type { IdentifierLockStore } from "./identifier-rate-limit.ts";
import {
  requireExactSubscriptionReservationWrite,
  reserveSubscriptionCollection,
  type SubscriptionCollectionInsert,
  SubscriptionCollectionReservationError,
} from "./subscription-collection-reservation.ts";

type LockRow = {
  key: string;
  method: string;
  path: string;
  expires_at: string;
};

class MemoryLockStore implements IdentifierLockStore {
  rows = new Map<string, LockRow>();

  insert(row: LockRow) {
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

function reservationOptions(
  pending: SubscriptionCollectionInsert[],
  insertedIds: string[],
  overrides: Record<string, unknown> = {},
) {
  return {
    lockStore: new MemoryLockStore(),
    tenantId: "tenant-a",
    invoiceId: "invoice-a",
    amount: "725.00",
    currency: "KES",
    paymentMethod: "mpesa",
    paymentReference: "reference-a",
    readPending: () =>
      Promise.resolve({
        data: pending
          .filter((row) => row.status === "pending")
          .map((row, index) => ({
            id: insertedIds[index] ?? `existing-${index}`,
            payment_reference: row.payment_reference,
          })),
        error: null,
      }),
    readReservation: () =>
      Promise.resolve({
        data: pending.flatMap((row, index) =>
          row.status === "pending" &&
            row.tenant_id === "tenant-a" &&
            row.invoice_id === "invoice-a" &&
            row.payment_reference === "reference-a"
            ? [{
              id: insertedIds[index] ?? `existing-${index}`,
              payment_reference: row.payment_reference,
            }]
            : []
        ),
        error: null,
      }),
    insertPending: (row: SubscriptionCollectionInsert) => {
      const id = `reservation-${insertedIds.length + 1}`;
      insertedIds.push(id);
      pending.push(row);
      return Promise.resolve({
        data: { id, payment_reference: row.payment_reference },
        error: null,
      });
    },
    ...overrides,
  };
}

Deno.test("parallel cross-provider requests create exactly one tagged pending attempt", async () => {
  const pending: SubscriptionCollectionInsert[] = [];
  const insertedIds: string[] = [];
  const lockStore = new MemoryLockStore();

  const outcomes = await Promise.all(
    Array.from({ length: 12 }, (_, index) => {
      const methods = ["mpesa", "airtel_money", "mtn_mobile_money"];
      return reserveSubscriptionCollection(
        reservationOptions(pending, insertedIds, {
          lockStore,
          paymentMethod: methods[index % methods.length],
          paymentReference: `provider-reference-${index}`,
        }),
      );
    }),
  );

  const allowed = outcomes.filter((outcome) => outcome.allowed);
  const blocked = outcomes.filter((outcome) => !outcome.allowed);
  assertEquals(allowed.length, 1);
  assertEquals(blocked.length, 11);
  assertEquals(pending.length, 1);
  assertEquals(insertedIds, ["reservation-1"]);
  assertEquals(allowed[0], {
    allowed: true,
    value: {
      id: "reservation-1",
      payment_reference: pending[0].payment_reference,
    },
  });
  assertEquals(pending[0].status, "pending");
  assertEquals(pending[0].tenant_id, "tenant-a");
  assertEquals(pending[0].invoice_id, "invoice-a");
});

Deno.test("an existing pending attempt blocks another provider without inserting", async () => {
  const pending: SubscriptionCollectionInsert[] = [{
    invoice_id: "invoice-a",
    tenant_id: "tenant-a",
    amount: "725.00",
    currency: "KES",
    payment_method: "airtel_money",
    payment_reference: "airtel-live-reference",
    status: "pending",
  }];
  const insertedIds: string[] = [];

  const outcome = await reserveSubscriptionCollection(
    reservationOptions(pending, insertedIds, {
      paymentMethod: "mpesa",
      paymentReference: "new-mpesa-reference",
    }),
  );

  assertEquals(outcome, { allowed: false, reason: "limit" });
  assertEquals(pending.length, 1);
  assertEquals(pending[0].payment_reference, "airtel-live-reference");
  assertEquals(insertedIds, []);
});

Deno.test("each legitimate mobile-money provider can reserve the first attempt", async () => {
  const cases = [
    ["mpesa", "KES", "mpesa-reference"],
    ["airtel_money", "KES", "airtel-reference"],
    ["mtn_mobile_money", "UGX", "mtn-reference"],
  ] as const;

  for (const [paymentMethod, currency, paymentReference] of cases) {
    const pending: SubscriptionCollectionInsert[] = [];
    const insertedIds: string[] = [];
    const outcome = await reserveSubscriptionCollection(
      reservationOptions(pending, insertedIds, {
        paymentMethod,
        currency,
        paymentReference,
      }),
    );

    assertEquals(outcome, {
      allowed: true,
      value: { id: "reservation-1", payment_reference: paymentReference },
    });
    assertEquals(pending.length, 1);
    assertEquals(pending[0].payment_method, paymentMethod);
    assertEquals(pending[0].currency, currency);
    assertEquals(pending[0].amount, "725.00");
    assertEquals(pending[0].payment_reference, paymentReference);
  }
});

Deno.test("a definite failed attempt can be retired and retried with a new exact reference", async () => {
  const pending: SubscriptionCollectionInsert[] = [];
  const insertedIds: string[] = [];
  const first = await reserveSubscriptionCollection(
    reservationOptions(pending, insertedIds, {
      paymentReference: "definitely-rejected-reference",
    }),
  );
  assertEquals(first, {
    allowed: true,
    value: {
      id: "reservation-1",
      payment_reference: "definitely-rejected-reference",
    },
  });

  pending[0] = { ...pending[0], status: "pending" };
  pending.splice(0, 1);
  const second = await reserveSubscriptionCollection(
    reservationOptions(pending, insertedIds, {
      paymentReference: "retry-reference",
    }),
  );

  assertEquals(second, {
    allowed: true,
    value: { id: "reservation-2", payment_reference: "retry-reference" },
  });
  assertEquals(pending.length, 1);
  assertEquals(pending[0].payment_reference, "retry-reference");
});

Deno.test("a pending-read failure inserts no row and fails closed", async () => {
  const pending: SubscriptionCollectionInsert[] = [];
  const insertedIds: string[] = [];

  await assertRejects(
    () =>
      reserveSubscriptionCollection(
        reservationOptions(pending, insertedIds, {
          readPending: () =>
            Promise.resolve({
              data: null,
              error: { message: "pending ledger unavailable" },
            }),
        }),
      ),
    SubscriptionCollectionReservationError,
    "pending ledger unavailable",
  );
  assertEquals(pending, []);
  assertEquals(insertedIds, []);
});

Deno.test("a reservation insert error fails before any provider side effect", async () => {
  const pending: SubscriptionCollectionInsert[] = [];
  const insertedIds: string[] = [];

  await assertRejects(
    () =>
      reserveSubscriptionCollection(
        reservationOptions(pending, insertedIds, {
          insertPending: () =>
            Promise.resolve({
              data: null,
              error: { message: "reservation insert failed" },
            }),
        }),
      ),
    SubscriptionCollectionReservationError,
    "reservation insert failed",
  );
  assertEquals(pending, []);
  assertEquals(insertedIds, []);
});

Deno.test("a committed reservation with a lost insert response is recovered exactly once", async () => {
  const pending: SubscriptionCollectionInsert[] = [];
  const insertedIds: string[] = [];
  let recoveryReads = 0;

  const outcome = await reserveSubscriptionCollection(
    reservationOptions(pending, insertedIds, {
      insertPending: (row: SubscriptionCollectionInsert) => {
        pending.push(row);
        insertedIds.push("reservation-ambiguous");
        return Promise.resolve({
          data: null,
          error: { message: "insert response connection lost" },
        });
      },
      readReservation: () => {
        recoveryReads += 1;
        return Promise.resolve({
          data: [{
            id: "reservation-ambiguous",
            payment_reference: "reference-a",
          }],
          error: null,
        });
      },
    }),
  );

  assertEquals(outcome, {
    allowed: true,
    value: {
      id: "reservation-ambiguous",
      payment_reference: "reference-a",
    },
  });
  assertEquals(recoveryReads, 1);
  assertEquals(insertedIds, ["reservation-ambiguous"]);
  assertEquals(pending.length, 1);
  assertEquals(pending[0], {
    invoice_id: "invoice-a",
    tenant_id: "tenant-a",
    amount: "725.00",
    currency: "KES",
    payment_method: "mpesa",
    payment_reference: "reference-a",
    status: "pending",
  });
});

Deno.test("a committed reservation with missing returned data is recovered exactly once", async () => {
  const pending: SubscriptionCollectionInsert[] = [];
  const insertedIds: string[] = [];

  const outcome = await reserveSubscriptionCollection(
    reservationOptions(pending, insertedIds, {
      insertPending: (row: SubscriptionCollectionInsert) => {
        pending.push(row);
        insertedIds.push("reservation-no-data");
        return Promise.resolve({ data: null, error: null });
      },
      readReservation: () =>
        Promise.resolve({
          data: [{
            id: "reservation-no-data",
            payment_reference: "reference-a",
          }],
          error: null,
        }),
    }),
  );

  assertEquals(outcome, {
    allowed: true,
    value: {
      id: "reservation-no-data",
      payment_reference: "reference-a",
    },
  });
  assertEquals(insertedIds, ["reservation-no-data"]);
  assertEquals(pending.length, 1);
  assertEquals(pending[0].payment_reference, "reference-a");
  assertEquals(pending[0].tenant_id, "tenant-a");
  assertEquals(pending[0].invoice_id, "invoice-a");
});

Deno.test("ambiguous insert recovery rejects missing, duplicate, and wrong-reference rows", async () => {
  const cases = [
    { name: "missing", rows: [] },
    {
      name: "duplicate",
      rows: [
        { id: "reservation-a", payment_reference: "reference-a" },
        { id: "reservation-b", payment_reference: "reference-a" },
      ],
    },
    {
      name: "wrong-reference",
      rows: [{ id: "reservation-a", payment_reference: "reference-other" }],
    },
  ];

  for (const testCase of cases) {
    const pending: SubscriptionCollectionInsert[] = [];
    const insertedIds: string[] = [];
    await assertRejects(
      () =>
        reserveSubscriptionCollection(
          reservationOptions(pending, insertedIds, {
            insertPending: () => Promise.resolve({ data: null, error: null }),
            readReservation: () =>
              Promise.resolve({ data: testCase.rows, error: null }),
          }),
        ),
      SubscriptionCollectionReservationError,
      "was not persisted",
      testCase.name,
    );
    assertEquals(pending.length, 0, testCase.name);
    assertEquals(insertedIds.length, 0, testCase.name);
  }
});

Deno.test("an ambiguous insert fails closed when its exact recovery read fails", async () => {
  const pending: SubscriptionCollectionInsert[] = [];
  const insertedIds: string[] = [];

  await assertRejects(
    () =>
      reserveSubscriptionCollection(
        reservationOptions(pending, insertedIds, {
          insertPending: () => Promise.resolve({ data: null, error: null }),
          readReservation: () =>
            Promise.resolve({
              data: null,
              error: { message: "exact recovery unavailable" },
            }),
        }),
      ),
    SubscriptionCollectionReservationError,
    "exact recovery unavailable",
  );
  assertEquals(pending.length, 0);
  assertEquals(insertedIds.length, 0);
});

Deno.test("reservation transitions require the exact tagged row", async () => {
  requireExactSubscriptionReservationWrite(
    { data: [{ id: "reservation-a" }], error: null },
    "reservation-a",
    "mark failed",
  );

  for (
    const result of [
      { data: [], error: null },
      { data: [{ id: "reservation-b" }], error: null },
      { data: null, error: { message: "write offline" } },
    ]
  ) {
    await assertRejects(
      () =>
        Promise.resolve().then(() =>
          requireExactSubscriptionReservationWrite(
            result,
            "reservation-a",
            "mark failed",
          )
        ),
      SubscriptionCollectionReservationError,
    );
  }
});

Deno.test("the database unique winner cleanly blocks a second isolate before provider effects", async () => {
  const pending: SubscriptionCollectionInsert[] = [];
  const insertedIds: string[] = [];
  const readBarrier = Promise.withResolvers<void>();
  let reads = 0;

  const isolateOptions = (paymentMethod: string, paymentReference: string) =>
    reservationOptions(pending, insertedIds, {
      lockStore: new MemoryLockStore(),
      paymentMethod,
      paymentReference,
      readPending: async () => {
        reads += 1;
        if (reads === 2) readBarrier.resolve();
        await readBarrier.promise;
        // Both isolates observed the same empty pre-insert snapshot.
        return { data: [], error: null };
      },
      readReservation: () =>
        Promise.resolve({
          data: pending.flatMap((row, index) =>
            row.payment_reference === paymentReference
              ? [{
                id: insertedIds[index],
                payment_reference: row.payment_reference,
              }]
              : []
          ),
          error: null,
        }),
      insertPending: (row: SubscriptionCollectionInsert) => {
        if (
          pending.some((existing) =>
            existing.tenant_id === row.tenant_id &&
            existing.invoice_id === row.invoice_id &&
            existing.status === "pending"
          )
        ) {
          return Promise.resolve({
            data: null,
            error: {
              code: "23505",
              message:
                'duplicate key violates "uniq_subscription_payments_one_pending_per_invoice"',
            },
          });
        }
        const id = `database-winner-${paymentReference}`;
        insertedIds.push(id);
        pending.push(row);
        return Promise.resolve({
          data: { id, payment_reference: row.payment_reference },
          error: null,
        });
      },
    });

  const outcomes = await Promise.all([
    reserveSubscriptionCollection(
      isolateOptions("card", "stripe-tagged-isolate-431"),
    ),
    reserveSubscriptionCollection(
      isolateOptions("mpesa", "mpesa-tagged-isolate-431"),
    ),
  ]);
  const authorizedProviderCalls = outcomes.flatMap((outcome) =>
    outcome.allowed ? [outcome.value.payment_reference] : []
  );

  assertEquals(authorizedProviderCalls.length, 1);
  assertEquals(outcomes.filter((outcome) => !outcome.allowed).length, 1);
  assertEquals(pending.length, 1);
  assertEquals(pending[0], {
    invoice_id: "invoice-a",
    tenant_id: "tenant-a",
    amount: "725.00",
    currency: "KES",
    payment_method: pending[0].payment_method,
    payment_reference: authorizedProviderCalls[0],
    status: "pending",
  });
  assertEquals(
    ["card", "mpesa"].includes(pending[0].payment_method),
    true,
  );
});
