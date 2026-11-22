// Retired: NestJS owns verification of SIGNUP_VERIFICATION_CODE challenges.
// Retain the directory and helpers until deployment-owner removal.
import { serve } from "../_shared/release-contained-serve.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { retiredEdgeResponse } from "../_shared/retired-edge.ts";

export function handleVerifyEmailOtp(req: Request): Response {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }
  return retiredEdgeResponse(req, "/auth/verification/verify");
}

if (import.meta.main) serve((req) => handleVerifyEmailOtp(req));