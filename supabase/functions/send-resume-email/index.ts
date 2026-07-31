// Edge Function: Send Resume Signup Email
//
// ANTI-AUTOMATION CONTROL (OWASP A07:2021 / ASVS V2.2.1, A04 Insecure Design):
// This function drives outbound email through BrightPath's Resend account to a
// body-supplied recipient, so it MUST NOT behave as an open relay. The presence
// of the `apikey` header is NOT authentication — the Supabase anon key is shipped
// in every browser bundle and Flutter binary, so any unauthenticated party can
// replay it. Two fail-closed controls gate every send (mirrors the per-recipient
// rate limit added to send-email-otp/index.ts:43-57 and the genuine-record
// verification used by the backend /auth/signup-intents path):
//   1. GENUINE-INTENT VERIFICATION — the (email, resume_token) pair must match a
//      real `pending`, non-expired row in public.signup_intents. The function
//      only ever emails an address that genuinely started a signup, with the
//      token it was actually issued — an attacker cannot point it at an arbitrary
//      recipient or forge a token. Unknown/mismatched/expired/consumed intents
//      are rejected (404) before any email is sent.
//   2. PER-RECIPIENT RATE LIMIT — a resend is refused (429) within
//      RESEND_COOLDOWN_MS of the previous reserved send attempt.
//      signup_intents.email is UNIQUE, so the matched intent's `updated_at`
//      (compare-and-set before provider dispatch) is the per-recipient clock.
// Both checks require the service-role key (never the anon key), so the controls
// cannot be bypassed by a caller who only holds the public anon key. The
// fail-closed decisions and reserve-before-deliver ordering are exercised in
// integrity_test.ts with injected persistence/provider dependencies.
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import {
  requireGenuineIntent,
  ResumeEmailIntegrityError,
  runReservedResumeDelivery,
  sendResumeEmailThroughProvider,
} from "./integrity.ts";

interface ResumeEmailRequest {
  email: string;
  resume_token: string;
  signup_step?: string;
}

