// Edge Function: Send Verification Email
//
// ANTI-AUTOMATION CONTROL (CWE-799 Improper Control of Interaction Frequency /
// OWASP ASVS V2.2.1, A04 Insecure Design):
// This function drives outbound email through BrightPath's Resend account to a
// body-supplied recipient, carrying a body-supplied 6-digit verification code,
// so it MUST NOT behave as an open relay. The presence of the `apikey` header is
// NOT authentication — the Supabase anon key is shipped in every browser bundle
// and Flutter binary, so any unauthenticated party can replay it. Two fail-closed
// controls gate every send (mirrors the per-recipient rate limit added to
// send-email-otp/index.ts:43-57 and the genuine-record verification pattern used
// by send-resume-email/index.ts):
//   1. GENUINE-RECORD VERIFICATION — the (to, code) pair must match a REAL,
//      non-expired pending row in public.email_otps. send-email-otp generates the
//      code, SHA-256-hashes it, and stores the hash in `email_otps.otp`. Here we
//      hash the supplied code the same way and look up a row where
//      email = to.toLowerCase() AND otp = thatHash AND expires_at > now(). The
//      function therefore only ever (re)sends a code we actually issued, to the
//      address we issued it for — an attacker cannot email an arbitrary code to an
//      arbitrary recipient. Unknown/mismatched/expired pairs are rejected (404)
//      before any email is sent.
//   2. PER-RECIPIENT ATOMIC SLOT + RATE LIMIT (F1231) — every invocation, valid
//      or not, first reserves a DURABLE slot for the recipient and is refused
//      (429) once RESEND_MAX_PER_WINDOW slots are spent inside
//      RESEND_WINDOW_MS. Until this was added the limit counted only
//      `email_otps` rows — rows that solely send-email-otp creates — while this
//      function reserved nothing, so its own calls never moved the number it
//      gated on: an anon-key caller could submit unlimited 6-digit guesses and
//      read the valid code straight off the 404-vs-200 answer (a ~900k-try
//      oracle that bypasses verify-email-otp's ten-attempt guard), or replay one
//      genuine code forever to spam the recipient and burn Resend quota. The
//      budget now counts issuances AND this endpoint's attempts. An already-
//      applied atomic database counter is charged before the attempt insert, so
//      parallel or delayed workers cannot share one stale count. See
//      resend-limit.ts.
// Both checks require the service-role key (never the anon key), so the controls
// cannot be bypassed by a caller who only holds the public anon key. If the
// service-role key is absent we refuse (503) rather than fall back to an
// unverified send. Every accounting failure (count unavailable, reservation not
// persisted, OTP lookup failed) fails CLOSED with 503 — an outage must never be
// answered with an unmetered send or a legitimate-looking 404. The controls are
// covered by resend-limit_test.ts (deno test).
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";

import { corsHeaders } from "../_shared/cors.ts";
import {
  createSupabaseIdentifierLockStore,
  IdentifierRateLimitError,
} from "../_shared/identifier-rate-limit.ts";
import {
  requireExactCount,
  requireOtpLookup,
  requireReservedAttempt,
  RESEND_ATTEMPT_REASON,
  resendWindowStartIso,
  reserveVerificationResendSlot,
  VerificationResendIntegrityError,
} from "./resend-limit.ts";

interface EmailRequest {
  to: string;
  code: string;
  firstName?: string;
}

