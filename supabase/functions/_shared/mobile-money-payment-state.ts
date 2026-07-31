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
  };
}

export type PaymentStateTransition =
  | { state: "updated"; error: null }
  | { state: "unchanged"; error: null }
  | { state: "retryable-error"; error: unknown };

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
