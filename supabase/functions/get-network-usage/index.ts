import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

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
        headers: { ...corsHeaders, "Content-Type": "application/json" },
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
        const { data: entitlements } = await supabaseClient
          .from("get_tenant_entitlements_v2")
          .select("*")
          .eq("p_tenant_id", tenant_id);

        const studentQuota = entitlements?.find(e => e.feature_key === "students")?.limit_value || 0;
        const staffQuota = entitlements?.find(e => e.feature_key === "staff")?.limit_value || 0;

        return {
          school_id: school.id,
          school_name: school.name,
          students_count: studentsCount || 0,
          staff_count: staffCount || 0,
          plan_tier: "Professional", // TODO: Get from tenant subscription
          quota_students: studentQuota,
          quota_staff: staffQuota,
        };
      })
    );

    return new Response(JSON.stringify(usageData), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error in get-network-usage:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
