// Edge Function: Send Payment Reminder
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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

interface ReminderRequest {
  invoice_id: string;
  channel?: "sms" | "email" | "whatsapp";
  custom_message?: string;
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
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // --- Verify JWT and extract user's tenant_id ---
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        {
          status: 401,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    const { data: userProfile } = await supabase
      .from('profiles')
      .select('tenant_id')
      .eq('id', user.id)
      .single();

    const userTenantId = userProfile?.tenant_id;
    if (!userTenantId) {
      return new Response(
        JSON.stringify({ error: "User has no tenant association" }),
        {
          status: 403,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    const body: ReminderRequest = await req.json();
    const { invoice_id, channel = "sms", custom_message } = body;

    if (!invoice_id) {
      return new Response(JSON.stringify({ error: "Missing invoice_id" }), {
        status: 400,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Get invoice with student and parent info
    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .select(
        `
        *,
        student:students(
          first_name,
          last_name,
          profile:profiles(email, phone)
        )
      `
      )
      .eq("id", invoice_id)
      .single();

    if (invoiceError || !invoice) {
      return new Response(JSON.stringify({ error: "Invoice not found" }), {
        status: 404,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // --- Tenant verification: ensure user's tenant matches the invoice's tenant ---
    if (invoice.tenant_id !== userTenantId) {
      console.warn(
        '[Send Reminder] Tenant mismatch — user tenant:',
        userTenantId,
        'invoice tenant:',
        invoice.tenant_id,
        'user:',
        user.id
      );
      return new Response(JSON.stringify({ error: "Invoice not found" }), {
        status: 404,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const studentName = `${invoice.student?.first_name || ""} ${
      invoice.student?.last_name || ""
    }`.trim();
    const message =
      custom_message ||
      `Dear Parent, this is a reminder that ${studentName}'s school fee of KES ${invoice.balance_due?.toLocaleString()} is due on ${new Date(
        invoice.due_date
      ).toLocaleDateString()}. Please make payment at your earliest convenience.`;

    let result;

    if (channel === "sms") {
      const phone = invoice.student?.profile?.phone;
      if (!phone) {
        return new Response(
          JSON.stringify({ error: "No phone number available" }),
          {
            status: 400,
            headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
          }
        );
      }

      result = await supabase.functions.invoke("send-sms", {
        body: { phone_number: phone, message },
      });
    } else if (channel === "email") {
      const email = invoice.student?.profile?.email;
      if (!email) {
        return new Response(JSON.stringify({ error: "No email available" }), {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        });
      }

      result = await supabase.functions.invoke("send-email", {
        body: {
          to: email,
          subject: "School Fee Reminder",
          text: message,
        },
      });
    } else if (channel === "whatsapp") {
      const phone = invoice.student?.profile?.phone;
      if (!phone) {
        return new Response(
          JSON.stringify({ error: "No phone number available" }),
          {
            status: 400,
            headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
          }
        );
      }

      result = await supabase.functions.invoke("send-whatsapp", {
        body: { phone_number: phone, message },
      });
    }

    // Log the reminder
    await supabase
      .from("fee_reminder_logs")
      .insert({
        tenant_id: invoice.tenant_id,
        invoice_id: invoice.id,
        student_id: invoice.student_id,
        channel,
        status: result?.error ? "failed" : "sent",
        message: message.substring(0, 500),
        created_at: new Date().toISOString(),
      })
      .catch(() => {});

    return new Response(
      JSON.stringify({
        success: !result?.error,
        channel,
        message: result?.error
          ? "Failed to send reminder"
          : "Reminder sent successfully",
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Send reminder error:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to send reminder",
      }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
