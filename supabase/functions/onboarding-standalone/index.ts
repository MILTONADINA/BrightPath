// Edge Function: Standalone School Onboarding
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { createStandaloneOnboardingClients } from "./clients.ts";
import { buildOnboardingProfileUpdate } from "./profile-payload.ts";
import { rollbackStandaloneOnboarding } from "./rollback.ts";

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
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ??
      Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const { authClient, serviceClient: supabase } =
      createStandaloneOnboardingClients(
        createClient,
        supabaseUrl,
        supabaseAnonKey,
        supabaseServiceKey,
        authHeader,
      );

    // Get authenticated user
    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser();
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

    // Create tenant (school). slug and country_code are NOT NULL with no DB
    // default, so they MUST be supplied or the insert 500s. slug is UNIQUE, so
    // append a random suffix to avoid P2002 collisions across same-named schools.
    const slug = `${school_name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40)}-${crypto.randomUUID().slice(0, 8)}`;
    const { data: tenant, error: tenantError } = await supabase
      .from("tenants")
      .insert({
        name: school_name,
        type: "standalone",
        slug,
        country_code: country.toUpperCase().slice(0, 2),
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
      .update(buildOnboardingProfileUpdate(tenant.id, admin_name, admin_email))
      .eq("id", user.id);

    if (profileError) {
      await rollbackStandaloneOnboarding(supabase, {
        tenantId: tenant.id,
        userId: user.id,
        resetProfile: false,
      });
      throw new Error(`Failed to update profile: ${profileError.message}`);
    }

    // Create user role. R74: supabase-js RESOLVES with {error} (never throws) on
    // an RLS/constraint/transient failure — an UNCHECKED insert silently returned
    // success:true, leaving the account STRANDED (tenant+profile committed, zero
    // roles) and the re-onboard guard (existingProfile.tenant_id set) then blocked
    // every retry. Check the result and roll back the committed tenant + profile
    // so the user can re-onboard (mirrors accept-invitation's roleError rollback).
    const { error: roleError } = await supabase.from("user_roles").insert({
      user_id: user.id,
      tenant_id: tenant.id,
      role: "admin",
    });
    if (roleError) {
      await rollbackStandaloneOnboarding(supabase, {
        tenantId: tenant.id,
        userId: user.id,
        resetProfile: true,
      });
      throw new Error(`Failed to assign admin role: ${roleError.message}`);
    }

    // Initialize default settings. tenant_settings has (setting_category NOT NULL,
    // settings JSONB NOT NULL) — one row per category, no session_settings column.
    const { error: settingsError } = await supabase.from("tenant_settings").insert([
      { tenant_id: tenant.id, setting_category: "session", settings: { timeout_minutes: 60 } },
      {
        tenant_id: tenant.id,
        setting_category: "notification",
        settings: { email_enabled: true, sms_enabled: true },
      },
    ]);
    if (settingsError) {
      console.error("Failed to create default tenant settings:", settingsError.message);
    }

    // If plan specified, record it. tenant_plans has expires_at (not trial_ends_at).
    if (plan_id) {
      const { error: planError } = await supabase.from("tenant_plans").insert({
        tenant_id: tenant.id,
        plan_id,
        status: "trial",
        expires_at: new Date(
          Date.now() + 14 * 24 * 60 * 60 * 1000
        ).toISOString(), // 14 day trial
      });
      if (planError) {
        console.error("Failed to record tenant plan:", planError.message);
      }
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
