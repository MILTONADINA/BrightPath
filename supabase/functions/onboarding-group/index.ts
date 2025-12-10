// Edge Function: School Group Onboarding
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface SchoolInfo {
  name: string;
  type: "primary" | "secondary" | "mixed" | "nursery";
  country: string;
  address?: string;
}

interface GroupOnboardingRequest {
  organization_name: string;
  owner_email: string;
  owner_name: string;
  schools: SchoolInfo[];
  plan_id?: string;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body: GroupOnboardingRequest = await req.json();
    const { organization_name, owner_email, owner_name, schools, plan_id } =
      body;

    if (!organization_name || !owner_email || !schools?.length) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Create organization (parent tenant)
    const { data: organization, error: orgError } = await supabase
      .from("tenants")
      .insert({
        name: organization_name,
        type: "organization",
        settings: { is_group: true },
        is_active: true,
      })
      .select()
      .single();

    if (orgError) {
      throw new Error(`Failed to create organization: ${orgError.message}`);
    }

    // Create schools as child tenants
    const createdSchools = [];
    for (const school of schools) {
      const { data: schoolTenant, error: schoolError } = await supabase
        .from("tenants")
        .insert({
          name: school.name,
          type: "school",
          parent_organization_id: organization.id,
          settings: {
            school_type: school.type,
            country: school.country,
            address: school.address,
          },
          is_active: true,
        })
        .select()
        .single();

      if (schoolError) {
        console.error(`Failed to create school ${school.name}:`, schoolError);
        continue;
      }

      // Initialize school settings
      await supabase.from("tenant_settings").insert({
        tenant_id: schoolTenant.id,
        session_settings: { timeout_minutes: 60 },
      });

      createdSchools.push(schoolTenant);
    }

    // Update owner profile
    await supabase
      .from("profiles")
      .update({
        tenant_id: organization.id,
        role: "owner",
        first_name: owner_name.split(" ")[0],
        last_name: owner_name.split(" ").slice(1).join(" ") || "",
        email: owner_email,
        is_active: true,
      })
      .eq("id", user.id);

    // Create owner role for organization
    await supabase.from("user_roles").insert({
      user_id: user.id,
      tenant_id: organization.id,
      role: "owner",
    });

    // Grant owner access to all schools
    for (const school of createdSchools) {
      await supabase.from("user_roles").insert({
        user_id: user.id,
        tenant_id: school.id,
        role: "owner",
      });
    }

    // Create subscription if plan specified
    if (plan_id) {
      await supabase.from("tenant_plans").insert({
        tenant_id: organization.id,
        plan_id,
        status: "trial",
        trial_ends_at: new Date(
          Date.now() + 14 * 24 * 60 * 60 * 1000
        ).toISOString(),
      });
    }

    return new Response(
      JSON.stringify({
        success: true,
        organization_id: organization.id,
        schools_created: createdSchools.map((s) => ({
          id: s.id,
          name: s.name,
        })),
        message: `Organization with ${createdSchools.length} schools created`,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Group onboarding error:", error);
    return new Response(
      JSON.stringify({ error: "Onboarding failed", details: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
