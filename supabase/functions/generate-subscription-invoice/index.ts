// Edge Function: Generate Subscription Invoice
//
// CONTRACT (R19-02 fix)
// ---------------------
// Request body (matches the sole wired portal caller,
// apps/portal/src/lib/services/edgeFunctionService.ts -> SubscriptionInvoiceData,
// used by components/onboarding/PaymentStep.tsx):
//   { planInstanceId: string, billingPeriodStart: string, billingPeriodEnd: string }
//
// The previous implementation was permanently broken on TWO axes:
//   1. It expected { tenantId, amount } and short-circuited at a 400 guard
//      because the caller never sends those fields.
//   2. Even if reached, its insert omitted the subscription_invoices NOT-NULL,
//      no-default columns `total_amount`, `billing_period_start`,
//      `billing_period_end` and wrote a non-existent `plan_id`/`description`
//      column -> every insert violated a NOT NULL/unknown-column constraint
//      and 500'd.
//
// This rewrite resolves the tenant + billed amount SERVER-SIDE from the
// client-supplied planInstanceId (plan_instances -> tenant_id, billing_cycle,
// plan_definition_id; subscription_plans -> price_monthly/price_annually),
// never trusting a client-supplied amount, and supplies EVERY NOT-NULL column
// (tenant_id, invoice_number, amount, total_amount, billing_period_start,
// billing_period_end, due_date) — mirroring the working server path
// backend/src/owner/owner-billing.service.ts generateOverageInvoice and the
// total_amount usage in create-stripe-payment-intent/index.ts.
//
// Platform/owner-billing operation: requires a valid JWT AND a finance/admin
// or platform_admin role (fail-closed allowlist).
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import {
  buildInvoiceReservationKey,
  buildInvoiceReservationRow,
  completeInvoiceGeneration,
  releaseInvoiceGeneration,
  reserveInvoiceGeneration,
} from "./invoice-reservation.ts";

interface SubscriptionInvoiceRequest {
  planInstanceId?: string;
  billingPeriodStart?: string;
  billingPeriodEnd?: string;
}

// Minimal structural surface of the supabase client used by the helpers below —
// lets the regression tests drive them with fakes. The real supabase-js client
// satisfies it.
// deno-lint-ignore no-explicit-any
export type InvoiceDb = { from(table: string): any };

// Resolve the billed amount for a plan instance from the table its FK actually
// points at. plan_instances.plan_definition_id REFERENCES
// public.plan_definitions(id) (baseline migration:
// plan_instances_plan_definition_id_fkey), whose price columns are
// monthly_price / yearly_price. The previous code looked the id up in
// subscription_plans (price_monthly / price_annually) — a DIFFERENT catalog
// table the id can never exist in — so every invoice was minted at 0.
// Prices are NUMERIC(10,2) and may arrive as strings — Number() before use.
export async function resolvePlanInstanceAmount(
  db: InvoiceDb,
  planDefinitionId: string | null | undefined,
  billingCycle: string | null | undefined,
): Promise<number> {
  if (!planDefinitionId) return 0;
  const { data: plan, error } = await db
    .from("plan_definitions")
    .select("monthly_price, yearly_price")
    .eq("id", planDefinitionId)
    .maybeSingle();
  // Fail closed: a failed price read must not silently mint a 0-amount invoice.
  if (error) {
    throw new Error(
      `plan_definitions price read failed for ${planDefinitionId}: ${
        (error as { message?: string })?.message ?? "unknown"
      }`,
    );
  }
  if (!plan) return 0;
  const isAnnual = ["annually", "annual", "yearly"].includes(
    (billingCycle ?? "").toLowerCase(),
  );
  const amount = Number(
    (isAnnual ? plan.yearly_price : plan.monthly_price) ?? 0,
  );
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
}

// line_items carries the plan-instance discriminator (subscription_invoices has
// no plan_instance_id column — line_items JSONB NOT NULL DEFAULT '[]' is the
// only per-invoice structured slot), so the idempotency pre-check below can
// tell two plan instances of the SAME tenant + billing window apart.
export function buildInvoiceLineItems(
  planInstanceId: string,
  amount: number,
  periodStart: string,
  periodEnd: string,
): Record<string, unknown>[] {
  return [
    {
      plan_instance_id: planInstanceId,
      description: `Subscription ${periodStart} to ${periodEnd}`,
      amount,
    },
  ];
}

