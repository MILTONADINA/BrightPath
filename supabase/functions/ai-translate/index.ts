// Legacy edge function: AI Translation
//
// The canonical backend enforces caller roles, tenant feature settings, daily
// quota, and throttling before translation. Keep the direct edge URL retired so
// it cannot bypass those authoritative controls.
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";

import { corsHeaders } from "../_shared/cors.ts";
import { retiredEdgeResponse } from "../_shared/retired-edge.ts";

serve((req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  return retiredEdgeResponse(req, "/ai/translate");
});
