// Tenant resolution for Stripe's durable webhook_logs dedup/audit marker.

// deno-lint-ignore no-explicit-any
export type StripeDedupTenantDb = { from(table: string): any };

function errorDetail(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message?: unknown }).message ?? "unknown");
  }
  return String(error);
}

function tenantFromRow(
  table: string,
  reference: string,
  row: unknown,
): string | null {
  if (row == null) return null;
  if (!row || typeof row !== "object" || Array.isArray(row)) {
    throw new Error(
      `${table} Stripe dedup lookup returned an invalid row for ${reference}`,
    );
  }
  const tenantId = (row as { tenant_id?: unknown }).tenant_id;
  if (typeof tenantId !== "string" || tenantId.length === 0) {
    throw new Error(
      `${table} Stripe dedup row has no tenant for ${reference}`,
    );
  }
  return tenantId;
}

/**
 * Resolve the tenant that owns a Stripe PaymentIntent before processing it.
 *
 * supabase-js SELECTs resolve database failures as `{ error }`. The old inline
 * lookup inspected only `data`, so an outage looked exactly like "no payment":
 * processing continued, the financial effect could commit, no webhook_logs
 * marker was attempted, and Stripe received HTTP 200. Throwing here keeps the
 * event retryable and prevents failed audit/dedup state from being acknowledged.
 */
export async function resolveStripeWebhookLogTenant(
  db: StripeDedupTenantDb,
  reference: string,
): Promise<string | null> {
  const { data: feePayment, error: feeError } = await db
    .from("payments")
    .select("tenant_id")
    .eq("payment_reference", reference)
    .maybeSingle();
  if (feeError) {
    throw new Error(
      `payments Stripe dedup lookup failed for ${reference}: ${
        errorDetail(feeError)
      }`,
    );
  }
  const feeTenant = tenantFromRow("payments", reference, feePayment);
  if (feeTenant) return feeTenant;

  const { data: subscriptionPayment, error: subscriptionError } = await db
    .from("subscription_payments")
    .select("tenant_id")
    .eq("payment_reference", reference)
    .maybeSingle();
  if (subscriptionError) {
    throw new Error(
      `subscription_payments Stripe dedup lookup failed for ${reference}: ${
        errorDetail(subscriptionError)
      }`,
    );
  }
  return tenantFromRow(
    "subscription_payments",
    reference,
    subscriptionPayment,
  );
}
