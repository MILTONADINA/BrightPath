// Edge Function: Compute Usage Snapshot
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";
import { computeAndPersistUsageSnapshot } from "./usage-snapshot.ts";
import { hasTenantWideUsageAccess } from "./usage-authz.ts";

import { corsHeaders } from "../_shared/cors.ts";

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    // Derive the tenant from the authenticated JWT — never from the body.
    const caller = await resolveCallerTenant(req);
    if ("error" in caller) {
      return new Response(JSON.stringify({ error: caller.error }), {
        status: caller.status,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }
    const tenantId = caller.tenantId;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // INV-TRUTH-002: the plan limits returned to the caller must be the
    // TENANT'S OWN stored limits. `tenants.max_students` / `tenants.max_staff`
    // are the real columns (baseline migration.sql:6741-6742, DEFAULT 100 / 20);
    // the response used to hard-code 1000 / 100, so a default tenant was told it
    // could hold ten times the students it is actually provisioned for.
    const { data: tenant, error: tenantError } = await supabase
      .from("tenants")
      .select("timezone, max_students, max_staff")
      .eq("id", tenantId)
      .single();
    if (tenantError || !tenant?.timezone) {
      throw tenantError ?? new Error("Tenant timezone not found");
    }

    // Writing a tenant_usage_snapshots row is an admin/finance/platform billing
    // operation (this uses the RLS-bypassing service-role key). Without a role
    // gate, any authenticated tenant member could loop this endpoint and insert
    // unbounded duplicate usage snapshots, polluting the metering series that
    // drives subscription limits/billing. Fail closed unless the caller holds a
    // billing/admin role in this tenant (roles live in user_roles, never the body).
    //
    // INV-TENANCY-002 (F1152): `organization_id` is now selected ALONGSIDE the
    // role and the gate demands a TENANT-WIDE row. The old `.select("role")`
    // read the capability without its scope, so a principal/bursar provisioned
    // for school A alone passed — and this endpoint counts every school in the
    // tenant and upserts the single tenant-wide billing snapshot, which has no
    // organization column to narrow it to (schema.prisma:6980
    // tenant_usage_snapshots = tenant_id + snapshot_date only).
    const { data: callerRoles, error: rolesError } = await supabase
      .from("user_roles")
      .select("role, organization_id")
      .eq("user_id", caller.userId)
      .eq("tenant_id", tenantId);
    if (rolesError) {
      throw new Error(`Usage role lookup failed: ${rolesError.message}`);
    }
    if (!hasTenantWideUsageAccess(callerRoles)) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    const snapshot = await computeAndPersistUsageSnapshot(
      tenantId,
      {
        countStudents: async () => {
          const { count, error } = await supabase
            .from("students")
            .select("*", { count: "exact", head: true })
            .eq("tenant_id", tenantId)
            .in("current_status", ["active", "enrolled"])
            .is("deleted_at", null);
          return { count, error };
        },
        countStaff: async () => {
          const { count, error } = await supabase
            .from("staff")
            .select("*", { count: "exact", head: true })
            .eq("tenant_id", tenantId)
            .neq("employment_status", "terminated")
            .is("deleted_at", null);
          return { count, error };
        },
        countUsers: async () => {
          const { count, error } = await supabase
            .from("profiles")
            .select("*", { count: "exact", head: true })
            .eq("tenant_id", tenantId);
          return { count, error };
        },
        persist: async (row) => {
          const { data, error } = await supabase
            .from("tenant_usage_snapshots")
            .upsert(row, { onConflict: "tenant_id,snapshot_date" })
            .select("id")
            .maybeSingle();
          return { id: data?.id ?? null, error };
        },
      },
      new Date(),
      tenant.timezone,
      {
        max_students: numericLimit(tenant.max_students),
        max_staff: numericLimit(tenant.max_staff),
      },
    );

    return new Response(JSON.stringify({ success: true, snapshot }), {
      status: 200,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    console.error("Usage snapshot error:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to compute snapshot",
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  }
});

/**
 * `tenants.max_students` / `max_staff` are NULLABLE integers (`Int?`). A null is
 * "no limit recorded", which must stay null rather than becoming a fabricated
 * number (INV-TRUTH-001: an absent figure MUST NOT be rendered as data).
 */
function numericLimit(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
