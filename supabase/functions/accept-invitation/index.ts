// Legacy edge function: Accept User Invitation
//
// Existing-user acceptance requires an atomic profile/membership/invitation
// transition. This edge implementation performed those writes independently,
// while the canonical NestJS endpoint performs them in one transaction with a
// pending-state compare-and-set. Keep the unsafe legacy URL fail-closed so a
// direct caller cannot create partially migrated identity state.
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";

import { corsHeaders } from "../_shared/cors.ts";
import { retiredEdgeResponse } from "../_shared/retired-edge.ts";

serve((req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  return retiredEdgeResponse(req, "/onboarding/invitation/accept");
});
