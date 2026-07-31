// Legacy edge function: AI Homework Generator
//
// The canonical backend enforces caller roles, tenant feature settings, daily
// quota, and throttling before generation. This direct edge URL bypassed those
// controls, so it is deliberately retired rather than duplicating policy.
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";

import { corsHeaders } from "../_shared/cors.ts";
import { retiredEdgeResponse } from "../_shared/retired-edge.ts";

serve((req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  return retiredEdgeResponse(req, "/ai/generate-homework");
});
