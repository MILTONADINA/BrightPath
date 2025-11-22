/**
 * GDPR Data Deletion Endpoint
 * Allows users to request deletion of their personal data
 * Requires admin approval for data integrity
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";
import { getCorsHeaders } from "../_shared/cors.ts";

const AUDIT_ACTIONS = {
  GDPR_REQUEST: "gdpr_request",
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

    const { reason } = await req.json();

    // Get profile (explicit columns for security)
    const { data: profile } = await supabaseClient
      .from("profiles")
      .select(`
        id,
        tenant_id,
        school_id,
        full_name,
        email
      `)
      .eq("id", user.id)
      .single();

    if (!profile) {
      return new Response(
        JSON.stringify({ error: "Profile not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create deletion request (requires admin approval)
    const { error: requestError } = await supabaseClient
      .from("data_deletion_requests")
      .insert({
        user_id: user.id,
        tenant_id: profile.tenant_id,
        reason: reason || "User requested data deletion",
        status: "pending",
        requested_at: new Date().toISOString(),
      });

    if (requestError) {
      throw requestError;
    }

    // Log the deletion request
    await logAuditEvent(supabaseClient, {
      tenantId: profile.tenant_id,
      userId: user.id,
      action: AUDIT_ACTIONS.GDPR_REQUEST,
      entityType: "deletion_request",
      entityId: user.id,
      metadata: { reason },
      ipAddress: req.headers.get("x-forwarded-for") || "unknown",
      userAgent: req.headers.get("user-agent") || "unknown",
    });

    return new Response(
      JSON.stringify({
        success: true,
        message:
          "Your data deletion request has been submitted. An administrator will review it within 30 days as required by GDPR.",
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
          "Cache-Control": "no-store, no-cache, must-revalidate, private",
          "Pragma": "no-cache",
          "Expires": "0",
        },
      }
    );
  } catch (error) {
    console.error("Deletion request error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
