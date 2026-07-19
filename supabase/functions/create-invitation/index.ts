// Edge Function: Create User Invitation with Email & SMS Support
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { canAnyRoleInvite } from "../_shared/invitation-authz.ts";

/**
 * Escape HTML metacharacters before interpolating client-supplied values into
 * an email body — display_name/role/email/temp_password are attacker-controlled
 * (free-form request fields), so an unescaped value would inject markup/anchors
 * into the invite email delivered from BrightPath's verified sender domain
 * (stored HTML/phishing injection). Mirrors send-invitation-email/email-template.
 */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface CreateInvitationRequest {
  email: string;
  role: string;
  username?: string;
  display_name?: string;
  temp_password?: string;
  phone?: string;
  channel?: "email" | "sms" | "whatsapp";
  // NOTE: tenant_id is intentionally NOT honored from the body. The target
  // tenant is always derived from the authenticated inviter's profile to
  // prevent cross-tenant account injection (R6-11). A body-supplied tenant_id
  // is ignored.
  metadata?: Record<string, unknown>;
  expires_in_hours?: number;
}

// Email sending function using Resend
async function sendInvitationEmail(
  email: string,
  displayName: string,
  role: string,
  invitationUrl: string,
  tempPassword: string,
  expiresInHours: number
): Promise<{ success: boolean; error?: string; data?: unknown }> {
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  if (!resendApiKey) {
    console.warn("RESEND_API_KEY not configured - skipping email");
    return { success: false, error: "Email service not configured" };
  }

  const schoolName = Deno.env.get("SCHOOL_NAME") || "BrightPath";
  const fromEmail = Deno.env.get("FROM_EMAIL") || `noreply@${Deno.env.get("DOMAIN") || "brightpath.edu"}`;
  // HTML-escape every client-supplied value before it enters the email body.
  const safeSchool = escapeHtml(schoolName);
  const safeName = escapeHtml(displayName);
  const safeRole = escapeHtml(role);
  const safeEmail = escapeHtml(email);
  const safePassword = escapeHtml(tempPassword);

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `${schoolName} <${fromEmail}>`,
        to: [email],
        subject: `Welcome to ${schoolName}!`,
        html: `
          <!DOCTYPE html>
          <html>
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
            </head>
            <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
              <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
                <h1 style="color: white; margin: 0;">Welcome to ${safeSchool}!</h1>
              </div>

              <div style="background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px;">
                <p style="font-size: 16px;">Hello ${safeName},</p>

                <p style="font-size: 16px;">You've been invited to join <strong>${safeSchool}</strong> as a <strong>${safeRole}</strong>.</p>

                <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea;">
                  <h3 style="margin-top: 0; color: #667eea;">Your Login Credentials</h3>
                  <p style="margin: 10px 0;"><strong>Email:</strong> ${safeEmail}</p>
                  <p style="margin: 10px 0;"><strong>Temporary Password:</strong> <code style="background: #f0f0f0; padding: 4px 8px; border-radius: 4px; font-size: 14px;">${safePassword}</code></p>
                </div>
                
                <div style="text-align: center; margin: 30px 0;">
                  <a href="${invitationUrl}" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-size: 16px; font-weight: bold; display: inline-block;">Accept Invitation</a>
                </div>
                
                <p style="font-size: 14px; color: #666;">This invitation expires in ${expiresInHours} hours.</p>
                
                <p style="font-size: 14px; color: #666; margin-top: 30px;">
                  <strong>Important:</strong> Please change your password after your first login for security.
                </p>
              </div>
              
              <div style="text-align: center; margin-top: 20px; padding: 20px; font-size: 12px; color: #999;">
                <p>If you didn't expect this invitation, please ignore this email.</p>
                <p>&copy; ${new Date().getFullYear()} ${safeSchool}. All rights reserved.</p>
              </div>
            </body>
          </html>
        `,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error("Resend API error:", error);
      return { success: false, error: `Email failed: ${error}` };
    }

    return { success: true };
  } catch (error) {
    console.error("Email sending error:", error);
    return { success: false, error: "Failed to send email" };
  }
}

