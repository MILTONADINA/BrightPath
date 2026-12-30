// Retired: NestJS owns verification of SIGNUP_VERIFICATION_CODE challenges.
// Retain the directory and helpers until deployment-owner removal.
import { serve } from "../_shared/release-contained-serve.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { retiredEdgeResponse } from "../_shared/retired-edge.ts";

// The preflight's CORS origin policy is the handler's only injectable
// dependency; the served handler is built through this seam so tests drive
// exactly what is deployed (INV-VERIFY-024).
export interface VerifyEmailOtpDependencies {
  corsHeaders: (origin?: string | null) => Record<string, string>;
}

export function createVerifyEmailOtpHandler(
  overrides: Partial<VerifyEmailOtpDependencies> = {},
): (req: Request) => Response {
  const dependencies: VerifyEmailOtpDependencies = {
    corsHeaders,
    ...overrides,
  };
  return (req: Request): Response => {
    if (req.method === "OPTIONS") {
      return new Response("ok", {
        headers: dependencies.corsHeaders(req.headers.get("origin")),
      });
    }
    return retiredEdgeResponse(req, "/auth/verification/verify");
  };
}

export const handleVerifyEmailOtp = createVerifyEmailOtpHandler();

if (import.meta.main) serve((req) => handleVerifyEmailOtp(req));
