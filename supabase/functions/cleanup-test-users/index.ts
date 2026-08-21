// Edge Function: Cleanup Test Users
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";
import { hasCleanupAdminRole } from "./authorization.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (Deno.env.get("ENVIRONMENT") !== "development") {
      return new Response(
        JSON.stringify({ error: "Cleanup is disabled outside development" }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const caller = await resolveCallerTenant(req);
    if ("error" in caller) {
      return new Response(JSON.stringify({ error: caller.error }), {
        status: caller.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const tenantId = caller.tenantId;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data: callerRoles, error: rolesError } = await supabase
      .from("user_roles")
      .select("role, organization_id")
      .eq("user_id", caller.userId)
      .eq("tenant_id", tenantId);
    if (rolesError) {
      throw new Error("Cleanup role lookup failed");
    }
    if (!hasCleanupAdminRole(callerRoles)) {
      console.warn(
        `Forbidden cleanup attempt: user=${caller.userId} tenant=${tenantId}`,
      );
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => ({}));
    if (body.confirm !== "DELETE_ALL") {
      return new Response(
        JSON.stringify({ error: "Cleanup confirmation required" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }
    const olderThanDays = Number(body.olderThanDays ?? 7);
    if (!Number.isFinite(olderThanDays) || olderThanDays < 0) {
      return new Response(JSON.stringify({ error: "Invalid olderThanDays" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const cutoffDate = new Date(
      Date.now() - olderThanDays * 24 * 60 * 60 * 1000,
    ).toISOString();

    // Delete test students
    const { count: studentsDeleted, error: studentsError } = await supabase
      .from("students")
      .delete({ count: "exact" })
      .eq("tenant_id", tenantId)
      .like("admission_number", "TEST%")
      .lt("created_at", cutoffDate);
    if (studentsError) {
      throw new Error("Test-student cleanup failed");
    }

    // Delete test subjects
    const { count: subjectsDeleted, error: subjectsError } = await supabase
      .from("subjects")
      .delete({ count: "exact" })
      .eq("tenant_id", tenantId)
      .like("code", "TST%")
      .lt("created_at", cutoffDate);
    if (subjectsError) {
      throw new Error("Test-subject cleanup failed");
    }

    return new Response(
      JSON.stringify({
        success: true,
        deleted: {
          students: studentsDeleted || 0,
          subjects: subjectsDeleted || 0,
        },
        cutoff_date: cutoffDate,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    console.error("Cleanup error:", error);
    return new Response(
      JSON.stringify({ error: "Cleanup failed" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
