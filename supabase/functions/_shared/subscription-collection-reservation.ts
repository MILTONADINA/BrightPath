import {
  type IdentifierLockStore,
  reserveRateLimitedAction,
} from "./identifier-rate-limit.ts";

type DbError = { message?: string } | null;

export interface SubscriptionCollectionRow {
  id: string;
  payment_reference: string;
}

export interface SubscriptionCollectionInsert {
  invoice_id: string;
  tenant_id: string;
  amount: number;
  currency: string;
  payment_method: string;
  payment_reference: string;
  status: "pending";
}

export class SubscriptionCollectionReservationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SubscriptionCollectionReservationError";
  }
}

export async function reserveSubscriptionCollection(options: {
  lockStore: IdentifierLockStore;
  tenantId: string;
  invoiceId: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  paymentReference: string;
  readPending: () => PromiseLike<{
    data: Array<{ id?: string; payment_reference?: string }> | null;
    error: DbError;
  }>;
  insertPending: (
    row: SubscriptionCollectionInsert,
  ) => PromiseLike<{ data: SubscriptionCollectionRow | null; error: DbError }>;
}) {
  return await reserveRateLimitedAction({
    store: options.lockStore,
    namespace: "subscription-collection",
    identifier: `${options.tenantId}:${options.invoiceId}`,
    limit: 1,
    count: async () => {
      const result = await options.readPending();
      if (result.error) {
        throw new SubscriptionCollectionReservationError(
          result.error.message ?? "Pending subscription payment read failed",
        );
      }
      return result.data?.length ?? 0;
    },
    reserve: async () => {
      const row: SubscriptionCollectionInsert = {
        invoice_id: options.invoiceId,
        tenant_id: options.tenantId,
        amount: options.amount,
        currency: options.currency,
        payment_method: options.paymentMethod,
        payment_reference: options.paymentReference,
        status: "pending",
      };
      const result = await options.insertPending(row);
      if (
        result.error || !result.data?.id ||
        result.data.payment_reference !== options.paymentReference
      ) {
        throw new SubscriptionCollectionReservationError(
          result.error?.message ??
            "Pending subscription payment reservation was not persisted",
        );
      }
      return result.data;
    },
  });
}

export function requireExactSubscriptionReservationWrite(
  result: {
    data: Array<{ id?: string }> | null;
    error: DbError;
  },
  reservationId: string,
  context: string,
): void {
  if (
    result.error || result.data?.length !== 1 ||
    result.data[0]?.id !== reservationId
  ) {
    throw new SubscriptionCollectionReservationError(
      `${context}: ${
        result.error?.message ?? "reservation write matched no exact row"
      }`,
    );
  }
}