// IDEMPOTENCY (R-16) + plan-instance discrimination: a retried PaymentStep
// submit must return the already-open invoice instead of minting a second one
// (the invoice_number is time-based, so it never collides). The previous
// pre-check keyed ONLY (tenant_id, billing period), so a tenant's SECOND plan
// instance sharing the same billing window got the FIRST instance's invoice
// back — its own invoice was silently never minted (and the returned amount was
// the wrong plan's). The jsonb containment filter on line_items
// ([{ plan_instance_id }]) scopes the match to THIS plan instance.
// Fail closed on a read error — minting blind on a failed dedup read is how
// duplicates happen.
/**
 * The largest set of open invoices this dedup read can reason about completely.
 * Not caller-controllable.
 */
export const OPEN_INVOICE_DEDUP_MAX_CANDIDATES = 50;
/** One extra row is fetched solely to detect that the read was truncated. */
export const OPEN_INVOICE_DEDUP_SCAN_LIMIT = OPEN_INVOICE_DEDUP_MAX_CANDIDATES +
  1;

export async function findExistingOpenInvoice(
  db: InvoiceDb,
  tenantId: string,
  periodStart: string,
  periodEnd: string,
  planInstanceId: string,
): Promise<Record<string, unknown> | null> {
  // Plan discrimination is done in JS, NOT with .contains(). postgrest-js takes
  // the Array.isArray branch for an array argument and emits a POSTGRES ARRAY
  // literal (`cs.{...}`), not jsonb containment — against a jsonb column that
  // errors, so the function would have 500'd on every request. And every row
  // minted before line_items carried a plan_instance_id sits at the schema
  // default '[]' (baseline: `"line_items" JSONB NOT NULL DEFAULT '[]'`), so a
  // containment filter would miss them entirely and re-mint duplicates for
  // exactly the tenants with billing history.
  //
  // The (tenant, period, status) key is narrow — normally a handful of open
  // invoices — so fetch those and discriminate here: a row matches when it
  // names this plan instance, OR when it names none at all (legacy row, which
  // the original key already treated as the tenant's invoice for the period).
  //
  // INV-TRUTH-004: "normally a handful" is an ASSUMPTION, and a `.limit(N)`
  // result must never be diffed as if it were the complete candidate set. The
  // backend mints one invoice per plan instance per period
  // (owner-invoice.helper.ts:253, :328), so a tenant with many plan instances
  // can carry more than the cap in one billing window; past the cap a truncated
  // read's `null` is indistinguishable from a genuine absence and the caller
  // mints a DUPLICATE BILLABLE INVOICE. The `@@unique([tenant_id,
  // plan_instance_id, billing_period_start, billing_period_end])` does not
  // backstop it: this INSERT never populates `plan_instance_id` (the
  // discriminator lives only inside `line_items` JSON), and Postgres treats
  // NULLs as distinct — and every duplicate makes the next read likelier to
  // truncate.
  //
  // So read ONE row past the cap purely to detect truncation. A hit inside the
  // rows we did get is definitive (return it — that is the idempotent answer).
  // A MISS on a truncated set proves nothing, so fail closed and raise: the
  // caller answers 500 and the operator can retry or narrow, which is strictly
  // better than silently double-billing a tenant.
  const { data: candidates, error } = await db
    .from("subscription_invoices")
    .select()
    .eq("tenant_id", tenantId)
    .eq("billing_period_start", periodStart)
    .eq("billing_period_end", periodEnd)
    .in("status", ["draft", "pending"])
    .order("created_at", { ascending: true })
    .limit(OPEN_INVOICE_DEDUP_SCAN_LIMIT);
  if (error) {
    throw new Error(
      `subscription_invoices dedup read failed for tenant ${tenantId}: ${
        (error as { message?: string })?.message ?? "unknown"
      }`,
    );
  }
  const rows = (candidates ?? []) as Array<Record<string, unknown>>;
  const namesThisPlan = (row: Record<string, unknown>): boolean => {
    const items = row.line_items;
    if (!Array.isArray(items) || items.length === 0) return true; // legacy row
    return items.some(
      (li) =>
        li !== null &&
        typeof li === "object" &&
        (li as Record<string, unknown>).plan_instance_id === planInstanceId,
    );
  };
  const match = rows.find(namesThisPlan);
  if (match) return match;
  if (rows.length >= OPEN_INVOICE_DEDUP_SCAN_LIMIT) {
    throw new Error(
      `subscription_invoices dedup read was truncated at ${OPEN_INVOICE_DEDUP_MAX_CANDIDATES} open invoices for tenant ${tenantId} (${periodStart}..${periodEnd}); refusing to mint a possibly duplicate invoice`,
    );
  }
  return null;
}