// SMS sending function using Africa's Talking
async function sendInvitationSMS(
  phone: string,
  displayName: string,
  invitationUrl: string,
  tempPassword: string
): Promise<{ success: boolean; error?: string; data?: unknown }> {
  const apiKey = Deno.env.get("AFRICAS_TALKING_API_KEY");
  const username = Deno.env.get("AFRICAS_TALKING_USERNAME");

  if (!apiKey || !username) {
    console.warn("Africa's Talking not configured - skipping SMS");
    return { success: false, error: "SMS service not configured" };
  }

  const schoolName = Deno.env.get("SCHOOL_NAME") || "BrightPath";
  const message = `Welcome to ${schoolName}! Login: ${invitationUrl} Password: ${tempPassword}. Change password after first login.`;

  try {
    const response = await fetch("https://api.africastalking.com/version1/messaging", {
      method: "POST",
      headers: {
        "apiKey": apiKey,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify({
        username: username,
        to: [phone],
        message: message,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error("Africa's Talking API error:", error);
      return { success: false, error: `SMS failed: ${error}` };
    }

    const result = await response.json();
    return { success: true, data: result };
  } catch (error) {
    console.error("SMS sending error:", error);
    return { success: false, error: "Failed to send SMS" };
  }
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Resolve the tenant from the inviter's profile. Select ONLY tenant_id — the
    // `profiles` table has NO `role` column (the canonical role source is
    // `user_roles`); selecting it errors 42703 and made `inviterProfile` null, so
    // the function returned 400 'No tenant context' for EVERY caller. Inspect the
    // PostgREST error so a genuine query failure is a 500, not a misleading 400.
    const { data: inviterProfile, error: profileError } = await supabase
      .from("profiles")
      .select("tenant_id")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      return new Response(JSON.stringify({ error: "Failed to resolve tenant" }), {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const body: CreateInvitationRequest = await req.json();
    const {
      email,
      role,
      display_name,
      temp_password,
      phone,
      channel = "email",
      metadata,
      expires_in_hours = 168 // 7 days default
    } = body;

    if (!email || !role) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: email, role" }),
        {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Tenant is ALWAYS the inviter's own tenant — never trust the body (R6-11).
    const targetTenantId = inviterProfile?.tenant_id;
    if (!targetTenantId) {
      return new Response(JSON.stringify({ error: "No tenant context" }), {
        status: 400,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Resolve the inviter's role(s) from the canonical `user_roles` table scoped
    // to (user, tenant) — the `profiles` table has no `role` column. A caller may
    // hold several roles; canAnyRoleInvite allows the invite if ANY held role
    // passes the hierarchy gate. Fails closed when this query errored.
    const { data: callerRoles, error: rolesError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("tenant_id", targetTenantId);

    // Gate the invitable role against the inviter's role hierarchy (R6-10).
    // Fails closed: an inviter cannot grant a role with authority higher than
    // their own (e.g. a teacher cannot mint an owner/platform_admin), and only
    // management-tier-or-above accounts may invite at all.
    const inviteGate = canAnyRoleInvite(callerRoles, role, !!rolesError);
    if (!inviteGate.ok) {
      return new Response(
        JSON.stringify({ error: inviteGate.reason || "Forbidden" }),
        {
          status: 403,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Check for existing pending invitation
    const { data: existing } = await supabase
      .from("user_invitations")
      .select("id")
      .eq("email", email.toLowerCase())
      .eq("tenant_id", targetTenantId)
      .eq("status", "pending")
      .single();

    if (existing) {
      return new Response(
        JSON.stringify({ error: "Invitation already exists for this email" }),
        {
          status: 409,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Generate invitation token
    const token = crypto.randomUUID() + crypto.randomUUID().replace(/-/g, "");
    const expiresAt = new Date(Date.now() + expires_in_hours * 60 * 60 * 1000);

    // Create invitation
    const { data: invitation, error: inviteError } = await supabase
      .from("user_invitations")
      .insert({
        email: email.toLowerCase(),
        role,
        tenant_id: targetTenantId,
        invited_by: user.id,
        token,
        expires_at: expiresAt.toISOString(),
        status: "pending",
        metadata: {
          ...metadata,
          temp_password,
          channel,
        },
      })
      .select()
      .single();

    if (inviteError) {
      throw new Error(`Failed to create invitation: ${inviteError.message}`);
    }

    const invitationUrl = `${
      Deno.env.get("FRONTEND_URL") || "https://app.brightpath.edu"
    }/accept-invitation?token=${token}`;

    // Send invitation via selected channel
    let sendResult: { success: boolean; error?: string; data?: unknown } = {
      success: false,
      error: "No channel selected",
    };
    
    if (channel === "email") {
      sendResult = await sendInvitationEmail(
        email,
        display_name || email.split("@")[0],
        role,
        invitationUrl,
        temp_password || "Please contact admin",
        expires_in_hours
      );
    } else if (channel === "sms" && phone) {
      sendResult = await sendInvitationSMS(
        phone,
        display_name || "User",
        invitationUrl,
        temp_password || "Please contact admin"
      );
    } else if (channel === "whatsapp") {
      // WhatsApp support can be added here using Twilio or similar
      sendResult = { success: false, error: "WhatsApp not yet implemented" };
    }

    // Do NOT leak the raw provider (Resend / Africa's Talking) response body to
    // the client — it is already logged server-side in the sender helpers. Only
    // surface a generic flag so the caller knows delivery failed, not why.
    if (!sendResult.success) {
      console.error(
        `Invitation notification delivery failed for ${email} via ${channel}:`,
        sendResult.error
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        invitation_id: invitation.id,
        invitation_url: invitationUrl,
        expires_at: expiresAt.toISOString(),
        notification_sent: sendResult.success,
        notification_error: sendResult.success
          ? undefined
          : "Notification delivery failed",
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Create invitation error:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to create invitation",
      }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