// SHA-256-hash the supplied code to hex, mirroring how send-email-otp hashes the
// OTP before storing it in email_otps.otp, so the lookup below matches a real row.
async function sha256Hex(value: string): Promise<string> {
  const hashBuffer = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

serve(async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    // --- Auth check: require API key (transport gate only — see file header;
    // the real anti-automation controls are the genuine-record verification and
    // per-recipient rate limit below). ---
    const apiKey = req.headers.get("apikey");
    if (!apiKey) {
      return new Response(
        JSON.stringify({ success: false, error: "Missing API key" }),
        {
          status: 401,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const { to, code, firstName }: EmailRequest = await req.json();

    // Validate inputs
    if (!to || !code) {
      throw new Error("Missing required fields: to, code");
    }

    if (!/^\d{6}$/.test(code)) {
      throw new Error("Invalid code format. Must be 6 digits");
    }

    const normalizedEmail = to.toLowerCase();

    // --- Genuine-record verification + per-recipient rate limit (fail-closed). ---
    // Both controls require the service-role key; if it is unavailable we cannot
    // safely verify the request, so we refuse (503) rather than send. This makes
    // the function (re)send ONLY a code we actually issued, to the address we
    // issued it for — never an attacker-chosen address/code pair.
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      console.error(
        "send-verification-email: missing service-role config; refusing to send.",
      );
      return new Response(
        JSON.stringify({ success: false, error: "Service unavailable" }),
        {
          status: 503,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    const admin = createClient(supabaseUrl, serviceRoleKey);

    // Per-recipient atomic slot + rate limit (F1231): charge THIS invocation to
    // the recipient's window budget BEFORE the code is compared, so a wrong
    // guess costs a slot too and the 404-vs-200 answer stops being an unlimited
    // oracle. The budget counts issuances (email_otps, each of which emailed the
    // recipient) plus this endpoint's own attempt rows. The shared helper charges
    // one atomic database-counter ticket before this attempt insert.
    const windowStart = resendWindowStartIso();
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      null;
    const slot = await reserveVerificationResendSlot({
      store: createSupabaseIdentifierLockStore(admin),
      email: normalizedEmail,
      countRecent: async () =>
        requireExactCount(
          await admin
            .from("email_otps")
            .select("*", { count: "exact", head: true })
            .eq("email", normalizedEmail)
            .gte("created_at", windowStart),
          "verification code issuance",
        ) +
        requireExactCount(
          await admin
            .from("login_attempts")
            .select("*", { count: "exact", head: true })
            .eq("email", normalizedEmail)
            .eq("failure_reason", RESEND_ATTEMPT_REASON)
            .gte("created_at", windowStart),
          "verification email resend",
        ),
      reserveAttempt: async () =>
        requireReservedAttempt(
          await admin
            .from("login_attempts")
            .insert({
              email: normalizedEmail,
              ip_address: clientIp,
              user_agent: req.headers.get("user-agent"),
              success: false,
              failure_reason: RESEND_ATTEMPT_REASON,
            })
            .select("id")
            .single(),
        ),
    });

    if (!slot.allowed) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Too many requests. Please try again later.",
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
    const attemptId = slot.value;

    // Genuine-record verification: the (to, code) pair must match a real,
    // non-expired pending email_otps row. send-email-otp stores the SHA-256 hex
    // hash of the issued code in `otp`, so we hash the supplied code the same way
    // and require an unexpired row for this recipient. A FAILED lookup throws
    // (503) instead of answering 404 — an outage is not "no matching code".
    const codeHash = await sha256Hex(code);
    const otpRow = requireOtpLookup(
      await admin
        .from("email_otps")
        .select("id")
        .eq("email", normalizedEmail)
        .eq("otp", codeHash)
        .eq("used", false)
        .gt("expires_at", new Date().toISOString())
        .maybeSingle(),
    );

    if (!otpRow) {
      // No genuine, unexpired code we issued for this recipient — do not relay.
      return new Response(
        JSON.stringify({
          success: false,
          error: "No matching verification code found",
        }),
        {
          status: 404,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Get Resend API key from environment
    const resendApiKey = Deno.env.get("RESEND_API_KEY");

    if (!resendApiKey) {
      throw new Error("RESEND_API_KEY not configured");
    }

    // Send email using Resend API
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
        // Bind the delivery to the durable slot reserved above, so a retried
        // send of the SAME reserved attempt cannot email the recipient twice.
        "Idempotency-Key": `verification-email:${attemptId}`,
      },
      body: JSON.stringify({
        from: "BrightPath <noreply@brightpath.africa>",
        to: [normalizedEmail],
        subject: "Verify your email for BrightPath",
        html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Verify Your Email</title>
</head>
<body style="margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f5f5f5;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5; padding: 20px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
          <!-- Header -->
          <tr>
            <td style="padding: 40px 40px 20px; text-align: center;">
              <h1 style="color: #0066CC; margin: 0; font-size: 28px;">BrightPath</h1>
            </td>
          </tr>
          
          <!-- Content -->
          <tr>
            <td style="padding: 0 40px 40px;">
              <h2 style="color: #333; margin: 0 0 20px; font-size: 24px;">Verify Your Email Address</h2>
              
              <p style="color: #666; margin: 0 0 20px; line-height: 1.6;">
                ${
          firstName ? `Hello ${escapeHtml(firstName)},` : "Hello,"
        }<br><br>
                Thank you for signing up for BrightPath! To complete your registration, please verify your email address using the code below:
              </p>
              
              <!-- Verification Code -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin: 30px 0;">
                <tr>
                  <td align="center" style="background: #f5f5f5; padding: 30px; border-radius: 8px;">
                    <div style="font-size: 42px; font-weight: bold; letter-spacing: 10px; color: #0066CC; font-family: 'Courier New', monospace;">
                      ${code}
                    </div>
                  </td>
                </tr>
              </table>
              
              <p style="color: #666; margin: 20px 0; line-height: 1.6;">
                This code will expire in <strong>24 hours</strong>.
              </p>
              
              <p style="color: #999; margin: 20px 0; font-size: 14px; line-height: 1.6;">
                If you didn't create an account with BrightPath, you can safely ignore this email.
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="padding: 20px 40px; border-top: 1px solid #e0e0e0; text-align: center;">
              <p style="color: #999; margin: 0; font-size: 12px;">
                BrightPath School Management System<br>
                Built for African Education
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
        `,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Resend API error: ${error}`);
    }

    const data = await response.json();

    // Reclassify the exact slot this delivery consumed. The row was reserved as
    // success=false before the lookup, and the window count deliberately ignores
    // `success`, so a delivered send still costs the recipient a slot — this is
    // audit clarity, not budget relief. Best-effort: the email is already out, so
    // an audit hiccup must not turn a delivered send into an error response.
    const { data: auditedRow, error: auditError } = await admin
      .from("login_attempts")
      .update({ success: true })
      .eq("id", attemptId)
      .eq("failure_reason", RESEND_ATTEMPT_REASON)
      .select("id")
      .maybeSingle();
    if (auditError || !auditedRow) {
      console.error(
        "send-verification-email: could not mark the reserved slot delivered",
        { attemptId, error: auditError?.message ?? "no row updated" },
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        messageId: data.id,
      }),
      {
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
        status: 200,
      },
    );
  } catch (error) {
    console.error("Error sending verification email:", error);
    // An accounting/lock failure is an outage, not a bad request: answer 503 so
    // the caller cannot mistake it for "invalid input" and, more importantly, so
    // an unmetered send never happens on a degraded limiter (fail closed —
    // mirrors send-email-otp / verify-email-otp).
    const status = error instanceof VerificationResendIntegrityError ||
        error instanceof IdentifierRateLimitError
      ? 503
      : 400;
    return new Response(
      JSON.stringify({
        success: false,
        error: status === 503 ? "Service unavailable" : "Internal server error",
      }),
      {
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
        status,
      },
    );
  }
});

// Escapes a body-supplied value before it is reflected into the verification
// email HTML, so an attacker-controlled firstName cannot inject markup (defence
// in depth — the genuine-record verification above already restricts callers).
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
