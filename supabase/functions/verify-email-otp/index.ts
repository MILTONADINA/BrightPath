// Edge Function: Verify Email OTP
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import {
  requireFailedAttemptCount,
  VerifyOtpIntegrityError,
  verifyOtpWithReservedAttempt,
} from "./integrity.ts";
import { isVerifyRateLimited, verifyWindowStartIso } from "./rate-limit.ts";

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    const apiKey = req.headers.get("apikey");
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: "Missing API key" }),
        {
          status: 401,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const { email, otp } = await req.json();

    if (!email || !otp) {
      return new Response(JSON.stringify({ error: "Missing email or OTP" }), {
        status: 400,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    const normalizedEmail = String(email).toLowerCase();

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      null;

    // --- R8-23 / R8-34: REAL per-identifier rate limiting on the verify path. ---
    // A 6-digit OTP valid for 10 minutes is brute-forceable, so count recent
    // FAILED verify attempts for this email and lock out once the cap is hit.
    // Attempts are recorded in `login_attempts` (RLS insert WITH CHECK (true)),
    // mirroring the send-email-otp "count rows in a window" approach.
    const failedAttemptCountResult = await supabase
      .from("login_attempts")
      .select("*", { count: "exact", head: true })
      .eq("email", normalizedEmail)
      .eq("success", false)
      .eq("failure_reason", "email_otp_verify")
      .gte("created_at", verifyWindowStartIso());
    const recentFailed = requireFailedAttemptCount(failedAttemptCountResult);

    if (isVerifyRateLimited(recentFailed)) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Too many verification attempts. Please try again later.",
        }),
        {
          status: 429,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Hash the submitted OTP with SHA-256 to compare against stored hash
    const encoder = new TextEncoder();
    const hashBuffer = await crypto.subtle.digest(
      "SHA-256",
      encoder.encode(otp),
    );
    const otpHash = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    const verification = await verifyOtpWithReservedAttempt({
      // Reserve success=false BEFORE the OTP lookup. A failed reservation
      // returns 503 without revealing whether the submitted code matched.
      reserveAttempt: async () =>
        await supabase
          .from("login_attempts")
          .insert({
            email: normalizedEmail,
            ip_address: clientIp,
            user_agent: req.headers.get("user-agent"),
            success: false,
            failure_reason: "email_otp_verify",
          })
          .select("id")
          .single(),
      lookupOtp: async () =>
        await supabase
          .from("email_otps")
          .select()
          .eq("email", normalizedEmail)
          .eq("otp", otpHash)
          .eq("used", false)
          .gt("expires_at", new Date().toISOString())
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      // Compare-and-set makes a racing replay invalid: exactly one request can
      // change used=false to true.
      consumeOtp: async (otpRecord) =>
        await supabase
          .from("email_otps")
          .update({ used: true })
          .eq("id", otpRecord.id)
          .eq("used", false)
          .select("id"),
      // Reclassify the exact reserved row; never insert a second success row.
      markAttemptSuccessful: async (attemptId) =>
        await supabase
          .from("login_attempts")
          .update({ success: true })
          .eq("id", attemptId)
          .eq("email", normalizedEmail)
          .eq("success", false)
          .eq("failure_reason", "email_otp_verify")
          .select("id")
          .maybeSingle(),
    });

    if (verification.state === "invalid") {
      return new Response(
        JSON.stringify({ success: false, error: "Invalid or expired OTP" }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    if (!verification.successAuditRecorded) {
      // The credential is already consumed. The reservation remains a counted
      // failure (fail-closed), but the caller must not retry a single-use code.
      console.error(
        "verify-email-otp: failed to mark reserved attempt successful",
        verification.attemptId,
      );
    }

    return new Response(JSON.stringify({ success: true, verified: true }), {
      status: 200,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    console.error("Verify OTP error:", error);
    const status = error instanceof VerifyOtpIntegrityError ? 503 : 500;
    return new Response(
      JSON.stringify({ error: "Verification failed" }),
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
