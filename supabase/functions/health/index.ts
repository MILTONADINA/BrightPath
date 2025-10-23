/**
 * Health check endpoint for uptime monitoring
 * No authentication required
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { withCors } from "../_shared/cors-guard.ts";

serve(withCors(async (req) => {

  const health = {
    status: "ok",
    timestamp: new Date().toISOString(),
    service: "africa-hub",
  };

  return new Response(JSON.stringify(health), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store, max-age=0",
    },
  });
}));
