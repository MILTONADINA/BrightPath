import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { withCors } from "../_shared/cors-guard.ts";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

interface ResumeEmailRequest {
  email: string;
}

// Rate limiting: simple in-memory store
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const limit = rateLimitStore.get(key);

  if (!limit || limit.resetAt < now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 }); // 15 minutes
    return true;
  }

  if (limit.count >= 3) {
    return false; // Max 3 resume emails per 15 minutes
  }

  limit.count++;
  return true;
}

const handler = async (req: Request): Promise<Response> => {
  try {
    if (req.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
        },
      });
    }

    const { email }: ResumeEmailRequest = await req.json();

    // Rate limiting
    const rateLimitKey = `${email}:${req.headers.get("x-forwarded-for") || "unknown"}`;
    if (!checkRateLimit(rateLimitKey)) {
      return new Response(
        JSON.stringify({ error: "Too many resume email requests. Please try again in 15 minutes." }),
        { status: 429, headers: { "Content-Type": "application/json" } }
      );
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return new Response(
        JSON.stringify({ error: "Invalid email address" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Create service role client
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Find most recent pending signup intent
    const { data: intent, error: intentError } = await supabaseAdmin
      .from("signup_intents")
      .select("*")
      .eq("email", email.toLowerCase().trim())
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (intentError) {
      console.error("Error fetching signup intent:", intentError);
      return new Response(
        JSON.stringify({ error: "Failed to find signup information" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    if (!intent) {
      return new Response(
        JSON.stringify({ error: "No pending signup found for this email" }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );
    }

    // Check if expired
    if (new Date(intent.expires_at) < new Date()) {
      return new Response(
        JSON.stringify({ error: "Your signup link has expired. Please start a new signup." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Extend expiry if needed (add 7 days from now)
    const newExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await supabaseAdmin
      .from("signup_intents")
      .update({ expires_at: newExpiresAt.toISOString() })
      .eq("id", intent.id);

    // Generate resume URL
    const baseUrl = Deno.env.get("SUPABASE_URL")?.replace(/\/functions\/v1.*$/, "") || "https://app.schoolhub.africa";
    const resumeUrl = `${baseUrl}/resume-signup?token=${intent.token}`;
    const confirmUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/onboarding-confirm?token=${intent.token}`;

    // Send resume email
    try {
      await resend.emails.send({
        from: "SchoolHub <onboarding@resend.dev>",
        to: [email],
        subject: "Resume Your SchoolHub Signup",
        html: `
          <!DOCTYPE html>
          <html>
            <head>
              <style>
                body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; line-height: 1.6; color: #1F2937; }
                .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                .header { background: #0F766E; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
                .content { background: #FAFAFA; padding: 30px 20px; border-radius: 0 0 8px 8px; }
                .button { display: inline-block; background: #0F766E; color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 20px 0; }
                .footer { text-align: center; margin-top: 20px; color: #69717D; font-size: 14px; }
                .info-box { background: #EFF6FF; border-left: 4px solid #3B82F6; padding: 12px; margin: 20px 0; border-radius: 4px; }
              </style>
            </head>
            <body>
              <div class="container">
                <div class="header">
                  <h1 style="margin: 0;">Resume Your Signup</h1>
                </div>
                <div class="content">
                  <p>Hi ${intent.full_name},</p>
                  <p>You requested a link to resume your SchoolHub signup. Click the button below to continue where you left off.</p>
                  <div style="text-align: center;">
                    <a href="${resumeUrl}" class="button">Resume Signup</a>
                  </div>
                  <div class="info-box">
                    <p style="margin: 0; font-size: 14px;"><strong>Your signup details:</strong></p>
                    <ul style="margin: 8px 0 0 20px; font-size: 14px;">
                      <li>Email: ${intent.email}</li>
                      <li>Plan Type: ${intent.choice === 'standalone' ? 'Standalone School' : 'Group Network'}</li>
                      <li>Expires: ${new Date(intent.expires_at).toLocaleDateString()}</li>
                    </ul>
                  </div>
                  <p style="font-size: 14px; color: #69717D;">If you didn't request this email, you can safely ignore it.</p>
                  <p style="font-size: 14px; color: #69717D;">If the button doesn't work, copy and paste this link:<br/>
                  <code style="background: #E5E7EB; padding: 4px 8px; border-radius: 4px; display: inline-block; margin-top: 8px; word-break: break-all;">${resumeUrl}</code>
                  </p>
                </div>
                <div class="footer">
                  <p>SchoolHub - Modern School Management</p>
                </div>
              </div>
            </body>
          </html>
        `,
      });

      console.log("Resume email sent successfully to:", email);
    } catch (emailError) {
      console.error("Error sending resume email:", emailError);
      return new Response(
        JSON.stringify({ error: "Failed to send resume email" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        ok: true,
        message: "Resume email sent successfully",
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in send-resume-email:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
};

serve(withCors(handler));
