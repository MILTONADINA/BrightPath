// Edge Function: Send Resume Signup Email
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";

const ALLOWED_ORIGINS = [
  "https://bright-path-ten.vercel.app",
  "https://marketing-plum-sigma.vercel.app",
  "http://localhost:8080",
  "http://localhost:3000",
];

const corsHeaders = (origin?: string | null) => {
  const allowed =
    origin && ALLOWED_ORIGINS.some((o) => origin.startsWith(o))
      ? origin
      : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-idempotency-key",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS, PUT, DELETE, PATCH",
  };
};

interface ResumeEmailRequest {
  email: string;
  resume_token: string;
  signup_step?: string;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    // --- Auth check: require API key ---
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

    const body: ResumeEmailRequest = await req.json();
    const { email, resume_token, signup_step } = body;

    if (!email || !resume_token) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    const fromEmail = Deno.env.get("FROM_EMAIL") || "noreply@brightpath.edu";
    const frontendUrl =
      Deno.env.get("FRONTEND_URL") || "https://app.brightpath.edu";

    const resumeUrl = `${frontendUrl}/resume-signup?token=${resume_token}`;

    const emailHtml = `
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
    <p>You started signing up for BrightPath${
      signup_step ? ` and reached: ${signup_step}` : ""
    }.</p>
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

    if (!resendApiKey) {
      console.warn("SIMULATED RESUME EMAIL:", { to: email, resumeUrl });
      return new Response(JSON.stringify({ success: true, simulation: true }), {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: email,
        subject: "Continue Your BrightPath Signup",
        html: emailHtml,
      }),
    });

    const data = await response.json();
    return new Response(JSON.stringify({ success: response.ok, id: data.id }), {
      status: 200,
      headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Resume email error:", error);
    return new Response(
      JSON.stringify({ error: "Failed to send email" }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
