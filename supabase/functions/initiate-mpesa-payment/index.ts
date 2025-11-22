import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { edgeConfig, createErrorResponse } from "../_shared/config.ts";
import { fetchWithTimeout } from "../_shared/fetch-with-timeout.ts";
import { validateOrigin, getCorsHeaders, handleCorsPreflightPayment } from "../_shared/cors.ts";
import { checkIdempotencyKey, storeIdempotencyKey } from "../_shared/idempotency.ts";
import { toMinorUnits, fromMinorUnits } from "../_shared/currency.ts";

// M-Pesa Daraja API credentials (store in secrets)
const MPESA_CONSUMER_KEY = Deno.env.get("MPESA_CONSUMER_KEY");
const MPESA_CONSUMER_SECRET = Deno.env.get("MPESA_CONSUMER_SECRET");
const MPESA_SHORTCODE = Deno.env.get("MPESA_SHORTCODE");
const MPESA_PASSKEY = Deno.env.get("MPESA_PASSKEY");
const MPESA_CALLBACK_URL = Deno.env.get("MPESA_CALLBACK_URL");

async function getMPesaAccessToken(): Promise<string> {
  const auth = btoa(`${MPESA_CONSUMER_KEY}:${MPESA_CONSUMER_SECRET}`);
  const response = await fetchWithTimeout(
    edgeConfig.mpesa.authUrl,
    {
      headers: {
        Authorization: `Basic ${auth}`,
      },
    },
    edgeConfig.timeouts.default
  );

  const data = await response.json();
  return data.access_token;
}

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

    const { invoiceId, phoneNumber } = await req.json();

    // Check if M-Pesa is configured
    if (!MPESA_CONSUMER_KEY || !MPESA_CONSUMER_SECRET || !MPESA_SHORTCODE || !MPESA_PASSKEY) {
      return createErrorResponse(
        "M-Pesa integration not configured. Please add your API credentials in Settings > Integrations.",
        "MPESA_NOT_CONFIGURED",
        {},
        400
      );
    }

    // Fetch invoice with explicit fields (data minimization)
    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .select("id, invoice_number, total_amount, paid_amount, student_id")
      .eq("id", invoiceId)
      .maybeSingle();

    if (invoiceError || !invoice) {
      return createErrorResponse("Invoice not found", "INVOICE_NOT_FOUND", {}, 404);
    }

    // Calculate amount in minor units (integer arithmetic)
    const totalMinor = toMinorUnits(invoice.total_amount);
    const paidMinor = toMinorUnits(invoice.paid_amount || 0);
    const amountMinor = totalMinor - paidMinor;
    
    if (amountMinor <= 0) {
      return createErrorResponse("Invoice already paid", "INVOICE_PAID", {}, 400);
    }

    // Convert back to major units for M-Pesa (they expect whole units)
    const amountMajor = Math.ceil(fromMinorUnits(amountMinor));

    // Get M-Pesa access token
    const accessToken = await getMPesaAccessToken();

    // Generate timestamp
    const timestamp = new Date().toISOString().replace(/[^0-9]/g, "").slice(0, 14);
    const password = btoa(`${MPESA_SHORTCODE}${MPESA_PASSKEY}${timestamp}`);

    // Initiate STK Push with timeout
    const stkPushResponse = await fetchWithTimeout(
      edgeConfig.mpesa.stkPushUrl,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          BusinessShortCode: MPESA_SHORTCODE,
          Password: password,
          Timestamp: timestamp,
          TransactionType: "CustomerPayBillOnline",
          Amount: amountMajor,
          PartyA: phoneNumber,
          PartyB: MPESA_SHORTCODE,
          PhoneNumber: phoneNumber,
          CallBackURL: MPESA_CALLBACK_URL,
          AccountReference: invoice.invoice_number,
          TransactionDesc: `Payment for ${invoice.invoice_number}`,
        }),
      },
      edgeConfig.timeouts.payment
    );

    const stkData = await stkPushResponse.json();

    if (stkData.ResponseCode !== "0") {
      return createErrorResponse(
        stkData.ResponseDescription || "M-Pesa request failed",
        "MPESA_REQUEST_FAILED",
        { responseCode: stkData.ResponseCode },
        400
      );
    }

    // Create pending payment record with minor units
    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .insert({
        payment_reference: `MPESA-${crypto.randomUUID()}`,
        invoice_id: invoiceId,
        amount: fromMinorUnits(amountMinor), // Store in major units for DB
        method: "mpesa",
        provider: "safaricom",
        phone_number: phoneNumber,
        status: "pending",
        metadata: {
          CheckoutRequestID: stkData.CheckoutRequestID,
          MerchantRequestID: stkData.MerchantRequestID,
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
      checkoutRequestId: stkData.CheckoutRequestID,
      message: "Payment initiated. Please enter your M-Pesa PIN on your phone.",
    };

    // Store idempotency key with response
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await storeIdempotencyKey(supabase as any, idempotencyKey, successResponse);

    return new Response(
      JSON.stringify(successResponse),
      { headers: { ...getCorsHeaders(req.headers.get('origin')), "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error initiating M-Pesa payment:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return createErrorResponse(errorMessage, "INTERNAL_ERROR", {}, 500);
  }
});
