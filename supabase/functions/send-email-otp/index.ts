// Retired Edge Function: Send Email OTP
//
// A pre-account email verification code is a SIGNUP_VERIFICATION_CODE system
// email effect (docs/architecture/proposals/EMAIL-SYSTEM-EFFECT.md). NestJS
// owns it: POST /auth/verification/generate mints an opaque, HMAC-stored
// challenge and sends only through SystemEmailBoundaryService; an
// authenticated account's onboarding code is ONBOARDING_VERIFICATION_CODE via
// POST /onboarding/otp/send. This endpoint used to mint an email_otps row and
// relay the plaintext code through the raw send-email function, outside that
// boundary (CLAUDE.md rule 3), so its direct URL now answers a fixed,
// non-identifying 410 and performs no rate-limit charge, OTP write or
// delivery. The directory is retained until the deployment owner removes the
// function.
import { serve } from "../_shared/release-contained-serve.ts";

import { corsHeaders } from "../_shared/cors.ts";
import { retiredEdgeResponse } from "../_shared/retired-edge.ts";

export function handleSendEmailOtp(req: Request): Response {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  return retiredEdgeResponse(req, "/auth/verification/generate");
}

if (import.meta.main) serve((req) => handleSendEmailOtp(req));
