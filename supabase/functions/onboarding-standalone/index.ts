// Edge Function: Standalone School Onboarding
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = [
  "https://app.brightpath.school",
  "https://brightpath.school",
  "http://localhost:8080",
  "http://localhost:3000",
];

const corsHeaders = (origin?: string | null) => {
  const allowed =
    origin && ALLOWED_ORIGINS.some((o) => origin.startsWith(o))
      ? origin
      : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-idempotency-key",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS, PUT, DELETE, PATCH",
  };
};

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
      JSON.stringify({ error: "Onboarding failed", details: error.message }),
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
