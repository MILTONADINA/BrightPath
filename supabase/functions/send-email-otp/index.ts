// Edge Function: Send Email OTP
//
// CSPRNG REQUIREMENT (CWE-338 / OWASP ASVS V6.3.1): the email-verification OTP
// is a live authentication credential — it is hashed and stored in `email_otps`
// and consumed by `verify-email-otp`. Any random material used to generate it
// MUST come from a cryptographically secure RNG. In the Deno edge runtime that
// is the Web Crypto API (`crypto.getRandomValues`); NEVER use the `Math.random`
// call (V8's non-cryptographic xorshift128+ PRNG, whose output is recoverable from
// observed values). This mirrors the rest of the repo, which standardised on
// crypto.getRandomValues / randomBytes / randomUUID for all auth/verification
// secrets (invitation tokens, API keys, MFA backup codes, bulk-import passwords).
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import {
  createSupabaseIdentifierLockStore,
  IdentifierRateLimitError,
  reserveRateLimitedAction,
} from "../_shared/identifier-rate-limit.ts";
import {
  cleanupUndeliveredOtp,
  OtpSendIntegrityError,
  requirePersistedOtp,
  requireRateLimitCount,
} from "./integrity.ts";
import { generateNumericOtp } from "./otp.ts";
import { classifyOtpDelivery } from "./delivery-outcome.ts";

interface SendEmailOtpDependencies {
  // deno-lint-ignore no-explicit-any
  createClient: (url: string, key: string) => any;
  reserveAction: typeof reserveRateLimitedAction;
}

const DEFAULT_DEPENDENCIES: SendEmailOtpDependencies = {
  createClient,
  reserveAction: reserveRateLimitedAction,
};

export async function handleSendEmailOtp(
  req: Request,
  dependencies: SendEmailOtpDependencies = DEFAULT_DEPENDENCIES,
): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const rateLimitClient = dependencies.createClient(
      supabaseUrl,
      supabaseServiceKey,
    );

    const { email } = await req.json();

    if (!email) {
      return new Response(JSON.stringify({ error: "Missing email" }), {
        status: 400,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }
    const normalizedEmail = email.toLowerCase();

    // --- Rate limiting: max 5 OTP requests PER RECIPIENT per 15 minutes. ---
    // Scoping the count to this email is critical: the previous query counted
    // EVERY OTP platform-wide, so any 5 requests locked out all users (a global
    // DoS), and the per-IP intent was broken (clientIp was computed but never
    // used). Per-recipient scoping both caps inbox spam and removes the global
    // lockout.
    // Generate 6-digit OTP using a CSPRNG (see generateNumericOtp / file header).
    const otp = generateNumericOtp();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Hash OTP with SHA-256 before storing — never store plaintext OTPs
    const encoder = new TextEncoder();
    const hashBuffer = await crypto.subtle.digest(
      "SHA-256",
      encoder.encode(otp),
    );
    const otpHash = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    const supabase = rateLimitClient;

    // Charge an atomic per-email counter ticket before the OTP-row insert. The
    // durable ticket prevents parallel callers from all passing one stale
    // historical count, even if an isolate pauses or terminates.
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000)
      .toISOString();
    const slot = await dependencies.reserveAction({
      store: createSupabaseIdentifierLockStore(supabase),
      namespace: "email-otp-send",
      identifier: normalizedEmail,
      limit: 5,
      count: async () =>
        requireRateLimitCount(
          await rateLimitClient
            .from("email_otps")
            .select("*", { count: "exact", head: true })
            .eq("email", normalizedEmail)
            .gte("created_at", fifteenMinutesAgo),
        ),
      // Store hashed OTP (not plaintext). Capture the row id so a failed
      // provider send can return the definite-failure slot to the recipient.
      reserve: async () =>
        requirePersistedOtp(
          await supabase
            .from("email_otps")
            .insert({
              email: normalizedEmail,
              otp: otpHash,
              expires_at: expiresAt.toISOString(),
            })
            .select("id")
            .single(),
        ),
    });
    if (!slot.allowed) {
      return new Response(
        JSON.stringify({ error: "Too many requests. Please try again later." }),
        {
          status: 429,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    const otpRowId = slot.value;

    // Send email. supabase-js `invoke` RESOLVES (does not throw) with a non-null
    // `error` when the invoked function returns a non-2xx status. Require an
    // explicit, non-simulated provider acknowledgement so missing credentials
    // cannot issue an OTP/cooldown for a message nobody received.
    const { data: sendData, error: sendError } = await supabase.functions
      .invoke(
        "send-email",
        {
          body: {
            to: email,
            subject: "Your Verification Code",
            text:
              `Your verification code is: ${otp}. This code expires in 10 minutes.`,
            html:
              `<p>Your verification code is: <strong>${otp}</strong></p><p>This code expires in 10 minutes.</p>`,
          },
          headers: { "x-idempotency-key": `email-otp:${otpRowId}` },
        },
      );

    const deliveryOutcome = await classifyOtpDelivery(sendData, sendError);
    if (deliveryOutcome !== "delivered") {
      // Roll back the orphaned OTP row so a failed send does not consume the
      // recipient's rate-limit budget only when non-delivery is proved. An
      // in-doubt response can follow provider acceptance, so the delivered code
      // must remain verifiable until its short expiry.
      if (deliveryOutcome === "definite_failure") {
        const cleaned = await cleanupUndeliveredOtp(async () =>
          await supabase
            .from("email_otps")
            .delete()
            .eq("id", otpRowId)
            .select("id")
        );
        if (!cleaned) {
          console.error(
            "send-email-otp: failed to remove the OTP after email delivery failed",
            { otpRowId },
          );
        }
      }
      return new Response(
        JSON.stringify({
          error: deliveryOutcome === "in_doubt"
            ? "OTP delivery outcome is unresolved"
            : "Failed to send OTP",
          ...(deliveryOutcome === "in_doubt"
            ? { code: "OTP_DELIVERY_IN_DOUBT", in_doubt: true }
            : {}),
        }),
        {
          status: deliveryOutcome === "in_doubt" ? 503 : 502,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "OTP sent",
        verification_id: otpRowId,
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    console.error("Send OTP error:", error);
    const status = error instanceof OtpSendIntegrityError ||
        error instanceof IdentifierRateLimitError
      ? 503
      : 500;
    return new Response(
      JSON.stringify({ error: "Failed to send OTP" }),
      {
        status,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  }
}

if (import.meta.main) serve((req) => handleSendEmailOtp(req));
