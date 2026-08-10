// Legacy edge function: Create Bulk Invitations
//
// This producer minted tokens in the retired `user_invitations` table, while
// the live preview/acceptance API reads only `user_invitations_v2`. Moving its
// arbitrary role list directly to v2 would still be unsafe: roles with domain
// records (staff, students, guardians) must use their canonical provisioners.
// Fail explicitly and direct callers to the NestJS invitation workflow instead
// of emailing links that can never be redeemed.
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
