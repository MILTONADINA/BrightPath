import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { edgeConfig, createErrorResponse } from "../_shared/config.ts";
import { fetchWithTimeout } from "../_shared/fetch-with-timeout.ts";
import { validateOrigin, getCorsHeaders, handleCorsPreflightPayment } from "../_shared/cors.ts";
import { checkIdempotencyKey, storeIdempotencyKey } from "../_shared/idempotency.ts";
import { toMinorUnits, fromMinorUnits } from "../_shared/currency.ts";

// MTN MoMo API credentials (store in secrets)
const MTN_API_KEY = Deno.env.get("MTN_API_KEY");
const MTN_API_USER = Deno.env.get("MTN_API_USER");
const MTN_SUBSCRIPTION_KEY = Deno.env.get("MTN_SUBSCRIPTION_KEY");
const MTN_CALLBACK_URL = Deno.env.get("MTN_CALLBACK_URL");
const MTN_API_BASE_URL = Deno.env.get("MTN_API_BASE_URL") || "https://sandbox.momodeveloper.mtn.com";

async function getMTNAccessToken(): Promise<string> {
  const response = await fetchWithTimeout(
    `${MTN_API_BASE_URL}/collection/token/`,
    {
      method: "POST",
      headers: {
        "Authorization": `Basic ${btoa(`${MTN_API_USER}:${MTN_API_KEY}`)}`,
        "Ocp-Apim-Subscription-Key": MTN_SUBSCRIPTION_KEY || "",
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

    const { invoiceId, phoneNumber, currency = "UGX" } = await req.json();

    // Check if MTN MoMo is configured
    if (!MTN_API_KEY || !MTN_API_USER || !MTN_SUBSCRIPTION_KEY) {
      return createErrorResponse(
        "MTN Mobile Money integration not configured. Please add your API credentials in Settings > Integrations.",
        "MTN_NOT_CONFIGURED",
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

    // Convert back to major units for MTN
    const amountMajor = Math.ceil(fromMinorUnits(amountMinor));

    // Get MTN access token
    const accessToken = await getMTNAccessToken();

    // Generate unique reference ID for MTN (must be UUID v4)
    const referenceId = crypto.randomUUID();

    // Initiate MTN MoMo collection request
    const collectionResponse = await fetchWithTimeout(
      `${MTN_API_BASE_URL}/collection/v1_0/requesttopay`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "X-Reference-Id": referenceId,
          "X-Target-Environment": Deno.env.get("MTN_ENVIRONMENT") || "sandbox",
          "Ocp-Apim-Subscription-Key": MTN_SUBSCRIPTION_KEY || "",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: amountMajor.toString(),
          currency: currency,
          externalId: invoice.invoice_number,
          payer: {
            partyIdType: "MSISDN",
            partyId: phoneNumber,
          },
          payerMessage: `Payment for ${invoice.invoice_number}`,
          payeeNote: `Invoice payment ${invoice.invoice_number}`,
        }),
      },
      edgeConfig.timeouts.payment
    );

    // MTN returns 202 Accepted for successful initiation
    if (collectionResponse.status !== 202) {
      const errorData = await collectionResponse.json();
      return createErrorResponse(
        errorData.message || "MTN MoMo request failed",
        "MTN_REQUEST_FAILED",
        { statusCode: collectionResponse.status },
        400
      );
    }

    // Create pending payment record
    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .insert({
        payment_reference: `MTN-${referenceId}`,
        invoice_id: invoiceId,
        amount: fromMinorUnits(amountMinor),
        method: "mtn_momo",
        provider: "mtn",
        phone_number: phoneNumber,
        status: "pending",
        metadata: {
          referenceId: referenceId,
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
      referenceId: referenceId,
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
    console.error("Error initiating MTN MoMo payment:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return createErrorResponse(errorMessage, "INTERNAL_ERROR", {}, 500);
  }
});

