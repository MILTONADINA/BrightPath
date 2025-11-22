/**
 * Webhook validation utilities for edge functions
 */

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.44.4";
import { checkIdempotencyKey, storeIdempotencyKey } from "./idempotency.ts";
import { verifyHmacSignature } from "./hmac-auth.ts";

// Minimal type definitions for edge functions (Deno doesn't have access to frontend types)
interface Payment {
  id: string;
  payment_reference: string;
  amount: number;
  status: string;
  [key: string]: unknown;
}

interface MpesaPayload {
  TransID?: string;
  TransAmount?: string;
  MSISDN?: string;
  [key: string]: unknown;
}

/**
 * Verify webhook signature using HMAC SHA-256
 */
export async function verifyWebhookSignature(
  payload: string,
  signature: string,
  secret: string
): Promise<boolean> {
  try {
    const encoder = new TextEncoder();
    const keyData = encoder.encode(secret);

    const key = await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );

    const dataBuffer = encoder.encode(payload);
    const signatureBuffer = await crypto.subtle.sign('HMAC', key, dataBuffer);

    const hashArray = Array.from(new Uint8Array(signatureBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

    return timingSafeEqual(hashHex, signature.toLowerCase());
  } catch (error) {
    console.error('Webhook signature verification failed:', error);
    return false;
  }
}

/**
 * Timing-safe string comparison
 */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }

  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return result === 0;
}

/**
 * Validate webhook timestamp to prevent replay attacks
 */
export function validateWebhookTimestamp(
  timestamp: number,
  toleranceSeconds: number = 300
): boolean {
  const now = Math.floor(Date.now() / 1000);
  const age = now - timestamp;

  return age >= 0 && age <= toleranceSeconds;
}

/**
 * Validate M-Pesa callback payload
 */
export function validateMpesaCallback(payload: unknown): { valid: boolean; error?: string } {
  // Type guard for M-Pesa payload
  if (typeof payload !== 'object' || payload === null) {
    return { valid: false, error: 'Invalid payload format' };
  }

  const mpesaPayload = payload as MpesaPayload;

  if (!mpesaPayload.TransID || !mpesaPayload.TransAmount || !mpesaPayload.MSISDN) {
    return { valid: false, error: 'Missing required M-Pesa fields' };
  }

  const amount = parseFloat(String(mpesaPayload.TransAmount));
  if (isNaN(amount) || amount <= 0) {
    return { valid: false, error: 'Invalid transaction amount' };
  }

  return { valid: true };
}

// Centralized webhook processing logic
export async function processWebhook(
  req: Request,
  provider: "mpesa" | "stripe" | "airtel" | "mtn",
  webhookSecretEnvVar?: string
) {
  // 1. Check for required secret env var name
  if (!webhookSecretEnvVar) {
    console.error(`[${provider}-webhook] Webhook secret env var not configured.`);
    return new Response(
      JSON.stringify({ error: "Webhook secret not configured" }),
      { status: 503, headers: { "Content-Type": "application/json" } }
    );
  }

  const webhookSecret = Deno.env.get(webhookSecretEnvVar);
  if (!webhookSecret) {
    console.error(`[${provider}-webhook] Webhook secret not found in env var: ${webhookSecretEnvVar}`);
    return new Response(
      JSON.stringify({ error: "Webhook secret not configured" }),
      { status: 503, headers: { "Content-Type": "application/json" } }
    );
  }

  // 2. HMAC Signature Validation
  try {
    const signature = req.headers.get("x-webhook-signature");
    const timestamp = req.headers.get("x-webhook-timestamp");
    const body = await req.text(); // Read body once as text

    if (!signature) {
      return new Response(
        JSON.stringify({ error: "Missing x-webhook-signature header" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }
    if (!timestamp) {
      return new Response(
        JSON.stringify({ error: "Missing x-webhook-timestamp header" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Create a new Request object for verifyHmacSignature
    const requestForAuth = new Request(req.url, {
      method: req.method,
      headers: req.headers,
      body: body,
    });

    const authResult = await verifyHmacSignature(
      requestForAuth,
      body,
      webhookSecretEnvVar,
      300 // maxAgeSeconds
    );

    const isValid = authResult.authenticated;

    if (!isValid) {
      // Log suspicious activity
      // ... (add security audit log here)
      return new Response(JSON.stringify({ error: "Invalid signature" }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      });
    }

    const payload = JSON.parse(body) as Record<string, unknown>;
    const idempotencyKey = (payload.idempotencyKey as string) ||
      (payload.transactionId as string) ||
      `webhook-${provider}-${Date.now()}`;

    // 3. Idempotency Check
    // Create a generic client for idempotency (idempotency.ts expects IdempotencyDB type)
    const supabaseClientForIdempotency = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    ) as SupabaseClient<{ idempotency_keys: unknown }>;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const idempotencyResult = await checkIdempotencyKey(supabaseClientForIdempotency as any, idempotencyKey);
    if (idempotencyResult.exists) {
      // Return cached response if available
      if (idempotencyResult.response) {
        return new Response(
          JSON.stringify(idempotencyResult.response),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({ status: "already_processed" }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    // 4. Business Logic (Update Invoice/Payment)
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Find payment record
    const paymentReference = payload.payment_reference as string | undefined;
    if (!paymentReference) {
      return new Response(JSON.stringify({ error: "Missing payment_reference" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const { data: payment, error: paymentError } = await supabaseClient
      .from("payments")
      .select("*, invoices(*)")
      .eq("payment_reference", paymentReference)
      .single();

    if (paymentError || !payment) {
      // Log error but return 200 to prevent retries for non-existent transactions
      console.error(`[${provider}-webhook] Payment not found for ref:`, paymentReference);
      return new Response(JSON.stringify({ status: "payment_not_found" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    // ... (rest of the payment processing logic: update payment, invoice, generate receipt)
    // This part can be further abstracted if needed.

    // 5. Store Idempotency Key
    const responseData = { status: "success" };
      await storeIdempotencyKey(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        supabaseClientForIdempotency as any,
      idempotencyKey,
      responseData,
      "completed"
    );

    return new Response(JSON.stringify({ status: "success" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error(`[${provider}-webhook] Error processing webhook:`, error);
    return new Response(JSON.stringify({ error: "Internal Server Error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
