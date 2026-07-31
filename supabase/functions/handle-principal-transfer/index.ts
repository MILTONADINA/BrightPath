// Legacy edge function: Handle Principal Transfer
//
// A principal transfer must atomically claim the pending request, retire the
// outgoing principal, and promote the incoming principal. The canonical NestJS
// endpoint performs that transaction and compare-and-set; this legacy function
// cannot, so keep the direct URL fail-closed.
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";

import { corsHeaders } from "../_shared/cors.ts";
import { retiredEdgeResponse } from "../_shared/retired-edge.ts";

serve((req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  return retiredEdgeResponse(req, "/platform/transfer-requests/:id/review");
});
