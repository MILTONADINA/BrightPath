import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { edgeConfig, createErrorResponse } from "../_shared/config.ts";
import { fetchWithTimeout } from "../_shared/fetch-with-timeout.ts";
import { validateOrigin, getCorsHeaders, handleCorsPreflightPayment } from "../_shared/cors.ts";
import { checkIdempotencyKey, storeIdempotencyKey } from "../_shared/idempotency.ts";
import { toMinorUnits, fromMinorUnits } from "../_shared/currency.ts";

// Airtel Money API credentials (store in secrets)
const AIRTEL_CLIENT_ID = Deno.env.get("AIRTEL_CLIENT_ID");
const AIRTEL_CLIENT_SECRET = Deno.env.get("AIRTEL_CLIENT_SECRET");
const AIRTEL_CALLBACK_URL = Deno.env.get("AIRTEL_CALLBACK_URL");
const AIRTEL_API_BASE_URL = Deno.env.get("AIRTEL_API_BASE_URL") || "https://openapiuat.airtel.africa";

async function getAirtelAccessToken(): Promise<string> {
  const response = await fetchWithTimeout(
    `${AIRTEL_API_BASE_URL}/auth/oauth2/token`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: AIRTEL_CLIENT_ID,
        client_secret: AIRTEL_CLIENT_SECRET,
        grant_type: "client_credentials",
      }),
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

    const { invoiceId, phoneNumber, currency = "UGX", countryCode = "UG" } = await req.json();

    // Check if Airtel Money is configured
    if (!AIRTEL_CLIENT_ID || !AIRTEL_CLIENT_SECRET) {
      return createErrorResponse(
        "Airtel Money integration not configured. Please add your API credentials in Settings > Integrations.",
        "AIRTEL_NOT_CONFIGURED",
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

    // Convert back to major units for Airtel
    const amountMajor = Math.ceil(fromMinorUnits(amountMinor));

    // Get Airtel access token
    const accessToken = await getAirtelAccessToken();

    // Generate unique transaction ID
    const transactionId = `AIRTEL-${crypto.randomUUID()}`;

    // Initiate Airtel Money collection request
    const collectionResponse = await fetchWithTimeout(
      `${AIRTEL_API_BASE_URL}/merchant/v1/payments/`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          "X-Country": countryCode,
          "X-Currency": currency,
        },
        body: JSON.stringify({
          reference: invoice.invoice_number,
          subscriber: {
            country: countryCode,
            currency: currency,
            msisdn: phoneNumber,
          },
          transaction: {
            amount: amountMajor,
            country: countryCode,
            currency: currency,
            id: transactionId,
          },
        }),
      },
      edgeConfig.timeouts.payment
    );

    const collectionData = await collectionResponse.json();

    // Check for success status
    if (collectionData.status?.code !== "200" && collectionData.status?.response_code !== "DP00800001001") {
      return createErrorResponse(
        collectionData.status?.message || "Airtel Money request failed",
        "AIRTEL_REQUEST_FAILED",
        { statusCode: collectionData.status?.code },
        400
      );
    }

    // Create pending payment record
    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .insert({
        payment_reference: transactionId,
        invoice_id: invoiceId,
        amount: fromMinorUnits(amountMinor),
        method: "airtel_money",
        provider: "airtel",
        phone_number: phoneNumber,
        status: "pending",
        metadata: {
          transactionId: collectionData.data?.transaction?.id || transactionId,
          airtelReferenceId: collectionData.data?.transaction?.airtel_money_id,
          currency: currency,
          countryCode: countryCode,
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
      transactionId: collectionData.data?.transaction?.id || transactionId,
      message: "Payment initiated. Please approve the transaction on your phone.",
    };

    // Store idempotency key with response
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await storeIdempotencyKey(supabase as any, idempotencyKey, successResponse);

    return new Response(
      JSON.stringify(successResponse),
      { headers: { ...getCorsHeaders(req.headers.get('origin')), "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error initiating Airtel Money payment:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return createErrorResponse(errorMessage, "INTERNAL_ERROR", {}, 500);
  }
});

