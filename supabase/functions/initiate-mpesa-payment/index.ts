// Edge Function: Initiate M-Pesa Payment
// Integrates with Safaricom Daraja API for STK Push
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { interpretPendingInsert } from "../_shared/pending-payment-result.ts";
import { resolveMpesaCallbackUrl } from "./callback-url.ts";
import { isTerminalInvoiceStatus } from "./payable-status.ts";
import { isMpesaSupportedCurrency } from "./currency-guard.ts";
// Centralized CORS allowlist (../_shared/cors.ts) — includes the deployed
// portal origin https://bright-path-ten.vercel.app. A local hardcoded list
// here previously fell back to http://localhost:5173, which broke the owner
// M-Pesa subscription flow in production (browser blocked the response).
import { corsHeaders } from "../_shared/cors.ts";

interface MpesaRequest {
  phone_number: string;
  amount: number;
  invoice_id: string;
  account_reference?: string;
  description?: string;
}

interface MpesaTokenResponse {
  access_token: string;
  expires_in: string;
}

interface StkPushResponse {
  MerchantRequestID: string;
  CheckoutRequestID: string;
  ResponseCode: string;
  ResponseDescription: string;
  CustomerMessage: string;
}

serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const cors = corsHeaders(origin);

  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: cors });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
          headers: { ...cors, "Content-Type": "application/json" },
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
          headers: { ...cors, "Content-Type": "application/json" },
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

    // Fail-closed role gate (mirrors send-payment-reminder / generate-subscription-
    // invoice). The service_role key bypasses RLS and there is no NestJS guard, so
    // without this ANY authenticated user could trigger an STK Push against an
    // invoice. This fn services owner-subscription billing → finance tiers only.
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

    // Parse request body. NOTE: a client-supplied `amount` is deliberately
    // ignored — the charge is derived from the invoice server-side (below).
    const body: MpesaRequest = await req.json();
    const { phone_number, invoice_id, account_reference, description } = body;

    if (!phone_number || !invoice_id) {
      return new Response(
        JSON.stringify({
          error: "Missing required fields: phone_number, invoice_id",
        }),
        {
          status: 400,
          headers: { ...cors, "Content-Type": "application/json" },
        },
      );
    }

    // Resolve the invoice scoped to the caller's tenant and derive the amount
    // from it. Trusting the client-supplied amount would let a tenant mark a
    // subscription invoice 'paid' by paying any smaller amount; scoping by
    // tenant also rejects cross-tenant invoice ids (404).
    const { data: invoice } = await supabaseClient
      .from("subscription_invoices")
      .select("total_amount, currency, status")
      .eq("id", invoice_id)
      .eq("tenant_id", userTenantId ?? "")
      .maybeSingle();

    if (!invoice) {
      return new Response(JSON.stringify({ error: "Invoice not found" }), {
        status: 404,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }
    // Reject terminal (already-settled / voided) invoices BEFORE the double-tap
    // guard. Once an invoice is 'paid' no pending row exists, so the 2-minute
    // window would otherwise wave a re-charge through and collect money against a
    // settled invoice. 'partial'/'draft'/'sent' stay payable (top-ups allowed).
    if (isTerminalInvoiceStatus(invoice.status)) {
      return new Response(
        JSON.stringify({
          error: "Invoice is not payable",
          code: "INVOICE_NOT_PAYABLE",
        }),
        {
          status: 409,
          headers: { ...cors, "Content-Type": "application/json" },
        },
      );
    }

    // Charge the OUTSTANDING balance, never the full face value (mirrors
    // initiate-airtel/mtn-payment). A 'partial' invoice already has completed
    // subscription_payments, so charging total_amount would over-collect the
    // already-paid portion. FAIL CLOSED if the prior-payments read errors — a
    // null result would set alreadyPaid=0 and re-charge the full total.
    const { data: priorPaid, error: priorPaidError } = await supabaseClient
      .from("subscription_payments")
      .select("amount")
      .eq("invoice_id", invoice_id)
      .eq("status", "completed");
    if (priorPaidError) {
      return new Response(
        JSON.stringify({
          error: "Could not verify prior payments; please retry",
          code: "PAYMENT_PRECHECK_FAILED",
        }),
        { status: 503, headers: { ...cors, "Content-Type": "application/json" } },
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
        { status: 409, headers: { ...cors, "Content-Type": "application/json" } },
      );
    }

    // Fail-closed on currency mismatch — mirrors initiate-mtn-payment. M-Pesa
    // (Safaricom Daraja) only settles in KES and no FX-conversion is wired in
    // here. invoice.currency schema-defaults to 'USD', so charging a USD
    // invoice's numeric amount as KES would collect the wrong value while
    // mpesa-webhook still marks the invoice paid. Reject anything that isn't
    // already KES and route it to card/Stripe.
    if (!isMpesaSupportedCurrency(invoice.currency)) {
      return new Response(
        JSON.stringify({
          error:
            "M-Pesa only supports KES-denominated invoices; use card/Stripe for this invoice.",
          code: "CURRENCY_NOT_SUPPORTED",
        }),
        {
          status: 400,
          headers: { ...cors, "Content-Type": "application/json" },
        },
      );
    }

    // --- Double-tap prevention ---
    // Block duplicate STK Push for the same invoice within 2 minutes.
    // Prevents parents from accidentally initiating two payments.
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // NOTE: This edge function services OWNER SUBSCRIPTION billing only.
    // It writes to `subscription_payments` (NOT the student-fee `payments`
    // table). Student fee payments use the backend /finance/* gateway path.
    const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString();
    const { data: recentPending } = await supabase
      .from("subscription_payments")
      .select("id")
      .eq("invoice_id", invoice_id)
      .eq("status", "pending")
      .gte("created_at", twoMinutesAgo)
      .limit(1);

    if (recentPending && recentPending.length > 0) {
      return new Response(
        JSON.stringify({
          error:
            "A payment for this invoice is already being processed. Please wait 2 minutes before retrying.",
          code: "PAYMENT_COOLDOWN",
        }),
        {
          status: 429,
          headers: { ...cors, "Content-Type": "application/json" },
        },
      );
    }

    // Format phone number (ensure 254XXXXXXXXX format)
    const formattedPhone = formatPhoneNumber(phone_number);

    // Get M-Pesa credentials from environment
    const consumerKey = Deno.env.get("MPESA_CONSUMER_KEY");
    const consumerSecret = Deno.env.get("MPESA_CONSUMER_SECRET");
    const passkey = Deno.env.get("MPESA_PASSKEY");
    const shortcode = Deno.env.get("MPESA_SHORTCODE") || "174379"; // Sandbox default
    const callbackUrl = resolveMpesaCallbackUrl(
      Deno.env.get("MPESA_CALLBACK_URL"),
      Deno.env.get("MPESA_WEBHOOK_SECRET"),
    );
    const environment = Deno.env.get("MPESA_ENVIRONMENT") || "sandbox";

    // Fail-closed when the provider is not configured. We never fabricate a
    // success or insert a fabricated payment row (mirrors the backend
    // FinancialMpesaService fail-closed posture — MPESA_NOT_CONFIGURED).
    if (!consumerKey || !consumerSecret || !callbackUrl) {
      console.error(
        "[initiate-mpesa-payment] M-Pesa credentials or callback URL not configured correctly — failing closed",
      );
      return new Response(
        JSON.stringify({
          error: "M-Pesa payment provider is not configured.",
          code: "PROVIDER_NOT_CONFIGURED",
        }),
        {
          status: 503,
          headers: { ...cors, "Content-Type": "application/json" },
        },
      );
    }

    // Production mode - call Daraja API
    const baseUrl = environment === "production"
      ? "https://api.safaricom.co.ke"
      : "https://sandbox.safaricom.co.ke";

    // Step 1: Get access token
    const authString = btoa(`${consumerKey}:${consumerSecret}`);
    const tokenResponse = await fetch(
      `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
      {
        method: "GET",
        headers: {
          Authorization: `Basic ${authString}`,
        },
      },
    );

    if (!tokenResponse.ok) {
      throw new Error("Failed to get M-Pesa access token");
    }

    const tokenData: MpesaTokenResponse = await tokenResponse.json();
    const accessToken = tokenData.access_token;

    // Step 2: Generate timestamp and password
    const timestamp = getTimestamp();
    const password = btoa(`${shortcode}${passkey}${timestamp}`);

    // Step 3: Initiate STK Push
    const stkPushPayload = {
      BusinessShortCode: shortcode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: "CustomerPayBillOnline",
      Amount: Math.round(amount),
      PartyA: formattedPhone,
      PartyB: shortcode,
      PhoneNumber: formattedPhone,
      CallBackURL: callbackUrl,
      AccountReference: account_reference ||
        `INV-${invoice_id.substring(0, 8)}`,
      TransactionDesc: description || "School Fee Payment",
    };

    const stkResponse = await fetch(
      `${baseUrl}/mpesa/stkpush/v1/processrequest`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(stkPushPayload),
      },
    );

    const stkData: StkPushResponse = await stkResponse.json();

    if (stkData.ResponseCode !== "0") {
      throw new Error(stkData.ResponseDescription || "STK Push failed");
    }

    // Store pending transaction (reuse the service-role client from the
    // double-tap guard above — re-declaring supabase/supabaseUrl in the same
    // scope was a redeclaration error).
    //
    // R10-11: the STK push is now LIVE at Safaricom. supabase-js .insert()
    // RESOLVES with { error } on a DB/RLS failure (it does NOT throw), so a
    // bare unchecked insert would silently lose the pending row while still
    // returning success — the payer confirms, money is collected, and the
    // webhook has no row to reconcile against ("No pending payment found").
    // Mirror the round-7 finance-momo two-phase guard: capture the error,
    // log the orphaned reference for manual reconciliation, and surface a
    // failure instead of a false success.
    const pendingInsert = await supabase
      .from("subscription_payments")
      .insert({
        invoice_id,
        // R62-02: store the SAME rounded value that was charged to Daraja
        // (Amount: Math.round(amount) above). Storing the unrounded fractional
        // total here disagrees with the charge by up to ~1 unit on every
        // fractional-total invoice — the sibling MTN/Airtel initiators were
        // aligned to the rounded store in round 59.
        amount: Math.round(amount),
        currency: "KES",
        payment_method: "mpesa",
        payment_reference: stkData.CheckoutRequestID,
        status: "pending",
        tenant_id: userTenantId,
      });

    const pendingDecision = interpretPendingInsert(pendingInsert, {
      provider: "M-Pesa STK push",
      invoiceId: invoice_id,
      tenantId: userTenantId,
      reference: stkData.CheckoutRequestID,
    });
    if (!pendingDecision.persisted) {
      console.error(pendingDecision.logMessage);
      return new Response(
        JSON.stringify({
          error:
            "Payment was initiated but could not be recorded. Please contact support before retrying.",
          reference: stkData.CheckoutRequestID,
        }),
        {
          status: 502,
          headers: { ...cors, "Content-Type": "application/json" },
        },
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        checkout_request_id: stkData.CheckoutRequestID,
        merchant_request_id: stkData.MerchantRequestID,
        message: stkData.CustomerMessage,
      }),
      {
        status: 200,
        headers: { ...cors, "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    console.error("M-Pesa payment error:", error);
    return new Response(
      JSON.stringify({
        error: "Payment initiation failed",
      }),
      {
        status: 500,
        headers: { ...cors, "Content-Type": "application/json" },
      },
    );
  }
});

function formatPhoneNumber(phone: string): string {
  // Remove all non-digits
  let cleaned = phone.replace(/\D/g, "");

  // Handle various formats
  if (cleaned.startsWith("0")) {
    cleaned = "254" + cleaned.substring(1);
  } else if (cleaned.startsWith("+")) {
    cleaned = cleaned.substring(1);
  } else if (!cleaned.startsWith("254")) {
    cleaned = "254" + cleaned;
  }

  return cleaned;
}

function getTimestamp(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  const seconds = String(now.getSeconds()).padStart(2, "0");
  return `${year}${month}${day}${hours}${minutes}${seconds}`;
}