export const handleGenerateSubscriptionInvoice = async (
  req: Request,
): Promise<Response> => {
  let releaseReservation: (() => Promise<void>) | null = null;
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    // SECURITY (R6-27 sibling — cross-tenant WRITE): the previous code only
    // checked for the PRESENCE of an Authorization header, then inserted a
    // subscription_invoices row for whatever tenantId the body named. Any
    // authenticated user could mint invoices against arbitrary tenants. Minting
    // subscription invoices is a platform-billing operation, so require a valid
    // JWT AND the platform_admin role (same gate as get-platform-stripe-settings).
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(
      token,
    );
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    // FAIL CLOSED: owner-billing/subscription-invoice data must never be
    // minted by a STUDENT/PARENT. Roles live in the canonical `user_roles`
    // table (the `profiles` table has NO `role` column — selecting it errors and
    // would 403 EVERY legitimate caller), keyed by the JWT user.id. Mirror the
    // sibling sync-bank-account / get-integration-credentials functions. 403
    // unless the caller holds a finance/admin role (or platform_admin operator).
    // INV-CONC-003: supabase-js RESOLVES with { error }; it never throws, so an
    // undestructured error left `callerRoles` null and this gate read a
    // PostgREST outage as "this caller holds no roles" -> a flat 403 for a
    // legitimate tenant-wide owner. The outer try/catch could never see it. A
    // failed authorization read is UNAVAILABLE (503), never a denial.
    const { data: callerRoles, error: callerRolesError } = await supabase
      .from("user_roles")
      .select("role, tenant_id")
      .eq("user_id", user.id)
      // SECURITY: user_roles rows with an organization_id are school-scoped.
      // This creates a tenant-wide SaaS invoice, so a role for school A must
      // never authorize billing changes that affect every school in the tenant.
      .is("organization_id", null);
    if (callerRolesError) {
      return new Response(
        JSON.stringify({ error: "Unable to verify user permissions" }),
        {
          status: 503,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const FINANCE_ADMIN_ROLES = [
      "admin",
      "school_admin",
      "principal",
      "owner",
      "finance",
      "bursar",
      "platform_admin",
    ];
    const normalizedRoles = (callerRoles ?? []).map((r) => ({
      role: String(r.role).toLowerCase(),
      tenant_id: r.tenant_id,
    }));
    if (!normalizedRoles.some((r) => FINANCE_ADMIN_ROLES.includes(r.role))) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }
    const isPlatformAdmin = normalizedRoles.some((r) =>
      r.role === "platform_admin"
    );

    const body: SubscriptionInvoiceRequest = await req.json().catch(() => ({}));
    const { planInstanceId, billingPeriodStart, billingPeriodEnd } = body;

    if (!planInstanceId || !billingPeriodStart || !billingPeriodEnd) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Resolve the tenant + billed amount server-side from the plan instance —
    // never trust a client-supplied tenantId/amount. A missing instance is a
    // 404, not a fabricated invoice.
    // INV-CONC-003: the same defect in read form. `.maybeSingle()` resolves as
    // { data: null, error } on an outage, so an unchecked read turned a
    // transient PostgREST failure into a confident "Plan instance not found"
    // 404 for a plan that exists — the client then stops retrying.
    const { data: planInstance, error: planInstanceError } = await supabase
      .from("plan_instances")
      .select("tenant_id, plan_definition_id, billing_cycle")
      .eq("id", planInstanceId)
      .maybeSingle();

    if (planInstanceError) {
      return new Response(
        JSON.stringify({ error: "Unable to load the plan instance" }),
        {
          status: 503,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    if (!planInstance?.tenant_id) {
      return new Response(
        JSON.stringify({ error: "Plan instance not found" }),
        {
          status: 404,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // CROSS-TENANT WRITE GUARD: a finance/admin user of tenant A must not mint a
    // subscription invoice against tenant B's plan instance. platform_admin is a
    // global platform-billing operator and is exempt. For every other caller,
    // require a finance/admin role scoped to the resolved plan-instance tenant.
    if (!isPlatformAdmin) {
      const authorizedForTenant = normalizedRoles.some(
        (r) =>
          r.tenant_id === planInstance.tenant_id &&
          FINANCE_ADMIN_ROLES.includes(r.role),
      );
      if (!authorizedForTenant) {
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 403,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        });
      }
    }

    // Price from plan_definitions — the table plan_instances.plan_definition_id
    // actually references (see resolvePlanInstanceAmount). The old
    // subscription_plans lookup never matched, minting every invoice at 0.
    const amount = await resolvePlanInstanceAmount(
      supabase,
      planInstance.plan_definition_id,
      planInstance.billing_cycle,
    );

    // subscription_invoices billing-period columns are @db.Date — normalize the
    // ISO timestamps the caller sends down to a YYYY-MM-DD date string.
    const periodStart = billingPeriodStart.slice(0, 10);
    const periodEnd = billingPeriodEnd.slice(0, 10);

    // Atomically claim this tenant/plan-instance/period before the existing-row
    // read. The idempotency_keys primary key closes the read-then-insert race;
    // concurrent callers receive the first cached response or a 409 while it
    // is still in flight, never a second invoice.
    const reservationKey = buildInvoiceReservationKey({
      tenantId: planInstance.tenant_id,
      planInstanceId,
      periodStart,
      periodEnd,
    });
    const reservationDeps = {
      insert: async (key: string) => {
        const { error } = await supabase.from("idempotency_keys").insert(
          buildInvoiceReservationRow(key, planInstance.tenant_id),
        );
        return { error };
      },
      select: async (key: string) => {
        const { data, error } = await supabase
          .from("idempotency_keys")
          .select("response, status_code")
          .eq("key", key)
          .maybeSingle();
        return { data, error };
      },
      complete: async (key: string, response: unknown, statusCode: number) => {
        const { data, error } = await supabase
          .from("idempotency_keys")
          .update({ response, status_code: statusCode })
          .eq("key", key)
          .is("response", null)
          .select("key");
        return { data, error };
      },
      release: async (key: string) => {
        const { data, error } = await supabase
          .from("idempotency_keys")
          .delete()
          .eq("key", key)
          .is("response", null)
          .select("key");
        return { data, error };
      },
    };
    const reservation = await reserveInvoiceGeneration(
      reservationDeps,
      reservationKey,
    );
    if (reservation.status === "cached") {
      return new Response(JSON.stringify(reservation.response), {
        status: reservation.statusCode,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }
    if (reservation.status === "in_flight") {
      return new Response(
        JSON.stringify({ error: "Invoice generation already in progress" }),
        {
          status: 409,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    releaseReservation = () =>
      releaseInvoiceGeneration(reservationDeps, reservationKey);

    // Idempotency pre-check, discriminated by PLAN INSTANCE (see
    // findExistingOpenInvoice): a retry returns THIS instance's open invoice,
    // while a second plan instance sharing the tenant + window still mints its
    // own.
    const existing = await findExistingOpenInvoice(
      supabase,
      planInstance.tenant_id,
      periodStart,
      periodEnd,
      planInstanceId,
    );

    if (existing) {
      const payload = { success: true, invoice: existing };
      await completeInvoiceGeneration(
        reservationDeps,
        reservationKey,
        200,
        payload,
      );
      releaseReservation = null;
      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    const invoiceNumber = `INV-${Date.now().toString(36).toUpperCase()}`;
    const { data: invoice, error } = await supabase
      .from("subscription_invoices")
      .insert({
        tenant_id: planInstance.tenant_id,
        invoice_number: invoiceNumber,
        amount,
        total_amount: amount,
        billing_period_start: periodStart,
        billing_period_end: periodEnd,
        due_date: periodEnd,
        status: "pending",
        // Carries the plan-instance discriminator the dedup pre-check keys on.
        line_items: buildInvoiceLineItems(
          planInstanceId,
          amount,
          periodStart,
          periodEnd,
        ),
      })
      .select()
      .single();

    if (error) throw error;

    const payload = { success: true, invoice };
    await completeInvoiceGeneration(
      reservationDeps,
      reservationKey,
      200,
      payload,
    );
    releaseReservation = null;
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    if (releaseReservation) {
      try {
        await releaseReservation();
      } catch (releaseError) {
        console.error("Invoice reservation release error:", releaseError);
      }
    }
    console.error("Invoice generation error:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to generate invoice",
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  }
};

// Only bind the HTTP listener when run as the function entrypoint — importing
// this module in tests (to unit-test resolvePlanInstanceAmount /
// findExistingOpenInvoice) must NOT start a server.
if (import.meta.main) {
  serve(handleGenerateSubscriptionInvoice);
}
