// Legacy edge function: AI Message Suggestion
//
// The canonical backend enforces caller roles, tenant feature settings, daily
// quota, and throttling before generation. This direct template endpoint could
// bypass those controls and misrepresent its output as AI, so it is retired.
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";

import { corsHeaders } from "../_shared/cors.ts";
import { retiredEdgeResponse } from "../_shared/retired-edge.ts";

serve((req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  return retiredEdgeResponse(req, "/ai/suggest-message");
});
