import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { edgeConfig, createErrorResponse } from "../_shared/config.ts";
import { fetchWithTimeout } from "../_shared/fetch-with-timeout.ts";
import { validateOrigin, getCorsHeaders, handleCorsPreflightPayment } from "../_shared/cors.ts";
import { checkIdempotencyKey, storeIdempotencyKey } from "../_shared/idempotency.ts";
import { toMinorUnits, fromMinorUnits } from "../_shared/currency.ts";

// Stripe API credentials (store in secrets)
const STRIPE_SECRET_KEY = Deno.env.get("STRIPE_SECRET_KEY");
const STRIPE_API_BASE_URL = "https://api.stripe.com/v1";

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
    const idempotencyKey = req.headers.get('idempotency-key');
    if (!idempotencyKey) {
      return createErrorResponse('Missing Idempotency-Key header', 'MISSING_IDEMPOTENCY_KEY', {}, 400);
    }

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

    const { invoiceId, email, currency = "USD" } = await req.json();

    // Check if Stripe is configured
    if (!STRIPE_SECRET_KEY) {
      return createErrorResponse(
        "Card payment gateway not configured. Please add your Stripe API credentials in Settings > Integrations.",
        "STRIPE_NOT_CONFIGURED",
        {},
        400
      );
    }

    // Fetch invoice with explicit fields
    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .select("id, invoice_number, total_amount, paid_amount, student_id")
      .eq("id", invoiceId)
      .maybeSingle();

    if (invoiceError || !invoice) {
      return createErrorResponse("Invoice not found", "INVOICE_NOT_FOUND", {}, 404);
    }

    // Calculate amount in minor units
    const totalMinor = toMinorUnits(invoice.total_amount);
    const paidMinor = toMinorUnits(invoice.paid_amount || 0);
    const amountMinor = totalMinor - paidMinor;

    if (amountMinor <= 0) {
      return createErrorResponse("Invoice already paid", "INVOICE_PAID", {}, 400);
    }

    // Stripe expects amounts in cents for most currencies
    const amountInCents = amountMinor;

    // Create Stripe Payment Intent
    const paymentIntentParams = new URLSearchParams({
      amount: amountInCents.toString(),
      currency: currency.toLowerCase(),
      "metadata[invoice_id]": invoiceId,
      "metadata[invoice_number]": invoice.invoice_number,
      description: `Payment for invoice ${invoice.invoice_number}`,
    });

    if (email) {
      paymentIntentParams.append("receipt_email", email);
    }

    const stripeResponse = await fetchWithTimeout(
      `${STRIPE_API_BASE_URL}/payment_intents`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${STRIPE_SECRET_KEY}`,
          "Content-Type": "application/x-www-form-urlencoded",
          "Idempotency-Key": idempotencyKey,
        },
        body: paymentIntentParams.toString(),
      },
      edgeConfig.timeouts.payment
    );

    const paymentIntent = await stripeResponse.json();

    if (paymentIntent.error) {
      return createErrorResponse(
        paymentIntent.error.message || "Failed to create payment intent",
        "STRIPE_ERROR",
        { code: paymentIntent.error.code },
        400
      );
    }

    // Create pending payment record
    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .insert({
        payment_reference: `STRIPE-${paymentIntent.id}`,
        invoice_id: invoiceId,
        amount: fromMinorUnits(amountMinor),
        method: "card",
        provider: "stripe",
        status: "pending",
        metadata: {
          paymentIntentId: paymentIntent.id,
          clientSecret: paymentIntent.client_secret,
          currency: currency,
        },
      })
      .select()
      .maybeSingle();

    if (paymentError || !payment) {
      return createErrorResponse("Failed to create payment record", "PAYMENT_CREATE_FAILED", {}, 500);
    }

    const successResponse = {
      success: true,
      paymentId: payment.id,
      paymentIntentId: paymentIntent.id,
      clientSecret: paymentIntent.client_secret,
      message: "Payment intent created. Use the client secret to complete payment on the frontend.",
    };

    // Store idempotency key with response
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await storeIdempotencyKey(supabase as any, idempotencyKey, successResponse);

    return new Response(
      JSON.stringify(successResponse),
      { headers: { ...getCorsHeaders(req.headers.get('origin')), "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error initiating card payment:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return createErrorResponse(errorMessage, "INTERNAL_ERROR", {}, 500);
  }
});