// Per-recipient anti-automation cooldown for resume emails. signup_intents.email
// is UNIQUE, so each recipient maps to exactly one row whose `updated_at` is
// bumped on every send — enforcing a minimum interval between resends (a strict
// 1-per-window per-recipient rate limit) caps inbox spam and Resend abuse.
const RESEND_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes between resume emails

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    // --- Auth check: require API key (transport gate only — see file header;
    // the real anti-automation controls are the genuine-intent verification and
    // per-recipient rate limit below). ---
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

    const body: ResumeEmailRequest = await req.json();
    const { email, resume_token, signup_step } = body;

    if (!email || !resume_token) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const normalizedEmail = email.toLowerCase();

    // --- Genuine-intent verification + per-recipient rate limit (fail-closed). ---
    // Both controls require the service-role key; if it is unavailable we cannot
    // safely verify the request, so we refuse rather than send. This makes the
    // function emit ONLY for a legitimate, in-progress signup with the token that
    // was actually issued to that recipient — never to an attacker-chosen address.
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      console.error(
        "send-resume-email: missing service-role config; refusing to send.",
      );
      return new Response(
        JSON.stringify({ error: "Service unavailable" }),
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

    // The (email, resume_token) pair must match a real pending signup intent.
    const intentLookupResult = await admin
      .from("signup_intents")
      .select("id, token, status, expires_at, updated_at")
      .eq("email", normalizedEmail)
      .eq("token", resume_token)
      .eq("status", "pending")
      .maybeSingle();
    const typedIntent = requireGenuineIntent(intentLookupResult) as
      | {
        id: string;
        token: string;
        status: string;
        expires_at: string | null;
        updated_at: string | null;
      }
      | null;

    if (!typedIntent) {
      // No genuine pending intent for this (email, token) — do not relay.
      return new Response(
        JSON.stringify({ error: "No pending signup found" }),
        {
          status: 404,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Reject expired intents (links are advertised as valid for 24h).
    if (
      typedIntent.expires_at &&
      new Date(typedIntent.expires_at).getTime() <= Date.now()
    ) {
      return new Response(
        JSON.stringify({ error: "Signup link has expired" }),
        {
          status: 410,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Per-recipient rate limit: refuse a resend within RESEND_COOLDOWN_MS of the
    // previous send for this recipient. signup_intents.email is UNIQUE, so the
    // intent's `updated_at` (bumped after every send) is the per-recipient clock.
    if (
      typedIntent.updated_at &&
      Date.now() - new Date(typedIntent.updated_at).getTime() <
        RESEND_COOLDOWN_MS
    ) {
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

    // Reserve this send window before calling the provider. The updated_at
    // compare-and-set makes concurrent requests single-winner and ensures an
    // email can never be sent unless the anti-spam cooldown write persisted.
    const reservedAt = new Date().toISOString();
    let cooldownUpdate = admin
      .from("signup_intents")
      .update({ updated_at: reservedAt })
      .eq("id", typedIntent.id)
      .eq("email", normalizedEmail)
      .eq("token", typedIntent.token)
      .eq("status", "pending");
    cooldownUpdate = typedIntent.updated_at
      ? cooldownUpdate.eq("updated_at", typedIntent.updated_at)
      : cooldownUpdate.is("updated_at", null);

    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    const fromEmail = Deno.env.get("FROM_EMAIL") || "noreply@brightpath.edu";
    const frontendUrl = Deno.env.get("FRONTEND_URL") ||
      "https://app.brightpath.edu";

    // Use the verified token from the stored intent, never the raw body value.
    const resumeUrl = `${frontendUrl}/resume-signup?token=${typedIntent.token}`;

    const emailHtml = renderResumeEmailHtml(resumeUrl, signup_step);

    if (!resendApiKey) {
      await runReservedResumeDelivery(
        async () => await cooldownUpdate.select("id"),
        () => {
          console.warn("SIMULATED RESUME EMAIL:", {
            to: normalizedEmail,
            resumeUrl,
          });
          return Promise.resolve();
        },
      );
      return new Response(JSON.stringify({ success: true, simulation: true }), {
        status: 200,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    const data = await runReservedResumeDelivery(
      async () => await cooldownUpdate.select("id"),
      () =>
        sendResumeEmailThroughProvider(() =>
          fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${resendApiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: fromEmail,
              to: normalizedEmail,
              subject: "Continue Your BrightPath Signup",
              html: emailHtml,
            }),
          })
        ),
    );
    return new Response(JSON.stringify({ success: true, id: data.id }), {
      status: 200,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    console.error("Resume email error:", error);
    const status = error instanceof ResumeEmailIntegrityError
      ? error.code === "provider_rejected"
        ? 502
        : error.code === "cooldown_already_reserved"
        ? 429
        : 503
      : 500;
    return new Response(
      JSON.stringify({ error: "Failed to send email" }),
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

function renderResumeEmailHtml(resumeUrl: string, signupStep?: string): string {
  // signupStep is escaped before being reflected into the HTML body so an
  // attacker-controlled value cannot inject markup (defence in depth — the
  // genuine-intent verification above already restricts callers).
  const stepSuffix = signupStep
    ? ` and reached: ${escapeHtml(signupStep)}`
    : "";
  return `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .button { display: inline-block; padding: 12px 24px; background: #2563eb; color: white; text-decoration: none; border-radius: 6px; margin: 20px 0; }
    .footer { margin-top: 30px; font-size: 12px; color: #666; }
  </style>
</head>
<body>
  <div class="container">
    <h1>Resume Your Signup</h1>
    <p>You started signing up for BrightPath${stepSuffix}.</p>
    <p>Click the button below to continue where you left off:</p>
    <a href="${resumeUrl}" class="button">Continue Signup</a>
    <p>This link will expire in 24 hours.</p>
    <p>If you didn't start this signup, you can ignore this email.</p>
    <div class="footer">
      <p>Powered by BrightPath - School Management Made Simple</p>
    </div>
  </div>
</body>
</html>
    `;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
