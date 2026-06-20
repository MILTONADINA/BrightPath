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

interface SubscriptionInvoiceRequest {
  planInstanceId?: string;
  billingPeriodStart?: string;
  billingPeriodEnd?: string;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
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
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // FAIL CLOSED: owner-billing/subscription-invoice data must never be
    // minted by a STUDENT/PARENT. Roles live in the canonical `user_roles`
    // table (the `profiles` table has NO `role` column — selecting it errors and
    // would 403 EVERY legitimate caller), keyed by the JWT user.id. Mirror the
    // sibling sync-bank-account / get-integration-credentials functions. 403
    // unless the caller holds a finance/admin role (or platform_admin operator).
    const { data: callerRoles } = await supabase
      .from("user_roles")
      .select("role, tenant_id")
      .eq("user_id", user.id);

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
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }
    const isPlatformAdmin = normalizedRoles.some((r) => r.role === "platform_admin");

    const body: SubscriptionInvoiceRequest = await req.json().catch(() => ({}));
    const { planInstanceId, billingPeriodStart, billingPeriodEnd } = body;

    if (!planInstanceId || !billingPeriodStart || !billingPeriodEnd) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Resolve the tenant + billed amount server-side from the plan instance —
    // never trust a client-supplied tenantId/amount. A missing instance is a
    // 404, not a fabricated invoice.
    const { data: planInstance } = await supabase
      .from("plan_instances")
      .select("tenant_id, plan_definition_id, billing_cycle")
      .eq("id", planInstanceId)
      .maybeSingle();

    if (!planInstance?.tenant_id) {
      return new Response(JSON.stringify({ error: "Plan instance not found" }), {
        status: 404,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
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
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        });
      }
    }

    let amount = 0;
    if (planInstance.plan_definition_id) {
      const { data: plan } = await supabase
        .from("subscription_plans")
        .select("price_monthly, price_annually")
        .eq("id", planInstance.plan_definition_id)
        .maybeSingle();
      if (plan) {
        const isAnnual = planInstance.billing_cycle === "annually" ||
          planInstance.billing_cycle === "annual" ||
          planInstance.billing_cycle === "yearly";
        amount = Number(
          (isAnnual ? plan.price_annually : plan.price_monthly) ?? 0
        );
      }
    }

    const invoiceNumber = `INV-${Date.now().toString(36).toUpperCase()}`;
    // subscription_invoices billing-period columns are @db.Date — normalize the
    // ISO timestamps the caller sends down to a YYYY-MM-DD date string.
    const periodStart = billingPeriodStart.slice(0, 10);
    const periodEnd = billingPeriodEnd.slice(0, 10);

    // IDEMPOTENCY (R-16): a retried PaymentStep submit would otherwise mint a
    // second invoice for the SAME tenant + billing window (the invoice_number is
    // time-based, so it never collides). subscription_invoices has no
    // plan_instance_id column, so a (tenant_id, period) unique constraint would
    // wrongly block two distinct plan instances sharing a window — instead
    // pre-check for an already-open invoice (status default 'draft', this fn
    // writes 'pending') for this exact tenant + period and return it unchanged.
    const { data: existing } = await supabase
      .from("subscription_invoices")
      .select()
      .eq("tenant_id", planInstance.tenant_id)
      .eq("billing_period_start", periodStart)
      .eq("billing_period_end", periodEnd)
      .in("status", ["draft", "pending"])
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (existing) {
      return new Response(JSON.stringify({ success: true, invoice: existing }), {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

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
      })
      .select()
      .single();

    if (error) throw error;

    return new Response(JSON.stringify({ success: true, invoice }), {
      status: 200,
      headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Invoice generation error:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to generate invoice",
      }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
