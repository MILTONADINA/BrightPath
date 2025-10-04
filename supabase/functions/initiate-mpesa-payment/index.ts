import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { edgeConfig } from "../_shared/config.ts";
import { fetchWithTimeout } from "../_shared/fetch-with-timeout.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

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
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { invoiceId, phoneNumber } = await req.json();

    // Check if M-Pesa is configured
    if (!MPESA_CONSUMER_KEY || !MPESA_CONSUMER_SECRET || !MPESA_SHORTCODE || !MPESA_PASSKEY) {
      return new Response(
        JSON.stringify({ 
          success: false,
          error: "M-Pesa integration not configured. Please add your API credentials in Settings > Integrations.",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch invoice
    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .select("*, students(profile_id, profiles(full_name))")
      .eq("id", invoiceId)
      .single();

    if (invoiceError || !invoice) {
      throw new Error("Invoice not found");
    }

    const amount = Math.ceil(invoice.total_amount - (invoice.paid_amount || 0));
    
    if (amount <= 0) {
      throw new Error("Invoice already paid");
    }

    // Get M-Pesa access token
    const accessToken = await getMPesaAccessToken();

    // Generate timestamp
    const timestamp = new Date().toISOString().replace(/[^0-9]/g, "").slice(0, 14);
    const password = btoa(`${MPESA_SHORTCODE}${MPESA_PASSKEY}${timestamp}`);

    // Initiate STK Push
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
          Amount: amount,
          PartyA: phoneNumber,
          PartyB: MPESA_SHORTCODE,
          PhoneNumber: phoneNumber,
          CallBackURL: MPESA_CALLBACK_URL,
          AccountReference: invoice.invoice_number,
          TransactionDesc: `Payment for ${invoice.invoice_number}`,
        }),
      }
    );

    const stkData = await stkPushResponse.json();

    if (stkData.ResponseCode !== "0") {
      throw new Error(stkData.ResponseDescription || "M-Pesa request failed");
    }

    // Create pending payment record
    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .insert({
        payment_reference: `MPESA-${crypto.randomUUID()}`,
        invoice_id: invoiceId,
        amount,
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
      .single();

    if (paymentError) {
      throw paymentError;
    }

    // Payment initiated successfully (logged via Supabase edge function logs)

    return new Response(
      JSON.stringify({
        success: true,
        paymentId: payment.id,
        checkoutRequestId: stkData.CheckoutRequestID,
        message: "Payment initiated. Please enter your M-Pesa PIN on your phone.",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error initiating M-Pesa payment:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
