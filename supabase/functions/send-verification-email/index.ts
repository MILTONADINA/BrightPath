// Retired Edge Function: Send Verification Email
//
// The email verification code is a SIGNUP_VERIFICATION_CODE system email
// effect (docs/architecture/proposals/EMAIL-SYSTEM-EFFECT.md). NestJS owns it:
// POST /auth/verification/resend checks the opaque challenge and the per-address
// cooldown, mints a fresh challenge and sends only through
// SystemEmailBoundaryService. This endpoint used to (re)send a body-supplied
// code straight from the edge runtime through Resend, outside that boundary
// (CLAUDE.md rule 3), so its direct URL now answers a fixed, non-identifying
// 410 and performs no slot reservation, code lookup or provider call. The
// directory is retained until the deployment owner removes the function.
import { serve } from "../_shared/release-contained-serve.ts";

import { corsHeaders } from "../_shared/cors.ts";
import { retiredEdgeResponse } from "../_shared/retired-edge.ts";

serve((req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  return retiredEdgeResponse(req, "/auth/verification/resend");
});
