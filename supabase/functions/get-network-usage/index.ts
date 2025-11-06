import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";
import { withCors } from "../_shared/cors-guard.ts";

serve(withCors(async (req) => {

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      {
        global: {
          headers: { Authorization: req.headers.get("Authorization")! },
        },
      }
    );

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const { tenant_id } = await req.json();

    // Get all schools in the tenant
    const { data: schools, error: schoolsError } = await supabaseClient
      .from("schools")
      .select("id, name, tenant_id")
      .eq("tenant_id", tenant_id);

    if (schoolsError) throw schoolsError;

    // For each school, get counts and plan info
    const usageData = await Promise.all(
      (schools || []).map(async (school) => {
        const { count: studentsCount } = await supabaseClient
          .from("students")
          .select("*", { count: "exact", head: true })
          .in("profile_id", (
            await supabaseClient
              .from("profiles")
              .select("id")
              .eq("school_id", school.id)
          ).data?.map(p => p.id) || []);

        const { count: staffCount } = await supabaseClient
          .from("staff")
          .select("*", { count: "exact", head: true })
          .in("profile_id", (
            await supabaseClient
              .from("profiles")
              .select("id")
              .eq("school_id", school.id)
          ).data?.map(p => p.id) || []);

        // Get plan entitlements
        const { data: entitlements } = await supabaseClient.rpc(
          "get_tenant_entitlements_v2",
          { p_tenant_id: tenant_id }
        );

        const studentQuota = entitlements?.find((e: { feature_key: string; limit_value: number | null }) => e.feature_key === "max_students" || e.feature_key === "students")?.limit_value || 0;
        const staffQuota = entitlements?.find((e: { feature_key: string; limit_value: number | null }) => e.feature_key === "max_staff" || e.feature_key === "staff")?.limit_value || 0;

        // Get plan tier from subscription
        const { data: subscription } = await supabaseClient
          .from("tenant_subscription")
          .select(`
            plan_id,
            plan_catalog!inner(
              tier_name
            )
          `)
          .eq("tenant_id", tenant_id)
          .eq("status", "active")
          .maybeSingle();

        const planTier = (subscription?.plan_catalog as { tier_name?: string } | null)?.tier_name || "Free";

        return {
          school_id: school.id,
          school_name: school.name,
          students_count: studentsCount || 0,
          staff_count: staffCount || 0,
          plan_tier: planTier,
          quota_students: studentQuota,
          quota_staff: staffQuota,
        };
      })
    );

    return new Response(JSON.stringify(usageData), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error in get-network-usage:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}));
