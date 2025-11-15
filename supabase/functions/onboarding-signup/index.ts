import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { withCors } from "../_shared/cors-guard.ts";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

interface SignupRequest {
  email: string;
  password: string;
  full_name: string;
  choice: "group" | "standalone";
}

// Rate limiting: simple in-memory store (resets on function restart)
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const limit = rateLimitStore.get(key);

  if (!limit || limit.resetAt < now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + 10 * 60 * 1000 }); // 10 minutes
    return true;
  }

  if (limit.count >= 5) {
    return false;
  }

  limit.count++;
  return true;
}

const handler = async (req: Request): Promise<Response> => {
  try {
    const { email, password, full_name, choice }: SignupRequest = await req.json();

    // Validate input
    if (!email || !password || !full_name || !choice) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    if (!["group", "standalone"].includes(choice)) {
      return new Response(
        JSON.stringify({ error: "Invalid choice" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Rate limiting
    const rateLimitKey = `${email}:${req.headers.get("x-forwarded-for") || "unknown"}`;
    if (!checkRateLimit(rateLimitKey)) {
      return new Response(
        JSON.stringify({ error: "Too many signup attempts. Please try again later." }),
        { status: 429, headers: { "Content-Type": "application/json" } }
      );
    }

    // Create service role client for signup_intents
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Generate unique token
    const token = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days (extended for resume capability)

    // Create signup intent
    const { data: intent, error: intentError } = await supabaseAdmin
      .from("signup_intents")
      .insert({
        email,
        full_name,
        choice,
        token,
        password_hash: password, // Store temporarily for later user creation
        expires_at: expiresAt.toISOString(),
      })
      .select()
      .single();

    if (intentError) {
      console.error("Error creating signup intent:", intentError);
      return new Response(
        JSON.stringify({ error: "Failed to create signup request" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    // Send confirmation email with resume link
    const baseUrl = Deno.env.get("SUPABASE_URL")?.replace(/\/functions\/v1.*$/, "") || "https://app.schoolhub.africa";
    const confirmUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/onboarding-confirm?token=${token}`;
    const resumeUrl = `${baseUrl}/resume-signup?token=${token}`;

    try {
      await resend.emails.send({
        from: "SchoolHub <onboarding@resend.dev>",
        to: [email],
        subject: "Confirm your SchoolHub account",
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
                .button-secondary { display: inline-block; background: #6B7280; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500; margin: 10px 0; }
                .footer { text-align: center; margin-top: 20px; color: #69717D; font-size: 14px; }
                .expiry { background: #FEF3C7; border-left: 4px solid #D97706; padding: 12px; margin: 20px 0; border-radius: 4px; }
                .resume-box { background: #EFF6FF; border-left: 4px solid #3B82F6; padding: 12px; margin: 20px 0; border-radius: 4px; }
              </style>
            </head>
            <body>
              <div class="container">
                <div class="header">
                  <h1 style="margin: 0;">Welcome to SchoolHub</h1>
                </div>
                <div class="content">
                  <p>Hi ${full_name},</p>
                  <p>Thank you for choosing SchoolHub! Please confirm your email address to complete your account setup.</p>
                  <div style="text-align: center;">
                    <a href="${confirmUrl}" class="button">Confirm Email Address</a>
                  </div>
                  <div class="resume-box">
                    <strong>💾 Save this link to resume later:</strong>
                    <p style="margin: 8px 0; font-size: 14px;">If you need to continue your signup later, use this resume link:</p>
                    <div style="text-align: center; margin-top: 12px;">
                      <a href="${resumeUrl}" class="button-secondary">Resume Signup</a>
                    </div>
                    <p style="margin-top: 8px; font-size: 12px; color: #4B5563;">
                      <code style="background: #DBEAFE; padding: 4px 8px; border-radius: 4px; display: inline-block; word-break: break-all;">${resumeUrl}</code>
                    </p>
                  </div>
                  <div class="expiry">
                    <strong>⏰ This link expires in 7 days</strong>
                  </div>
                  <p style="font-size: 14px; color: #69717D;">If you didn't create this account, you can safely ignore this email.</p>
                  <p style="font-size: 14px; color: #69717D;">If the button doesn't work, copy and paste this link:<br/>
                  <code style="background: #E5E7EB; padding: 4px 8px; border-radius: 4px; display: inline-block; margin-top: 8px;">${confirmUrl}</code>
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

      console.log("Confirmation email sent successfully to:", email);
    } catch (emailError) {
      console.error("Error sending confirmation email:", emailError);
      // Don't fail the request - intent is created, user can request resend
    }

    return new Response(
      JSON.stringify({
        ok: true,
        message: "Confirmation email sent. Please check your inbox.",
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in onboarding-signup:", error);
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
