// Retired Edge Function: Send Resume Signup Email
//
// The signup resume link is a SIGNUP_RESUME_LINK system email effect
// (docs/architecture/proposals/EMAIL-SYSTEM-EFFECT.md). NestJS owns it:
// POST /auth/signup-intents/send-resume resolves the pending, unexpired intent
// server-side, reserves a new issuance generation and sends only through
// SystemEmailBoundaryService. This endpoint used to email a link straight from
// the edge runtime through Resend, outside that boundary (CLAUDE.md rule 3), so
// its direct URL now answers a fixed, non-identifying 410 and performs no
// lookup, cooldown write or provider call. The directory is retained until the
// deployment owner removes the function.
import { serve } from "../_shared/release-contained-serve.ts";

import { corsHeaders } from "../_shared/cors.ts";
import { retiredEdgeResponse } from "../_shared/retired-edge.ts";

serve((req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  return retiredEdgeResponse(req, "/auth/signup-intents/send-resume");
});
