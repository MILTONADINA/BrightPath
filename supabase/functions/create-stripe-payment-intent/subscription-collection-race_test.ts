import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import type { IdentifierLockStore } from "../_shared/identifier-rate-limit.ts";
import {
  reserveSubscriptionCollection,
  type SubscriptionCollectionInsert,
} from "../_shared/subscription-collection-reservation.ts";

type PendingRow = SubscriptionCollectionInsert & { id: string };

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

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function reservationOptions(input: {
  pending: PendingRow[];
  lockStore: IdentifierLockStore;
  tenantId: string;
  invoiceId: string;
  paymentMethod: string;
  paymentReference: string;
}) {
  return {
    lockStore: input.lockStore,
    tenantId: input.tenantId,
    invoiceId: input.invoiceId,
    amount: "431.00",
    currency: "KES",
    paymentMethod: input.paymentMethod,
    paymentReference: input.paymentReference,
    readPending: () =>
      Promise.resolve({
        data: input.pending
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
        data: input.pending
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
      const persisted = {
        ...row,
        id: `row-${input.paymentMethod}-${input.pending.length + 1}`,
      };
      input.pending.push(persisted);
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

async function stripeReservesBeforeProvider(): Promise<boolean> {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  const reservationAt = source.indexOf("reserveStripeSubscriptionCollection(");
  const providerAt = source.indexOf("paymentIntents.create");
  return reservationAt >= 0 && providerAt > reservationAt;
}

Deno.test("Stripe reading before M-Pesa writes still authorizes exactly one collection", async () => {
  const tenantId = "tenant-race-431";
  const invoiceId = "invoice-race-431";
  const pending: PendingRow[] = [];
  const authorizedProviderCalls: string[] = [];
  const lockStore = new MemoryLockStore();
  const stripeReadCompleted = deferred();
  const mobileReservationCompleted = deferred();
  const stripeUsesReservation = await stripeReservesBeforeProvider();

  const stripe = async () => {
    // Reproduce the reported interleaving: Stripe's old check observes no row,
    // then M-Pesa claims the invoice before Stripe reaches its provider effect.
    assertEquals(pending.length, 0);
    stripeReadCompleted.resolve();
    await mobileReservationCompleted.promise;

    if (stripeUsesReservation) {
      const reservation = await reserveSubscriptionCollection(
        reservationOptions({
          pending,
          lockStore,
          tenantId,
          invoiceId,
          paymentMethod: "card",
          paymentReference: "stripe-reservation:race-431",
        }),
      );
      if (!reservation.allowed) {
        return { status: 409, code: "PAYMENT_IN_PROGRESS" };
      }
    }

    authorizedProviderCalls.push("stripe:pi_tagged_race_431");
    pending.push({
      id: "row-card-legacy",
      tenant_id: tenantId,
      invoice_id: invoiceId,
      amount: "431.00",
      currency: "KES",
      payment_method: "card",
      payment_reference: "pi_tagged_race_431",
      status: "pending",
    });
    return { status: 200, code: "AUTHORIZED" };
  };

  const mpesa = async () => {
    await stripeReadCompleted.promise;
    const reservation = await reserveSubscriptionCollection(
      reservationOptions({
        pending,
        lockStore,
        tenantId,
        invoiceId,
        paymentMethod: "mpesa",
        paymentReference: "mpesa-tagged-race-431",
      }),
    );
    assertEquals(reservation.allowed, true);
    authorizedProviderCalls.push("mpesa:mpesa-tagged-race-431");
    mobileReservationCompleted.resolve();
  };

  const [stripeOutcome] = await Promise.all([stripe(), mpesa()]);

  assertEquals(authorizedProviderCalls.length, 1);
  assertEquals(authorizedProviderCalls, ["mpesa:mpesa-tagged-race-431"]);
  assertEquals(stripeOutcome, { status: 409, code: "PAYMENT_IN_PROGRESS" });
  assertEquals(pending.length, 1);
  assertEquals(pending[0], {
    id: "row-mpesa-1",
    tenant_id: tenantId,
    invoice_id: invoiceId,
    amount: "431.00",
    currency: "KES",
    payment_method: "mpesa",
    payment_reference: "mpesa-tagged-race-431",
    status: "pending",
  });
});
