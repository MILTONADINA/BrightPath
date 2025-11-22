/**
 * GDPR Data Export Endpoint
 * Allows users to export all their personal data
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";

const AUDIT_ACTIONS = {
  DATA_EXPORTED: "data_exported",
} as const;

interface AuditEvent {
  tenantId: string;
  userId: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

async function logAuditEvent<
  Database = any,
  SchemaName extends string & keyof Database = "public" extends keyof Database ? "public" : string & keyof Database,
  Schema extends Database[SchemaName] = Database[SchemaName]
>(supabaseClient: SupabaseClient<Database, SchemaName, Schema>, event: AuditEvent) {
  try {
    // Type assertion needed because audit_logs table may not be in all schema types
    const client = supabaseClient as any;
    await client.from("audit_logs").insert({
      tenant_id: event.tenantId,
      user_id: event.userId || null,
      action: event.action,
      entity_type: event.entityType,
      entity_id: event.entityId || null,
      metadata: event.metadata || {},
      ip_address: event.ipAddress || null,
      user_agent: event.userAgent || null,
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

    // Get profile (explicit columns for security)
    const { data: profile } = await supabaseClient
      .from("profiles")
      .select(`
        id,
        tenant_id,
        school_id,
        full_name,
        email,
        phone,
        avatar_url,
        date_of_birth,
        gender,
        address,
        created_at,
        updated_at
      `)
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

    // Check if user is a student (explicit columns for security)
    const { data: studentData } = await supabaseClient
      .from("students")
      .select(`
        id,
        profile_id,
        admission_number,
        admission_date,
        status,
        guardian_name,
        guardian_phone,
        guardian_email,
        guardian_relationship,
        medical_info,
        created_at,
        updated_at,
        enrollments(
          id,
          student_id,
          class_section_id,
          academic_year_id,
          enrollment_date,
          status,
          created_at
        ),
        grades(
          id,
          student_id,
          assessment_id,
          score,
          grade,
          remarks,
          submitted_at,
          verified_at,
          created_at
        ),
        attendance_records(
          id,
          student_id,
          session_id,
          status,
          marked_at,
          created_at
        )
      `)
      .eq("profile_id", user.id)
      .maybeSingle();

    if (studentData) {
      exportData.student = studentData;

      // Get student's invoices and payments (explicit columns)
      const { data: invoices } = await supabaseClient
        .from("invoices")
        .select(`
          id,
          invoice_number,
          student_id,
          term_id,
          total_amount,
          paid_amount,
          due_date,
          status,
          notes,
          created_by,
          created_at,
          updated_at,
          invoice_items(
            id,
            invoice_id,
            fee_profile_id,
            description,
            amount,
            created_at
          ),
          payments(
            id,
            payment_reference,
            invoice_id,
            amount,
            method,
            provider,
            transaction_ref,
            phone_number,
            status,
            paid_at,
            created_at,
            updated_at
          ),
          receipts(
            id,
            payment_id,
            receipt_number,
            issued_at,
            created_at
          )
        `)
        .eq("student_id", studentData.id);

      if (invoices) {
        exportData.financial = { invoices };
      }
    }

    // Get user roles (explicit columns)
    const { data: roles } = await supabaseClient
      .from("user_roles")
      .select(`
        id,
        user_id,
        role,
        school_id,
        tenant_id,
        assigned_at
      `)
      .eq("user_id", user.id);

    if (roles) {
      exportData.roles = roles;
    }

    // Get messages sent/received (explicit columns)
    const { data: messages } = await supabaseClient
      .from("messages")
      .select(`
        id,
        sender_id,
        recipient_id,
        subject,
        body,
        channel,
        status,
        sent_at,
        read_at,
        tenant_id
      `)
      .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`);

    if (messages) {
      exportData.messages = messages;
    }

    // Get activities (explicit columns)
    const { data: activities } = await supabaseClient
      .from("activities")
      .select(`
        id,
        user_id,
        action,
        entity_type,
        entity_id,
        metadata,
        ip_address,
        user_agent,
        created_at,
        tenant_id
      `)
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
