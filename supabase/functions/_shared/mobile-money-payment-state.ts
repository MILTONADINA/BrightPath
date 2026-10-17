export interface PaymentStateMutation {
  eq(column: string, value: unknown): PaymentStateMutation;
  select(columns: string): PaymentStateMutation;
  maybeSingle(): Promise<{
    data: { id: string } | null;
    error: unknown;
  }>;
}

export interface PaymentStateClient {
  from(table: string): {
    update(values: Record<string, unknown>): PaymentStateMutation;
    insert?(values: Record<string, unknown>): Promise<{
      error: unknown;
    }>;
  };
}

export type PaymentStateTransition =
  | { state: "updated"; error: null }
  | { state: "unchanged"; error: null }
  | { state: "retryable-error"; error: unknown };

type MobileMoneyProvider = "mpesa" | "airtel" | "mtn";

function errorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? code : undefined;
}

export type AuthenticatedAmountVerdict = "match" | "mismatch" | "unusable";

function exactMinorUnits(value: unknown): bigint | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const raw = String(value).trim();
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(raw);
  if (!match) return null;
  try {
    const units = BigInt(match[1]) * 100n +
      BigInt((match[2] ?? "").padEnd(2, "0"));
    return units > 0n ? units : null;
  } catch {
    return null;
  }
}

function canonicalAmountFromMinorUnits(units: bigint): string {
  return `${units / 100n}.${String(units % 100n).padStart(2, "0")}`;
}

/** Canonical fixed-decimal spelling of a strictly positive provider amount. */
export function canonicalAuthenticatedProviderAmount(
  value: unknown,
): string | null {
  const units = exactMinorUnits(value);
  return units === null ? null : canonicalAmountFromMinorUnits(units);
}

/** Exact tri-state comparison of the ledger amount and provider capture. */
export function authenticatedAmountVerdict(
  expectedAmount: unknown,
  callbackAmount: unknown,
): AuthenticatedAmountVerdict {
  const expected = exactMinorUnits(expectedAmount);
  const received = exactMinorUnits(callbackAmount);
  if (expected === null || received === null) return "unusable";
  return expected === received ? "match" : "mismatch";
}

export function hasAuthenticatedAmountMismatch(
  expectedAmount: unknown,
  callbackAmount: unknown,
): boolean {
  // Missing/malformed provider proof must take the same quarantine path as a
  // different amount; neither can authorize terminal settlement.
  return authenticatedAmountVerdict(expectedAmount, callbackAmount) !== "match";
}

/**
 * Preserve authenticated cash that cannot be applied because the provider's
 * amount differs from the pending row. Fee cash uses the schema's established
 * unmatched-payment representation: completed, unallocated, and explicitly
 * flagged for review. Subscription cash enters its explicit refund queue.
 *
 * The audit insert happens first and is checked. A 23505 means a previous
 * attempt committed the deterministic audit row before its response was lost,
 * so the retry may safely finish the tenant-scoped state transition.
 */
export async function quarantineAuthenticatedAmountMismatch(
  client: PaymentStateClient,
  input: {
    table: "payments" | "subscription_payments";
    paymentId: string;
    tenantId: string;
    invoiceId: string | null;
    provider: MobileMoneyProvider;
    eventReference: string;
    providerReference?: string | null;
    expectedAmount: unknown;
    callbackAmount: unknown;
    existingMetadata?: Record<string, unknown> | null;
    occurredAt?: string;
  },
): Promise<PaymentStateTransition> {
  const occurredAt = input.occurredAt ?? new Date().toISOString();
  const capturedMinorUnits = exactMinorUnits(input.callbackAmount);
  if (capturedMinorUnits === null) {
    return {
      state: "retryable-error",
      error: new Error(
        "Authenticated provider amount is missing or malformed; settlement remains pending",
      ),
    };
  }
  const capturedAmount = canonicalAmountFromMinorUnits(capturedMinorUnits);
  const logTable = client.from("webhook_logs");
  if (!logTable.insert) {
    return {
      state: "retryable-error",
      error: new Error("webhook_logs insert is unavailable"),
    };
  }

  const { error: auditError } = await logTable.insert({
    tenant_id: input.tenantId,
    provider: input.provider,
    event_type: "authenticated_amount_mismatch",
    event_id: `${input.paymentId}:amount-mismatch`,
    payload: {
      payment_id: input.paymentId,
      payment_table: input.table,
      expected_amount: input.expectedAmount ?? null,
      callback_amount: input.callbackAmount ?? null,
      event_reference: input.eventReference,
      provider_reference: input.providerReference ?? null,
    },
    status: "review_required",
    processed_at: occurredAt,
  });
  if (auditError && errorCode(auditError) !== "23505") {
    return { state: "retryable-error", error: auditError };
  }

  const values = input.table === "payments"
    ? {
      status: "completed",
      invoice_id: null,
      amount: capturedAmount,
      metadata: {
        ...(input.existingMetadata ?? {}),
        needs_review: true,
        review_reason: "authenticated_amount_mismatch",
        original_invoice_id: input.invoiceId,
        expected_amount: input.expectedAmount ?? null,
        callback_amount: input.callbackAmount ?? null,
        provider: input.provider,
        provider_reference: input.providerReference ?? null,
      },
      updated_at: occurredAt,
    }
    : {
      status: "refund_required",
      amount: capturedAmount,
      processed_at: occurredAt,
      updated_at: occurredAt,
    };

  return await transitionPaymentState(client, {
    table: input.table,
    id: input.paymentId,
    tenantId: input.tenantId,
    fromStatus: "pending",
    values,
  });
}

/**
 * Compare-and-set one payment state and distinguish a benign lost race from a
 * database failure. Supabase resolves both as `data: null`; only `error`
 * identifies the case that must make MTN/Airtel retry via a 5xx response.
 */
export async function transitionPaymentState(
  client: PaymentStateClient,
  input: {
    table: "payments" | "subscription_payments";
    id: string;
    tenantId: string;
    fromStatus: string;
    paymentReference?: string;
    paymentMethod?: string;
    values: Record<string, unknown>;
  },
): Promise<PaymentStateTransition> {
  let mutation = client
    .from(input.table)
    .update(input.values)
    .eq("id", input.id);
  mutation = mutation.eq("tenant_id", input.tenantId);
  if (input.paymentReference !== undefined) {
    mutation = mutation.eq("payment_reference", input.paymentReference);
  }
  if (input.paymentMethod !== undefined) {
    mutation = mutation.eq("payment_method", input.paymentMethod);
  }
  const { data, error } = await mutation
    .eq("status", input.fromStatus)
    .select("id")
    .maybeSingle();

  if (error) return { state: "retryable-error", error };
  if (!data) return { state: "unchanged", error: null };
  return { state: "updated", error: null };
}
