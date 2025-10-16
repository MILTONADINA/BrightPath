/**
 * GDPR Data Export Endpoint
 * Allows users to export all their personal data
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";

const AUDIT_ACTIONS = {
  DATA_EXPORTED: "data_exported",
} as const;

async function logAuditEvent(supabaseClient: any, event: any) {
  try {
    await supabaseClient.from("audit_logs").insert({
      tenant_id: event.tenantId,
      user_id: event.userId,
      action: event.action,
      entity_type: event.entityType,
      entity_id: event.entityId,
      metadata: event.metadata || {},
      ip_address: event.ipAddress,
      user_agent: event.userAgent,
    });
  } catch (error) {
    console.error("Failed to log audit event:", error);
  }
}

serve(async (req) => {
  const origin = req.headers.get('origin');
  const corsHeaders = getCorsHeaders(origin);
  
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );

    const {
      data: { user },
      error: userError,
    } = await supabaseClient.auth.getUser();

    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get profile
    const { data: profile } = await supabaseClient
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (!profile) {
      return new Response(
        JSON.stringify({ error: "Profile not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Collect all user data
    const exportData: Record<string, unknown> = {
      user: {
        id: user.id,
        email: user.email,
        created_at: user.created_at,
      },
      profile,
    };

    // Check if user is a student
    const { data: studentData } = await supabaseClient
      .from("students")
      .select("*, enrollments(*), grades(*), attendance_records(*)")
      .eq("profile_id", user.id)
      .maybeSingle();

    if (studentData) {
      exportData.student = studentData;

      // Get student's invoices and payments
      const { data: invoices } = await supabaseClient
        .from("invoices")
        .select("*, invoice_items(*), payments(*), receipts(*)")
        .eq("student_id", studentData.id);
      
      if (invoices) {
        exportData.financial = { invoices };
      }
    }

    // Get user roles
    const { data: roles } = await supabaseClient
      .from("user_roles")
      .select("*")
      .eq("user_id", user.id);

    if (roles) {
      exportData.roles = roles;
    }

    // Get messages sent/received
    const { data: messages } = await supabaseClient
      .from("messages")
      .select("*")
      .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`);

    if (messages) {
      exportData.messages = messages;
    }

    // Get activities
    const { data: activities } = await supabaseClient
      .from("activities")
      .select("*")
      .eq("user_id", user.id);

    if (activities) {
      exportData.activities = activities;
    }

    // Log the export
    await logAuditEvent(supabaseClient, {
      tenantId: profile.tenant_id,
      userId: user.id,
      action: AUDIT_ACTIONS.DATA_EXPORTED,
      entityType: "user",
      entityId: user.id,
      ipAddress: req.headers.get("x-forwarded-for") || "unknown",
      userAgent: req.headers.get("user-agent") || "unknown",
    });

    return new Response(JSON.stringify(exportData), {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        "Cache-Control": "no-store, no-cache, must-revalidate, private",
        "Content-Disposition": `attachment; filename="data-export-${user.id}.json"`,
        "Pragma": "no-cache",
        "Expires": "0",
      },
    });
  } catch (error) {
    console.error("Export error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
