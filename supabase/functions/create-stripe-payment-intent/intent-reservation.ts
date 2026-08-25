import type { StripeMinorUnitAmount } from "../_shared/stripe-amount.ts";

interface ReservationError {
  code?: string;
  message?: string;
}

export interface StripeIntentReservationDeps {
  insert: (key: string) => Promise<{ error: ReservationError | null }>;
  select: (key: string) => Promise<{
    data: { response: unknown; status_code: number | null } | null;
    error: ReservationError | null;
  }>;
  complete: (
    key: string,
    response: unknown,
    statusCode: number,
  ) => Promise<{
    data: Array<{ key: string }> | null;
    error: ReservationError | null;
  }>;
}

export interface StripeIntentReleaseDeps {
  release: (
    key: string,
  ) => Promise<{
    data: Array<{ key: string }> | null;
    error: ReservationError | null;
  }>;
}

export type StripeIntentReservationOutcome =
  | { status: "reserved" }
  | { status: "in_flight" }
  | { status: "cached"; response: unknown; statusCode: number };

export function buildStripeIntentReservationKey(input: {
  tenantId: string;
  invoiceId: string;
  amountInMinor: StripeMinorUnitAmount;
  currency: string;
  retryAfterPaymentReference?: string;
}): string {
  const parts = [
    "stripe-subscription-intent",
    input.tenantId,
    input.invoiceId,
    input.amountInMinor,
    input.currency.toLowerCase(),
  ];
  if (input.retryAfterPaymentReference) {
    parts.push("after-cancel", input.retryAfterPaymentReference);
  }
  return parts.join(":");
}

export function buildStripeIntentReservationRow(
  key: string,
  tenantId: string,
  nowMs = Date.now(),
): Record<string, unknown> {
  return {
    key,
    method: "POST",
    path: "/functions/v1/create-stripe-payment-intent",
    tenant_id: tenantId,
    expires_at: new Date(nowMs + 24 * 60 * 60 * 1000).toISOString(),
  };
}

export async function reserveStripeIntent(
  deps: Pick<StripeIntentReservationDeps, "insert" | "select">,
  key: string,
): Promise<StripeIntentReservationOutcome> {
  const inserted = await deps.insert(key);
  if (!inserted.error) return { status: "reserved" };
  if (inserted.error.code !== "23505") {
    throw new Error(
      inserted.error.message ?? "Stripe intent reservation insert failed",
    );
  }

  const existing = await deps.select(key);
  if (existing.error) {
    throw new Error(
      existing.error.message ?? "Stripe intent reservation lookup failed",
    );
  }
  if (!existing.data) {
    throw new Error("Stripe intent reservation disappeared after conflict");
  }
  if (
    existing.data.response !== null && existing.data.response !== undefined
  ) {
    return {
      status: "cached",
      response: existing.data.response,
      statusCode: existing.data.status_code ?? 200,
    };
  }
  return { status: "in_flight" };
}

export async function completeStripeIntentReservation(
  deps: Pick<StripeIntentReservationDeps, "complete">,
  key: string,
  statusCode: number,
  response: unknown,
): Promise<void> {
  const completed = await deps.complete(key, response, statusCode);
  if (completed.error || !completed.data || completed.data.length === 0) {
    throw new Error(
      completed.error?.message ??
        "Stripe intent reservation completion matched no open reservation",
    );
  }
}

export async function releaseStripeIntentReservation(
  deps: StripeIntentReleaseDeps,
  key: string,
): Promise<void> {
  const released = await deps.release(key);
  if (released.error) {
    throw new Error(
      released.error.message ?? "Stripe intent reservation release failed",
    );
  }
}
