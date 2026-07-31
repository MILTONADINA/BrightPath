// Legacy edge function: Create User Invitation
//
// The canonical NestJS invitation path owns uniqueness, conflict handling, and
// retryable resend semantics against user_invitations_v2. This legacy endpoint
// used a read-before-insert against the older table and stranded failed sends,
// so keep its direct URL fail-closed rather than minting competing tokens.
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";

import { corsHeaders } from "../_shared/cors.ts";
import { retiredEdgeResponse } from "../_shared/retired-edge.ts";

serve((req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  return retiredEdgeResponse(req, "/onboarding/invitations");
});
