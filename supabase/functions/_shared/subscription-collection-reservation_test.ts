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
    amount: 725,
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
    amount: 725,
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
    assertEquals(pending[0].amount, 725);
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
