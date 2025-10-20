import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface SendInvitationEmailRequest {
  invitation_id: string;
  invitation_link: string;
  temp_password: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { invitation_id, invitation_link, temp_password }: SendInvitationEmailRequest = await req.json();

    if (!invitation_id || !invitation_link || !temp_password) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    
    if (!RESEND_API_KEY) {
      console.error("RESEND_API_KEY not configured");
      return new Response(
        JSON.stringify({ error: "Email service not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get invitation details
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: invitation, error: inviteError } = await supabaseAdmin
      .from('user_invitations_v2')
      .select('*')
      .eq('id', invitation_id)
      .single();

    if (inviteError || !invitation) {
      console.error("Invitation not found:", inviteError);
      return new Response(
        JSON.stringify({ error: "Invitation not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if invitation has email
    if (!invitation.email) {
      return new Response(
        JSON.stringify({ error: "Invitation has no email address" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get tenant/organization name
    const { data: tenant } = await supabaseAdmin
      .from('tenants')
      .select('name')
      .eq('id', invitation.tenant_id)
      .single();

    const organizationName = tenant?.name || 'Your Organization';

    // Send email via Resend API
    const emailResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: "SchoolHub <onboarding@resend.dev>",
        to: [invitation.email],
        subject: `You've been invited to ${organizationName}`,
        html: `
        <!DOCTYPE html>
        <html>
          <head>
            <style>
              body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
                line-height: 1.6;
                color: #333;
                max-width: 600px;
                margin: 0 auto;
                padding: 20px;
              }
              .header {
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                padding: 30px;
                border-radius: 10px 10px 0 0;
                text-align: center;
              }
              .content {
                background: #ffffff;
                padding: 30px;
                border: 1px solid #e0e0e0;
                border-top: none;
                border-radius: 0 0 10px 10px;
              }
              .credentials {
                background: #f7f7f7;
                padding: 20px;
                border-radius: 8px;
                margin: 20px 0;
                border-left: 4px solid #667eea;
              }
              .credential-item {
                margin: 10px 0;
                font-family: 'Courier New', monospace;
              }
              .credential-label {
                font-weight: bold;
                color: #555;
              }
              .credential-value {
                color: #333;
                background: #fff;
                padding: 8px 12px;
                border-radius: 4px;
                display: inline-block;
                margin-top: 5px;
                font-size: 14px;
              }
              .button {
                display: inline-block;
                background: #667eea;
                color: white;
                padding: 14px 28px;
                text-decoration: none;
                border-radius: 6px;
                margin: 20px 0;
                font-weight: 600;
              }
              .footer {
                color: #999;
                font-size: 12px;
                text-align: center;
                margin-top: 30px;
                padding-top: 20px;
                border-top: 1px solid #e0e0e0;
              }
              .warning {
                background: #fff3cd;
                border: 1px solid #ffc107;
                color: #856404;
                padding: 12px;
                border-radius: 4px;
                margin: 15px 0;
              }
            </style>
          </head>
          <body>
            <div class="header">
              <h1>Welcome to ${organizationName}!</h1>
            </div>
            <div class="content">
              <p>Hello ${invitation.display_name},</p>
              <p>You have been invited to join <strong>${organizationName}</strong> as <strong>${invitation.role.replace('_', ' ')}</strong>.</p>
              
              <div class="credentials">
                <div class="credential-item">
                  <div class="credential-label">Username:</div>
                  <div class="credential-value">${invitation.username}</div>
                </div>
                <div class="credential-item">
                  <div class="credential-label">Temporary Password:</div>
                  <div class="credential-value">${temp_password}</div>
                </div>
              </div>

              <div class="warning">
                ⚠️ <strong>Important:</strong> You will be required to change your password upon first login.
              </div>

              <p style="text-align: center;">
                <a href="${invitation_link}" class="button">Accept Invitation</a>
              </p>

              <p style="font-size: 14px; color: #666;">
                Or copy and paste this link into your browser:<br>
                <code style="background: #f7f7f7; padding: 4px 8px; border-radius: 4px; font-size: 12px; word-break: break-all;">${invitation_link}</code>
              </p>

              <div class="footer">
                <p>This invitation expires in ${Math.floor((new Date(invitation.expires_at).getTime() - Date.now()) / (1000 * 60 * 60))} hours.</p>
                <p>If you did not expect this invitation, please ignore this email.</p>
              </div>
            </div>
          </body>
        </html>
       `,
      })
    });

    if (!emailResponse.ok) {
      const errorData = await emailResponse.text();
      throw new Error(`Failed to send email: ${errorData}`);
    }

    const result = await emailResponse.json();
    console.log("Invitation email sent successfully:", result);

    return new Response(
      JSON.stringify({ success: true, email_id: result.id }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  } catch (error: any) {
    console.error("Error in send-invitation-email function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
