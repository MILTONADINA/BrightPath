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

export function hasAuthenticatedAmountMismatch(
  expectedAmount: number | string | null | undefined,
  callbackAmount: number | string | null | undefined,
): boolean {
  if (expectedAmount === undefined || expectedAmount === null) return false;
  if (callbackAmount === undefined || callbackAmount === null) return false;
  if (
    (typeof expectedAmount === "string" && expectedAmount.trim() === "") ||
    (typeof callbackAmount === "string" && callbackAmount.trim() === "")
  ) return false;
  const expected = Number(expectedAmount);
  const received = Number(callbackAmount);
  if (!Number.isFinite(expected) || !Number.isFinite(received)) return false;
  const floatingPointSlack = Number.EPSILON *
    Math.max(Math.abs(expected), Math.abs(received), 1) * 4;
  return Math.abs(received - expected) > 0.01 + floatingPointSlack;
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
    expectedAmount: number | string;
    callbackAmount: number | string;
    existingMetadata?: Record<string, unknown> | null;
    occurredAt?: string;
  },
): Promise<PaymentStateTransition> {
  const occurredAt = input.occurredAt ?? new Date().toISOString();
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
      expected_amount: input.expectedAmount,
      callback_amount: input.callbackAmount,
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
      metadata: {
        ...(input.existingMetadata ?? {}),
        needs_review: true,
        review_reason: "authenticated_amount_mismatch",
        original_invoice_id: input.invoiceId,
        expected_amount: input.expectedAmount,
        callback_amount: input.callbackAmount,
        provider: input.provider,
        provider_reference: input.providerReference ?? null,
      },
      updated_at: occurredAt,
    }
    : {
      status: "refund_required",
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
    values: Record<string, unknown>;
  },
): Promise<PaymentStateTransition> {
  let mutation = client
    .from(input.table)
    .update(input.values)
    .eq("id", input.id);
  mutation = mutation.eq("tenant_id", input.tenantId);
  const { data, error } = await mutation
    .eq("status", input.fromStatus)
    .select("id")
    .maybeSingle();

  if (error) return { state: "retryable-error", error };
  if (!data) return { state: "unchanged", error: null };
  return { state: "updated", error: null };
}
