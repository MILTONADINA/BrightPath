// Edge Function: Initiate MTN Mobile Money Payment
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { interpretPendingInsert } from "../_shared/pending-payment-result.ts";
import { isMtnSupportedCurrency } from "./currency-guard.ts";
import { isTerminalInvoiceStatus } from "../initiate-mpesa-payment/payable-status.ts";

interface MtnRequest {
  phone_number: string;
  amount: number;
  invoice_id: string;
  reference?: string;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // --- Verify JWT token ---
    const supabaseUrlAuth = Deno.env.get("SUPABASE_URL")!;
    const supabaseKeyAuth = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseClient = createClient(supabaseUrlAuth, supabaseKeyAuth);

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabaseClient.auth
      .getUser(token);
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        {
          status: 401,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Get user's tenant_id from profile
    const { data: userProfile } = await supabaseClient
      .from("profiles")
      .select("tenant_id")
      .eq("id", user.id)
      .single();

    const userTenantId = userProfile?.tenant_id;

    // Fail-closed role gate (mirrors initiate-mpesa-payment / initiate-airtel-
    // payment). The service_role key bypasses RLS and there is no NestJS guard,
    // so without this ANY authenticated tenant member (student/parent) could
    // trigger a billable MTN request-to-pay push against an invoice. This fn
    // services owner-subscription billing → finance tiers only.
    const { data: callerRoles } = await supabaseClient
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("tenant_id", userTenantId ?? "");
    const FIN_ROLES = ["owner", "admin", "finance", "bursar", "platform_admin"];
    const hasFinanceRole = (callerRoles ?? []).some((r) =>
      FIN_ROLES.includes(String(r?.role ?? "").toLowerCase())
    );
    if (!hasFinanceRole) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    const body: MtnRequest = await req.json();
    // A client-supplied `amount` is deliberately ignored — derived below.
    const { phone_number, invoice_id, reference } = body;

    if (!phone_number || !invoice_id) {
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

    // Derive the amount from the tenant-scoped invoice — never trust the
    // client-supplied amount (a tenant could otherwise mark a subscription
    // invoice paid for any smaller amount), and reject cross-tenant ids (404).
    const { data: invoice } = await supabaseClient
      .from("subscription_invoices")
      .select("total_amount, currency, status")
      .eq("id", invoice_id)
      .eq("tenant_id", userTenantId ?? "")
      .maybeSingle();
    if (!invoice) {
      return new Response(JSON.stringify({ error: "Invoice not found" }), {
        status: 404,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }
    // Reject terminal (already-settled / voided) invoices BEFORE the double-tap
    // cooldown. Once an invoice is 'paid'/'cancelled'/'void' no pending row
    // exists, so the 2-minute window below would wave a re-charge through and
    // collect money against a settled invoice with nothing to reconcile it —
    // the same re-charge bug fixed in initiate-mpesa-payment / stripe. Mirrors
    // that 409 INVOICE_NOT_PAYABLE guard. 'partial'/'draft'/'sent' stay payable.
    if (isTerminalInvoiceStatus(invoice.status)) {
      return new Response(
        JSON.stringify({
          error: "Invoice is not payable",
          code: "INVOICE_NOT_PAYABLE",
        }),
        {
          status: 409,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    // Charge the OUTSTANDING balance, never the full face value. A 'partial'
    // invoice already has completed payments against it (subscription_invoices
    // has no amount_paid column, so aggregate completed subscription_payments) —
    // charging total_amount here would over-collect the already-paid portion.
    const { data: priorPaid, error: priorPaidError } = await supabaseClient
      .from("subscription_payments")
      .select("amount")
      .eq("invoice_id", invoice_id)
      .eq("status", "completed");
    // FAIL CLOSED: a failed select resolves as {data:null,error} (no throw);
    // trusting null would set alreadyPaid=0 and re-charge the FULL total_amount
    // on a partial invoice. If prior payments cannot be read, refuse the charge.
    if (priorPaidError) {
      return new Response(
        JSON.stringify({
          error: "Could not verify prior payments; please retry",
          code: "PAYMENT_PRECHECK_FAILED",
        }),
        {
          status: 503,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    const alreadyPaid = (priorPaid ?? []).reduce(
      (sum: number, r: { amount: number | string }) => sum + Number(r.amount),
      0,
    );
    const amount =
      Math.round((Number(invoice.total_amount) - alreadyPaid) * 100) / 100;
    if (amount <= 0) {
      return new Response(
        JSON.stringify({
          error: "Invoice is already fully paid",
          code: "INVOICE_NOT_PAYABLE",
        }),
        {
          status: 409,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Fail-closed on currency mismatch. MTN MoMo Uganda only settles in UGX and
    // there is no FX-conversion service wired in here. The invoice.currency
    // schema-defaults to 'USD', so charging the invoice's numeric amount as UGX
    // would collect ~1/100th of a USD invoice — and because mtn-webhook
    // reconciles by numeric amount only, the USD invoice would still be marked
    // paid. Reject anything that isn't already UGX and route it to card/Stripe.
    if (!isMtnSupportedCurrency(invoice.currency)) {
      return new Response(
        JSON.stringify({
          error:
            "MTN Mobile Money only supports UGX-denominated invoices; use card/Stripe for this invoice.",
          code: "CURRENCY_NOT_SUPPORTED",
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // --- 2-minute cooldown: prevent duplicate payment initiation ---
    const cooldownClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // NOTE: OWNER SUBSCRIPTION billing only — writes to `subscription_payments`,
    // never the student-fee `payments` table.
    const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString();
    const { data: recentPending } = await cooldownClient
      .from("subscription_payments")
      .select("id, created_at")
      .eq("invoice_id", invoice_id)
      .eq("status", "pending")
      .gte("created_at", twoMinutesAgo)
      .limit(1)
      .maybeSingle();

    if (recentPending) {
      return new Response(
        JSON.stringify({
          error:
            "A payment for this invoice was initiated recently. Please wait 2 minutes before trying again.",
        }),
        {
          status: 429,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const mtnApiKey = Deno.env.get("MTN_API_KEY");
    const mtnUserId = Deno.env.get("MTN_USER_ID");
    const mtnCallbackUrl = Deno.env.get("MTN_CALLBACK_URL");
    const environment = Deno.env.get("MTN_ENVIRONMENT") || "sandbox";

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const formattedPhone = formatMtnPhone(phone_number);

    if (!mtnApiKey || !mtnUserId) {
      // Fail-closed when the provider is not configured. Never fabricate a
      // success or insert a fabricated payment row.
      console.error(
        "[initiate-mtn-payment] MTN credentials not configured — failing closed",
      );
      return new Response(
        JSON.stringify({
          error: "MTN Mobile Money payment provider is not configured.",
          code: "PROVIDER_NOT_CONFIGURED",
        }),
        {
          status: 503,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Production: MTN MoMo API
    const baseUrl = environment === "production"
      ? "https://proxy.momoapi.mtn.com"
      : "https://sandbox.momodeveloper.mtn.com";

    // R48: a crypto-random UUID (not `TXN${Date.now()}`) — a millisecond
    // reference collides across concurrent/cross-tenant initiations (the webhook
    // .maybeSingle() then errors on a 2-row match → money collected, never
    // credited) and is guessable. A UUID is also the valid X-Reference-Id shape.
    const externalId = crypto.randomUUID();

    const response = await fetch(`${baseUrl}/collection/v1_0/requesttopay`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${mtnApiKey}`,
        "X-Reference-Id": externalId,
        "X-Target-Environment": environment,
        "Ocp-Apim-Subscription-Key": mtnApiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: String(Math.round(amount)),
        currency: "UGX", // MTN Uganda default
        externalId,
        payer: {
          partyIdType: "MSISDN",
          partyId: formattedPhone,
        },
        payerMessage: reference || `School Fee Payment`,
        payeeNote: `Invoice ${invoice_id.substring(0, 8)}`,
      }),
    });

    if (!response.ok && response.status !== 202) {
      const errorData = await response.text();
      throw new Error(`MTN API error: ${errorData}`);
    }

    // R10-11: the MTN request-to-pay is now LIVE. supabase-js .insert()
    // RESOLVES with { error } on a DB/RLS failure (it does NOT throw), so a
    // bare unchecked insert would silently lose the pending row while still
    // returning success — the payer confirms, money is collected, and
    // mtn-webhook later returns "Payment not found" with nothing to reconcile.
    // Mirror the round-7 finance-momo two-phase guard: capture the error, log
    // the orphaned reference, and surface a failure instead of a false success.
    const pendingInsert = await supabase
      .from("subscription_payments")
      .insert({
        invoice_id,
        // Store the SAME rounded value that was charged to the provider
        // (MTN request-to-pay above uses String(Math.round(amount))). Storing
        // the unrounded fractional `amount` here made mtn-webhook's
        // reconcileSubscription reject the genuine callback, because the
        // callback mirrors the rounded charged value and
        // Math.abs(callbackAmount - pendingSub.amount) > 0.01.
        amount: Math.round(amount),
        currency: "UGX",
        payment_method: "mtn_mobile_money",
        payment_reference: externalId,
        status: "pending",
        tenant_id: userTenantId,
      });

    const pendingDecision = interpretPendingInsert(pendingInsert, {
      provider: "MTN request-to-pay",
      invoiceId: invoice_id,
      tenantId: userTenantId,
      reference: externalId,
    });
    if (!pendingDecision.persisted) {
      console.error(pendingDecision.logMessage);
      return new Response(
        JSON.stringify({
          error:
            "Payment was initiated but could not be recorded. Please contact support before retrying.",
          reference: externalId,
        }),
        {
          status: 502,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        transaction_id: externalId,
        message: "Payment request sent to phone",
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    console.error("MTN payment error:", error);
    return new Response(
      JSON.stringify({
        error: "Payment initiation failed",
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
});

function formatMtnPhone(phone: string): string {
  let cleaned = phone.replace(/\D/g, "");
  if (cleaned.startsWith("0")) {
    cleaned = "256" + cleaned.substring(1); // Uganda code
  } else if (!cleaned.startsWith("256")) {
    cleaned = "256" + cleaned;
  }
  return cleaned;
}
