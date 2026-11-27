import { type IdentifierLockStore } from "./identifier-rate-limit.ts";
import type { IdentifierSerializationResult } from "./identifier-serialization.ts";
import { serializeIdentifierAction } from "./identifier-serialization.ts";
import type { DecimalMoneyString } from "./exact-money.ts";

const UNIQUE_VIOLATION = "23505";

type DbError = { code?: string; message?: string } | null;

export interface SubscriptionCollectionRow {
  id: string;
  payment_reference: string;
}

export interface SubscriptionCollectionInsert {
  invoice_id: string;
  tenant_id: string;
  amount: DecimalMoneyString;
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

class SubscriptionCollectionConflictError extends Error {
  constructor() {
    super("Another provider already reserved this subscription invoice");
    this.name = "SubscriptionCollectionConflictError";
  }
}

export async function reserveSubscriptionCollection(options: {
  lockStore: IdentifierLockStore;
  tenantId: string;
  invoiceId: string;
  amount: DecimalMoneyString;
  currency: string;
  paymentMethod: string;
  paymentReference: string;
  readPending: () => PromiseLike<{
    data: Array<{ id?: string; payment_reference?: string }> | null;
    error: DbError;
  }>;
  readReservation: () => PromiseLike<{
    data: Array<{ id?: string; payment_reference?: string }> | null;
    error: DbError;
  }>;
  insertPending: (
    row: SubscriptionCollectionInsert,
  ) => PromiseLike<{ data: SubscriptionCollectionRow | null; error: DbError }>;
}): Promise<IdentifierSerializationResult<SubscriptionCollectionRow>> {
  try {
    return await serializeIdentifierAction({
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
          // PostgREST write responses are ambiguous: the insert may have
          // committed even when the response is missing or reports an error.
          // Recover only this invocation's deterministic reservation identity;
          // accepting any other pending row could dispatch the wrong provider
          // effect or strand the row that really won the invoice slot.
          const recovery = await options.readReservation();
          const recovered = recovery.data?.length === 1
            ? recovery.data[0]
            : undefined;
          if (
            !recovery.error && recovered?.id &&
            recovered.payment_reference === options.paymentReference
          ) {
            return {
              id: recovered.id,
              payment_reference: recovered.payment_reference,
            };
          }
          // The invoice-level partial unique index is the final cross-isolate
          // arbiter. A 23505 with no exact row for this invocation means a
          // different provider won; report a normal contention outcome rather
          // than leaking the database conflict as a 500.
          if (
            result.error?.code === UNIQUE_VIOLATION && !recovery.error &&
            (recovery.data?.length ?? 0) === 0
          ) {
            throw new SubscriptionCollectionConflictError();
          }
          throw new SubscriptionCollectionReservationError(
            result.error?.message ?? recovery.error?.message ??
              "Pending subscription payment reservation was not persisted",
          );
        }
        return result.data;
      },
    });
  } catch (error) {
    if (error instanceof SubscriptionCollectionConflictError) {
      return { allowed: false, reason: "limit" as const };
    }
    throw error;
  }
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
