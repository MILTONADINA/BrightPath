// Edge Function: Compute Usage Snapshot
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";

import { corsHeaders } from "../_shared/cors.ts";

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    // Derive the tenant from the authenticated JWT — never from the body.
    const caller = await resolveCallerTenant(req);
    if ("error" in caller) {
      return new Response(JSON.stringify({ error: caller.error }), {
        status: caller.status,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }
    const tenantId = caller.tenantId;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Writing a tenant_usage_snapshots row is an admin/finance/platform billing
    // operation (this uses the RLS-bypassing service-role key). Without a role
    // gate, any authenticated tenant member could loop this endpoint and insert
    // unbounded duplicate usage snapshots, polluting the metering series that
    // drives subscription limits/billing. Fail closed unless the caller holds a
    // billing/admin role in this tenant (roles live in user_roles, never the body).
    const USAGE_ADMIN_ROLES = [
      "admin",
      "school_admin",
      "principal",
      "owner",
      "finance",
      "bursar",
      "platform_admin",
    ];
    const { data: callerRoles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", caller.userId)
      .eq("tenant_id", tenantId);
    if (!callerRoles?.some((r) => USAGE_ADMIN_ROLES.includes(r.role))) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Get counts for the tenant
    const { count: students } = await supabase
      .from("students")
      .select("*", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .is("deleted_at", null);
    const { count: staff } = await supabase
      .from("staff")
      .select("*", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .is("deleted_at", null);
    const { count: users } = await supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("tenant_id", tenantId);

    const snapshot = {
      tenant_id: tenantId,
      students: students || 0,
      staff: staff || 0,
      users: users || 0,
      computed_at: new Date().toISOString(),
      limits: {
        max_students: 1000,
        max_staff: 100,
        max_storage_gb: 50,
      },
    };

    // Persist the snapshot to the real time-series table (best-effort — ignore
    // failures). Column shape must match public.tenant_usage_snapshots; the
    // richer `snapshot` object (users/limits) is returned to the caller only.
    //
    // R67: idempotent per (tenant_id, snapshot_date). A bare insert on every
    // call meant a double-click / retry / poll produced duplicate same-day rows;
    // billing-usage-history (take:6, "one row per snapshot_date") then showed
    // short/duplicated history. Update the day's row in place if it exists, else
    // insert one. (The ux_tenant_usage_snapshots_tenant_day unique index makes
    // this fully atomic once its migration is applied.)
    try {
      const snapshotDate = new Date().toISOString().slice(0, 10);
      const { data: existing } = await supabase
        .from("tenant_usage_snapshots")
        .select("id")
        .eq("tenant_id", tenantId)
        .eq("snapshot_date", snapshotDate)
        .maybeSingle();
      if (existing?.id) {
        await supabase
          .from("tenant_usage_snapshots")
          .update({
            active_students: students || 0,
            active_staff: staff || 0,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existing.id);
      } else {
        await supabase.from("tenant_usage_snapshots").insert({
          tenant_id: tenantId,
          snapshot_date: snapshotDate,
          active_students: students || 0,
          active_staff: staff || 0,
        });
      }
    } catch {
      // ignore
    }

    return new Response(JSON.stringify({ success: true, snapshot }), {
      status: 200,
      headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Usage snapshot error:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to compute snapshot",
      }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
