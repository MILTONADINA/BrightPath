// Tenant resolution for Stripe's durable webhook_logs dedup/audit marker.

// deno-lint-ignore no-explicit-any
export type StripeDedupTenantDb = { from(table: string): any };
export type StripeWebhookTarget = {
  tenantId: string;
  domain: "fee" | "subscription";
};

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
export async function resolveStripeWebhookTarget(
  db: StripeDedupTenantDb,
  reference: string,
): Promise<StripeWebhookTarget | null> {
  const { data: feePayment, error: feeError } = await db
    .from("payments")
    .select("tenant_id")
    .eq("payment_reference", reference)
    .eq("payment_method", "stripe")
    .maybeSingle();
  if (feeError) {
    throw new Error(
      `payments Stripe dedup lookup failed for ${reference}: ${
        errorDetail(feeError)
      }`,
    );
  }
  const feeTenant = tenantFromRow("payments", reference, feePayment);

  const { data: subscriptionPayment, error: subscriptionError } = await db
    .from("subscription_payments")
    .select("tenant_id")
    .eq("payment_reference", reference)
    .eq("payment_method", "card")
    .maybeSingle();
  if (subscriptionError) {
    throw new Error(
      `subscription_payments Stripe dedup lookup failed for ${reference}: ${
        errorDetail(subscriptionError)
      }`,
    );
  }
  const subscriptionTenant = tenantFromRow(
    "subscription_payments",
    reference,
    subscriptionPayment,
  );
  if (feeTenant !== null && subscriptionTenant !== null) {
    throw new Error(
      `Stripe provider reference ${reference} is ambiguous across financial domains`,
    );
  }
  if (feeTenant !== null) return { tenantId: feeTenant, domain: "fee" };
  if (subscriptionTenant !== null) {
    return { tenantId: subscriptionTenant, domain: "subscription" };
  }
  return null;
}

export async function resolveStripeWebhookLogTenant(
  db: StripeDedupTenantDb,
  reference: string,
): Promise<string | null> {
  return (await resolveStripeWebhookTarget(db, reference))?.tenantId ?? null;
}

export function assertStripeWebhookTargetProvenance(
  target: StripeWebhookTarget | null,
  source: "platform" | "tenant",
  verifiedTenantId: string | null,
): void {
  if (!target) return;
  const valid = target.domain === "fee"
    ? source === "tenant" && verifiedTenantId === target.tenantId
    : source === "platform" && verifiedTenantId === null;
  if (!valid) {
    throw new Error("Verified Stripe account does not own the payment domain");
  }
}

/**
 * SEC-F1/F20: signing-secret selection and tenant provenance resolve the
 * event's reference from `payment_intent` first, then `id`. A payment_intent.*
 * branch writes `id`, so the two must name the same payment or the signer of
 * one payment would gain authority over another. Stripe PaymentIntent objects
 * never carry a `payment_intent` field; refuse any that do.
 */
export function assertPaymentIntentEventBound(
  eventType: string,
  eventObject: Record<string, unknown>,
  verifiedReference: string | undefined,
): void {
  if (!eventType.startsWith("payment_intent.")) return;
  if (
    Object.prototype.hasOwnProperty.call(eventObject, "payment_intent") ||
    typeof eventObject.id !== "string" ||
    eventObject.id !== verifiedReference
  ) {
    throw new Error(
      "Stripe PaymentIntent event is not bound to its verified reference",
    );
  }
}
