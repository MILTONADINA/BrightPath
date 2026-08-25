// Retired duplicate: canonical, complete self-export lives in NestJS.
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { corsHeaders } from "../_shared/cors.ts";

export const CANONICAL_GDPR_EXPORT_ROUTE = "POST /gdpr/me/data-export";

export function handleRetiredGdprExport(req: Request): Response {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }
  return new Response(
    JSON.stringify({
      error: "This incomplete export endpoint has been retired",
      canonical_route: CANONICAL_GDPR_EXPORT_ROUTE,
    }),
    {
      status: 410,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    },
  );
}

if (import.meta.main) serve(handleRetiredGdprExport);
