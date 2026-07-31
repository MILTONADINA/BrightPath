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
  cleanupUndeliveredOtp,
  OtpSendIntegrityError,
  requirePersistedOtp,
  requireRateLimitCount,
} from "./integrity.ts";
import { generateNumericOtp } from "./otp.ts";

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const rateLimitClient = createClient(supabaseUrl, supabaseServiceKey);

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
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000)
      .toISOString();
    const rateLimitResult = await rateLimitClient
      .from("email_otps")
      .select("*", { count: "exact", head: true })
      .eq("email", normalizedEmail)
      .gte("created_at", fifteenMinutesAgo);
    const count = requireRateLimitCount(rateLimitResult);

    if (count >= 5) {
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

    // Store hashed OTP (not plaintext). Capture the row id so a failed provider
    // send can be rolled back — otherwise the orphaned row still counts against
    // the per-recipient rate-limit budget even though no code reached the user.
    const otpInsertResult = await supabase
      .from("email_otps")
      .insert({
        email: normalizedEmail,
        otp: otpHash,
        expires_at: expiresAt.toISOString(),
      })
      .select("id")
      .single();
    const otpRowId = requirePersistedOtp(otpInsertResult);

    // Send email. supabase-js `invoke` RESOLVES (does not throw) with a non-null
    // `error` when the invoked function returns a non-2xx status, and send-email
    // returns { success: true } on a real (or simulated) send — so a delivered
    // message is `error == null && data?.success === true`. Anything else is a
    // genuine dispatch failure we must surface instead of falsely reporting
    // "OTP sent" (the caller would then wait for a code that never arrives). The
    // dev simulation branch also returns success:true, so it is not a failure.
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
        },
      );

    if (sendError || !(sendData as { success?: boolean } | null)?.success) {
      // Roll back the orphaned OTP row so a failed send does not consume the
      // recipient's rate-limit budget (id is a confirmed email_otps column).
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
      return new Response(
        JSON.stringify({ error: "Failed to send OTP" }),
        {
          status: 502,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    return new Response(
      JSON.stringify({ success: true, message: "OTP sent" }),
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
    const status = error instanceof OtpSendIntegrityError ? 503 : 500;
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
});
