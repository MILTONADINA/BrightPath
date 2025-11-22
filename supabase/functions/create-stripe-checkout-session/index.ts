import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { edgeConfig, createErrorResponse } from "../_shared/config.ts";
import { fetchWithTimeout } from "../_shared/fetch-with-timeout.ts";
import { validateOrigin, getCorsHeaders, handleCorsPreflightPayment } from "../_shared/cors.ts";
import { checkIdempotencyKey, storeIdempotencyKey } from "../_shared/idempotency.ts";
import { toMinorUnits } from "../_shared/currency.ts";

// Stripe API credentials
const STRIPE_SECRET_KEY = Deno.env.get("STRIPE_SECRET_KEY");
const STRIPE_API_BASE_URL = "https://api.stripe.com/v1";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";

serve(async (req) => {
  // Handle OPTIONS preflight
  if (req.method === "OPTIONS") {
    return handleCorsPreflightPayment(req);
  }

  // Validate origin (strict CORS)
  const originError = validateOrigin(req);
  if (originError) return originError;

  try {
    // Check idempotency key
    const idempotencyKey = req.headers.get('idempotency-key') || `checkout-${Date.now()}-${Math.random()}`;

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Check for duplicate idempotency key
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { exists, response } = await checkIdempotencyKey(supabase as any, idempotencyKey);
    if (exists) {
      return new Response(JSON.stringify(response), {
        status: 409,
        headers: { ...getCorsHeaders(req.headers.get('origin')), 'Content-Type': 'application/json' }
      });
    }

    const { invoiceId, invoiceNumber, amount, currency = "kes", email, studentName } = await req.json();

    if (!invoiceId || !amount || amount <= 0) {
      return createErrorResponse("Invalid request: invoiceId and amount are required", "INVALID_REQUEST", {}, 400);
    }

    // Check if Stripe is configured
    if (!STRIPE_SECRET_KEY) {
      return createErrorResponse(
        "Card payment gateway not configured. Please add your Stripe API credentials in Settings > Integrations.",
        "STRIPE_NOT_CONFIGURED",
        {},
        503
      );
    }

    // Fetch invoice to verify it exists
    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .select("id, invoice_number, total_amount, paid_amount, student_id, tenant_id")
      .eq("id", invoiceId)
      .single();

    if (invoiceError || !invoice) {
      return createErrorResponse("Invoice not found", "INVOICE_NOT_FOUND", {}, 404);
    }

    // Verify amount matches balance
    const balance = invoice.total_amount - (invoice.paid_amount || 0);
    if (Math.abs(amount - balance) > 0.01) {
      return createErrorResponse(
        `Payment amount (${amount}) does not match invoice balance (${balance})`,
        "AMOUNT_MISMATCH",
        {},
        400
      );
    }

    // Convert amount to minor units (cents)
    const amountMinor = toMinorUnits(amount, currency);
    const amountInCents = amountMinor;

    // Get webhook URL for success/cancel callbacks
    const webhookUrl = `${SUPABASE_URL}/functions/v1/stripe-webhook`;
    const successUrl = `${SUPABASE_URL.replace('/rest/v1', '')}/payment-success?invoice=${invoiceId}`;
    const cancelUrl = `${SUPABASE_URL.replace('/rest/v1', '')}/payment-cancel?invoice=${invoiceId}`;

    // Create Stripe Checkout Session
    const checkoutSessionParams = new URLSearchParams({
      "payment_method_types[]": "card",
      "line_items[0][price_data][currency]": currency.toLowerCase(),
      "line_items[0][price_data][product_data][name]": `Invoice ${invoiceNumber || invoice.invoice_number}`,
      "line_items[0][price_data][product_data][description]": `Payment for ${studentName || "Student"}`,
      "line_items[0][price_data][unit_amount]": amountInCents.toString(),
      "line_items[0][quantity]": "1",
      mode: "payment",
      success_url: successUrl,
      cancel_url: cancelUrl,
      "metadata[invoice_id]": invoiceId,
      "metadata[invoice_number]": invoiceNumber || invoice.invoice_number,
      "metadata[tenant_id]": invoice.tenant_id,
      "metadata[student_id]": invoice.student_id,
      customer_email: email || undefined,
    });

    const stripeResponse = await fetchWithTimeout(
      `${STRIPE_API_BASE_URL}/checkout/sessions`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${STRIPE_SECRET_KEY}`,
          "Content-Type": "application/x-www-form-urlencoded",
          "Idempotency-Key": idempotencyKey,
        },
        body: checkoutSessionParams.toString(),
      },
      edgeConfig.timeouts.payment
    );

    const checkoutSession = await stripeResponse.json();

    if (checkoutSession.error) {
      return createErrorResponse(
        checkoutSession.error.message || "Failed to create checkout session",
        "STRIPE_ERROR",
        { code: checkoutSession.error.code },
        400
      );
    }

    // Create pending payment record
    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .insert({
        payment_reference: `STRIPE-${checkoutSession.id}`,
        invoice_id: invoiceId,
        amount: amount,
        method: "card",
        provider: "stripe",
        status: "pending",
        metadata: {
          checkoutSessionId: checkoutSession.id,
          currency: currency,
        },
      })
      .select()
      .maybeSingle();

    if (paymentError || !payment) {
      // Log error but don't fail - Stripe webhook will handle payment recording
      console.error("Failed to create payment record:", paymentError);
    }

    // Store idempotency key
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await storeIdempotencyKey(supabase as any, idempotencyKey, {
      success: true,
      checkoutUrl: checkoutSession.url,
      sessionId: checkoutSession.id,
    });

    return new Response(
      JSON.stringify({
        success: true,
        checkoutUrl: checkoutSession.url,
        sessionId: checkoutSession.id,
      }),
      {
        status: 200,
        headers: { ...getCorsHeaders(req.headers.get('origin')), 'Content-Type': 'application/json' }
      }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("Stripe checkout session creation error:", error);
    return createErrorResponse(errorMessage, "INTERNAL_ERROR", {}, 500);
  }
});

