// Edge Function: Initiate Card Payment (via Flutterwave or similar)
//
// FAIL-CLOSED (disabled). This card-initiate path has NO settlement webhook and
// zero production callers. If it ran, it would initiate a Flutterwave charge and
// write a `pending` subscription_payments row that nothing could ever reconcile
// to `paid` — money would be collected but the invoice would never be credited.
//
// Until a verified-signature `flutterwave-webhook` exists to settle these
// charges, this function refuses every request with a clear "not enabled" error
// instead of initiating a payment. Do NOT re-enable the body below without first
// shipping (and wiring) that webhook.
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";

import { corsHeaders } from "../_shared/cors.ts";

serve((req: Request): Response => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  console.error(
    "[initiate-card-payment] Disabled: refusing card payment — no settlement webhook is configured.",
  );

  return new Response(
    JSON.stringify({
      error: "Card payments are not enabled",
      code: "CARD_PAYMENTS_DISABLED",
    }),
    {
      status: 501,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    },
  );
});
