// Edge Function: Get Network Usage
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = [
  "https://bright-path-ten.vercel.app",
  "https://marketing-plum-sigma.vercel.app",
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

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // F-015: VERIFY the JWT (header presence is not authentication) and require
    // PLATFORM_ADMIN — these are network-wide (cross-tenant) aggregates. Use the
    // caller's token to resolve the user, then the service role ONLY after authz.
    const authClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await authClient.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { count: isPlatformAdmin } = await supabase
      .from("user_roles")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userData.user.id)
      .eq("role", "platform_admin");
    if (!isPlatformAdmin) {
      return new Response(JSON.stringify({ error: "Forbidden: platform admin only" }), {
        status: 403,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const { period = "month" } = await req.json().catch(() => ({}));

    // Get tenant count and usage stats (network-wide — authorized above)
    const { count: tenantCount } = await supabase
      .from("tenants")
      .select("*", { count: "exact", head: true });
    const { count: userCount } = await supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("is_active", true);
    const { count: studentCount } = await supabase
      .from("students")
      .select("*", { count: "exact", head: true });

    // Real counts only. api_calls/storage/bandwidth come from a metering source
    // that is not wired yet — report null (honest) rather than fabricated
    // Math.random() values (which were indistinguishable from real metrics).
    const usage = {
      tenants: tenantCount || 0,
      active_users: userCount || 0,
      students: studentCount || 0,
      api_calls: null,
      storage_gb: null,
      bandwidth_gb: null,
      period,
    };

    return new Response(JSON.stringify({ success: true, usage }), {
      status: 200,
      headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Network usage error:", error);
    return new Response(
      JSON.stringify({ error: "Failed to get usage" }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
