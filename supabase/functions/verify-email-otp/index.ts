// Edge Function: Verify Email OTP
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import {
  isVerifyRateLimited,
  verifyWindowStartIso,
} from "./rate-limit.ts";

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    const apiKey = req.headers.get("apikey");
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: "Missing API key" }),
        {
          status: 401,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    const { email, otp } = await req.json();

    if (!email || !otp) {
      return new Response(JSON.stringify({ error: "Missing email or OTP" }), {
        status: 400,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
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
    const { count: recentFailed } = await supabase
      .from("login_attempts")
      .select("*", { count: "exact", head: true })
      .eq("email", normalizedEmail)
      .eq("success", false)
      .eq("failure_reason", "email_otp_verify")
      .gte("created_at", verifyWindowStartIso());

    if (isVerifyRateLimited(recentFailed ?? 0)) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Too many verification attempts. Please try again later.",
        }),
        {
          status: 429,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Hash the submitted OTP with SHA-256 to compare against stored hash
    const encoder = new TextEncoder();
    const hashBuffer = await crypto.subtle.digest("SHA-256", encoder.encode(otp));
    const otpHash = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    // Find valid OTP by comparing hashes
    const { data: otpRecord, error } = await supabase
      .from("email_otps")
      .select()
      .eq("email", normalizedEmail)
      .eq("otp", otpHash)
      .eq("used", false)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    if (error || !otpRecord) {
      // Record the FAILED guess so repeated attempts trip the rate limiter.
      await supabase
        .from("login_attempts")
        .insert({
          email: normalizedEmail,
          ip_address: clientIp,
          user_agent: req.headers.get("user-agent"),
          success: false,
          failure_reason: "email_otp_verify",
        })
        .then(undefined, () => {});

      return new Response(
        JSON.stringify({ success: false, error: "Invalid or expired OTP" }),
        {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // R69: consume the OTP with a COMPARE-AND-SET, not a bare id UPDATE. The
    // SELECT above only blocks SEQUENTIAL replay; two verify requests carrying
    // the same valid code concurrently both pass the SELECT (both read
    // used=false) and, without the `.eq("used", false)` predicate, both mark it
    // used and both return success — violating the single-use invariant. Adding
    // the predicate + .select() makes exactly one win; a 0-row result means the
    // OTP was already consumed by a racing request → treat as invalid.
    const { data: consumed } = await supabase
      .from("email_otps")
      .update({ used: true })
      .eq("id", otpRecord.id)
      .eq("used", false)
      .select("id");
    if (!consumed || consumed.length === 0) {
      return new Response(
        JSON.stringify({ success: false, error: "Invalid or expired OTP" }),
        {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Record the successful verification (also resets the failed-count signal
    // since only success:false rows are counted by the limiter).
    await supabase
      .from("login_attempts")
      .insert({
        email: normalizedEmail,
        ip_address: clientIp,
        user_agent: req.headers.get("user-agent"),
        success: true,
        failure_reason: "email_otp_verify",
      })
      .then(undefined, () => {});

    return new Response(JSON.stringify({ success: true, verified: true }), {
      status: 200,
      headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Verify OTP error:", error);
    return new Response(
      JSON.stringify({ error: "Verification failed" }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
