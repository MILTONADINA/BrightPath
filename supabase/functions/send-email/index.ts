import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { fetchWithTimeout } from '../_shared/fetch-with-timeout.ts';
import { edgeConfig } from '../_shared/config.ts';
import { withCors } from "../_shared/cors-guard.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

async function sendEmailViaResend(to: string, subject: string, html: string) {
  const response = await fetchWithTimeout("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from: "SchoolHub <onboarding@resend.dev>",
      to: [to],
      subject,
      html,
    }),
  }, edgeConfig.timeouts.default);

  return await response.json();
}

serve(withCors(async (req) => {

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { recipientId, templateName, variables, tenant_id } = await req.json();

    // Check email quota before sending (if tenant_id provided)
    if (tenant_id) {
      const { data: quotaCheck, error: quotaError } = await supabase.rpc('check_quota_available', {
        p_tenant_id: tenant_id,
        p_counter_key: 'email_messages',
        p_increment: 1
      });

      if (quotaError) {
        console.error('Quota check error:', quotaError);
        // Fail open for now, but log the error
      } else if (quotaCheck && !quotaCheck.allowed) {
        return new Response(
          JSON.stringify({
            success: false,
            error: 'Email quota exceeded',
            details: quotaCheck
          }),
          {
            status: 429,
            headers: { "Content-Type": "application/json" },
          }
        );
      }
    }

    // Fetch recipient profile
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("email, full_name, tenant_id")
      .eq("id", recipientId)
      .single();

    if (profileError || !profile || !profile.email) {
      throw new Error("Recipient not found or missing email");
    }

    let subject = "";
    let body = "";

    // Fetch template if provided
    if (templateName) {
      const { data: template } = await supabase
        .from("notification_templates")
        .select("subject, body")
        .eq("tenant_id", profile.tenant_id)
        .eq("name", templateName)
        .eq("channel", "email")
        .single();

      if (template) {
        subject = template.subject || "Notification from SchoolHub";
        body = template.body;

        // Replace variables
        if (variables) {
          Object.keys(variables).forEach((key) => {
            subject = subject.replace(new RegExp(`{{${key}}}`, "g"), variables[key]);
            body = body.replace(new RegExp(`{{${key}}}`, "g"), variables[key]);
          });
        }
      } else {
        throw new Error(`Template "${templateName}" not found`);
      }
    } else {
      subject = variables?.subject || "Notification from SchoolHub";
      body = variables?.body || "";
    }

    if (!body) {
      throw new Error("No email body provided");
    }

    // Send email
    const emailResponse = await sendEmailViaResend(profile.email, subject, body);

    // Log notification
    const status = emailResponse.error ? "failed" : "sent";

    await supabase.from("notifications").insert({
      tenant_id: profile.tenant_id,
      recipient_id: recipientId,
      channel: "email",
      subject,
      body,
      status,
      error: emailResponse.error instanceof Error ? emailResponse.error.message : emailResponse.error ? String(emailResponse.error) : undefined,
      metadata: emailResponse,
    });

    // Email sent successfully

    return new Response(
      JSON.stringify({ success: !emailResponse.error, result: emailResponse }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}));
