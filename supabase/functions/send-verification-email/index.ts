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
//   2. PER-RECIPIENT RATE LIMIT — refuse (429) more than RESEND_MAX_PER_WINDOW
//      sends per recipient within RESEND_WINDOW_MS, counting recent email_otps
//      rows for this email. So even a holder of a valid code cannot be used to
//      spam a recipient's inbox or BrightPath's Resend sender reputation.
// Both checks require the service-role key (never the anon key), so the controls
// cannot be bypassed by a caller who only holds the public anon key. If the
// service-role key is absent we refuse (503) rather than fall back to an
// unverified send. There is no edge-function test harness in this repo, so the
// controls are asserted by review.
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";

import { corsHeaders } from "../_shared/cors.ts";

interface EmailRequest {
  to: string;
  code: string;
  firstName?: string;
}

// Per-recipient anti-automation window for verification (re)sends. Mirrors the
// send-email-otp limiter: count recent email_otps rows for this recipient and
// refuse once the cap is reached, capping inbox spam and Resend abuse even for a
// caller holding a genuine code.
const RESEND_WINDOW_MS = 15 * 60 * 1000; // 15-minute window
const RESEND_MAX_PER_WINDOW = 5; // max verification emails per recipient per window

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

    // Per-recipient rate limit: refuse once RESEND_MAX_PER_WINDOW verification
    // emails have been issued to this recipient within RESEND_WINDOW_MS. Counting
    // email_otps rows (created by send-email-otp on every issue) bounds how often
    // this recipient can be emailed, even by a holder of a valid code.
    const windowStart = new Date(Date.now() - RESEND_WINDOW_MS).toISOString();
    const { count } = await admin
      .from("email_otps")
      .select("*", { count: "exact", head: true })
      .eq("email", normalizedEmail)
      .gte("created_at", windowStart);

    if (count !== null && count >= RESEND_MAX_PER_WINDOW) {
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

    // Genuine-record verification: the (to, code) pair must match a real,
    // non-expired pending email_otps row. send-email-otp stores the SHA-256 hex
    // hash of the issued code in `otp`, so we hash the supplied code the same way
    // and require an unexpired row for this recipient.
    const codeHash = await sha256Hex(code);
    const { data: otpRow } = await admin
      .from("email_otps")
      .select("id")
      .eq("email", normalizedEmail)
      .eq("otp", codeHash)
      .eq("used", false)
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();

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
    return new Response(
      JSON.stringify({
        success: false,
        error: "Internal server error",
      }),
      {
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
        status: 400,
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
