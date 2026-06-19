// Edge Function: Standalone School Onboarding
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";

interface OnboardingRequest {
  school_name: string;
  school_type:
    | "primary"
    | "secondary"
    | "mixed"
    | "nursery"
    | "tvet"
    | "university";
  country: string;
  curriculum?: string;
  admin_email: string;
  admin_name: string;
  plan_id?: string;
  phone?: string;
  address?: string;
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
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: authHeader } },
    });

    // Get authenticated user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const body: OnboardingRequest = await req.json();
    const {
      school_name,
      school_type,
      country,
      curriculum,
      admin_email,
      admin_name,
      plan_id,
      phone,
      address,
    } = body;

    if (!school_name || !school_type || !country || !admin_email) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Re-onboard guard (mirrors onboarding-group's tenant_id pre-check): this
    // self-service flow overwrites the caller's profile/tenant/role, so a second
    // run would silently re-tenant an already-onboarded user (and orphan their
    // first tenant). Reject if the caller already has a tenant OR has completed
    // onboarding, BEFORE creating a new tenant / mutating identity.
    const { data: existingProfile } = await supabase
      .from("profiles")
      .select("tenant_id, onboarding_complete")
      .eq("id", user.id)
      .maybeSingle();
    const { data: existingRoles } = await supabase
      .from("user_roles")
      .select("id")
      .eq("user_id", user.id)
      .limit(1);
    if (
      existingProfile?.tenant_id ||
      existingProfile?.onboarding_complete ||
      (existingRoles && existingRoles.length > 0)
    ) {
      return new Response(
        JSON.stringify({ error: "User is already onboarded" }),
        {
          status: 409,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Create tenant (school)
    const { data: tenant, error: tenantError } = await supabase
      .from("tenants")
      .insert({
        name: school_name,
        type: "standalone",
        settings: {
          school_type,
          country,
          curriculum: curriculum || getDefaultCurriculum(country),
          phone,
          address,
        },
        is_active: true,
      })
      .select()
      .single();

    if (tenantError) {
      throw new Error(`Failed to create school: ${tenantError.message}`);
    }

    // Update user profile as admin
    const { error: profileError } = await supabase
      .from("profiles")
      .update({
        tenant_id: tenant.id,
        role: "admin",
        first_name: admin_name.split(" ")[0],
        last_name: admin_name.split(" ").slice(1).join(" ") || "",
        email: admin_email,
        is_active: true,
        // Stamp the dedicated flag so the re-onboard guard above is honored even
        // if a future flow clears tenant_id (mirrors onboarding-group).
        onboarding_complete: true,
      })
      .eq("id", user.id);

    if (profileError) {
      // Rollback tenant creation
      await supabase.from("tenants").delete().eq("id", tenant.id);
      throw new Error(`Failed to update profile: ${profileError.message}`);
    }

    // Create user role
    await supabase.from("user_roles").insert({
      user_id: user.id,
      tenant_id: tenant.id,
      role: "admin",
    });

    // Initialize default settings
    await supabase.from("tenant_settings").insert({
      tenant_id: tenant.id,
      session_settings: { timeout_minutes: 60 },
      notification_settings: { email_enabled: true, sms_enabled: true },
    });

    // If plan specified, create subscription
    if (plan_id) {
      await supabase.from("tenant_plans").insert({
        tenant_id: tenant.id,
        plan_id,
        status: "trial",
        trial_ends_at: new Date(
          Date.now() + 14 * 24 * 60 * 60 * 1000
        ).toISOString(), // 14 day trial
      });
    }

    return new Response(
      JSON.stringify({
        success: true,
        tenant_id: tenant.id,
        message: "School created successfully",
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Onboarding error:", error);
    return new Response(
      JSON.stringify({ error: "Onboarding failed" }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});

function getDefaultCurriculum(country: string): string {
  const curriculumMap: Record<string, string> = {
    KE: "CBC",
    UG: "UNEB",
    TZ: "NECTA",
    RW: "REB",
    NG: "WAEC",
    GH: "WAEC",
    ZA: "CAPS",
    FR: "French",
    default: "International",
  };
  return curriculumMap[country.toUpperCase()] || curriculumMap.default;
}
