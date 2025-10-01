import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "npm:resend@4.0.0";
import React from "npm:react@18.3.1";
import { renderAsync } from "npm:@react-email/components@0.0.22";
import { PrincipalTransferEmail } from "./_templates/principal-transfer.tsx";
import { GradesReleasedEmail } from "./_templates/grades-released.tsx";
import { InvoiceOverdueEmail } from "./_templates/invoice-overdue.tsx";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { recipientId, templateName, variables } = await req.json();

    // Fetch recipient profile
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("email, full_name, tenant_id")
      .eq("id", recipientId)
      .single();

    if (profileError || !profile || !profile.email) {
      throw new Error("Recipient not found or missing email");
    }

    let html = "";
    let subject = "";

    // Render appropriate React Email template
    switch (templateName) {
      case "principal_transfer_approved":
        html = await renderAsync(
          React.createElement(PrincipalTransferEmail, {
            recipientName: variables.recipient_name || profile.full_name,
            schoolName: variables.school_name,
            isPromotion: true,
            dashboardUrl: `${Deno.env.get("SUPABASE_URL")}/dashboard`,
          })
        );
        subject = `You are now Principal of ${variables.school_name}`;
        break;

      case "principal_transfer_demoted":
        html = await renderAsync(
          React.createElement(PrincipalTransferEmail, {
            recipientName: variables.recipient_name || profile.full_name,
            schoolName: variables.school_name,
            newPrincipalEmail: variables.new_principal_email,
            isPromotion: false,
            dashboardUrl: `${Deno.env.get("SUPABASE_URL")}/dashboard`,
          })
        );
        subject = "Principal Role Transfer Notification";
        break;

      case "grades_released_email":
        html = await renderAsync(
          React.createElement(GradesReleasedEmail, {
            parentName: profile.full_name,
            studentName: variables.student_name,
            assessmentName: variables.assessment_name,
            assessmentDate: variables.assessment_date,
            totalMarks: variables.total_marks,
            schoolName: variables.school_name,
            portalUrl: `${Deno.env.get("SUPABASE_URL")}/parent-portal`,
          })
        );
        subject = `Grades Released: ${variables.assessment_name}`;
        break;

      case "invoice_overdue_reminder":
        html = await renderAsync(
          React.createElement(InvoiceOverdueEmail, {
            parentName: profile.full_name,
            studentName: variables.student_name,
            invoiceNumber: variables.invoice_number,
            daysOverdue: variables.days_overdue,
            balance: variables.balance,
            dueDate: variables.due_date,
            schoolName: variables.school_name,
            paymentUrl: `${Deno.env.get("SUPABASE_URL")}/fees`,
          })
        );
        subject = `Payment Reminder - Invoice ${variables.invoice_number}`;
        break;

      default:
        // Fallback to template-based email
        const { data: template } = await supabase
          .from("notification_templates")
          .select("subject, body")
          .eq("tenant_id", profile.tenant_id)
          .eq("name", templateName)
          .eq("channel", "email")
          .single();

        if (template) {
          subject = template.subject;
          html = template.body;
          // Replace variables
          if (variables) {
            Object.keys(variables).forEach((key) => {
              html = html.replace(new RegExp(`{{${key}}}`, "g"), variables[key]);
              subject = subject.replace(new RegExp(`{{${key}}}`, "g"), variables[key]);
            });
          }
        } else {
          throw new Error("Template not found");
        }
    }

    // Send email via Resend
    const { data: emailData, error: emailError } = await resend.emails.send({
      from: "SchoolHub <onboarding@resend.dev>",
      to: [profile.email],
      subject,
      html,
    });

    if (emailError) {
      throw emailError;
    }

    // Log notification
    await supabase.from("notifications").insert({
      tenant_id: profile.tenant_id,
      recipient_id: recipientId,
      channel: "email",
      subject,
      body: html,
      status: "sent",
      metadata: { email_id: emailData?.id },
    });

    console.log(`Email sent to ${profile.email}: ${subject}`);

    return new Response(
      JSON.stringify({ success: true, email_id: emailData?.id }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error sending email:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

async function sendEmailViaResend(to: string, subject: string, html: string) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from: "SchoolHub <notifications@schoolhub.app>",
      to: [to],
      subject,
      html,
    }),
  });

  return await response.json();
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { recipientId, templateName, variables } = await req.json();

    // Fetch recipient profile
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("email, full_name, tenant_id")
      .eq("id", recipientId)
      .single();

    if (profileError || !profile) {
      throw new Error("Recipient not found");
    }

    // Fetch template if provided
    let subject = "";
    let body = "";
    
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
      error: emailResponse.error?.message,
      metadata: emailResponse,
    });

    console.log(`Email sent to ${profile.email}: ${status}`);

    return new Response(
      JSON.stringify({ success: !emailResponse.error, result: emailResponse }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error sending email:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
