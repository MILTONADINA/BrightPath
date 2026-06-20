// Edge Function: Process Bank Transfer Request
//
// FAIL-CLOSED: Bank transfer is not yet supported.
//
// The previous implementation referenced schema objects that do not exist in
// any migration:
//   - table  payment_attempts
//   - rpc    check_payment_rate_limit
//   - rpc    check_idempotency_key
//   - 11 extra columns on bank_transfer_requests (invoice_id, subscription_id,
//     currency, user_bank_name, user_account_name, user_account_number,
//     recipient_bank_name, recipient_account_name, recipient_account_number,
//     recipient_swift_code, created_by) plus reads of reference_number /
//     expires_at, and status='instructions_sent'.
//
// As a result every invocation 500'd on the first RPC and no bank-transfer
// payment could ever succeed. There is also no verification/reconciliation
// workflow for these synthetic records. Until bank transfer is actually built
// out (migration: payment_attempts + the two RPCs + ALTER bank_transfer_requests,
// followed by a live-verified reference_number response), this endpoint returns
// HTTP 501 so the caller fails fast with a clear, honest message instead of a
// generic 500. The onboarding UI no longer offers bank transfer as an option.
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";

import { corsHeaders } from "../_shared/cors.ts";

serve((req: Request): Response => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  return new Response(
    JSON.stringify({
      success: false,
      error: "Bank transfer is not yet supported. Please use card or M-Pesa.",
    }),
    {
      status: 501,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    }
  );
});
