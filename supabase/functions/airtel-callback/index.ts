import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { processWebhook } from "../_shared/webhook-validator.ts";
import { Database } from "../../types/supabase.ts";

/**
 * Airtel Money Webhook Callback
 *
 * This function handles incoming webhook notifications from Airtel Money
 * to confirm payment status.
 *
 * It uses a shared HMAC validator to ensure the request is authentic.
 *
 * Corresponding frontend function: `initiate-airtel-payment`
 */
serve(async (req) => {
  return await processWebhook<Database["public"]["Tables"]["payments"]["Row"]>(
    req,
    "airtel",
    Deno.env.get("AIRTEL_WEBHOOK_SECRET")
  );
});
