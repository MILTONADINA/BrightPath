// Edge Function: Get Network Usage
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { PLATFORM_ADMIN_ROLE_VALUES } from "../_shared/invitation-roles.ts";

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ??
      Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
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
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { count: isPlatformAdmin, error: platformAdminError } = await supabase
      .from("user_roles")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userData.user.id)
      .in("role", [...PLATFORM_ADMIN_ROLE_VALUES]);
    if (platformAdminError || isPlatformAdmin === null) {
      return new Response(
        JSON.stringify({ error: "Unable to verify platform role" }),
        {
          status: 503,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    if (!isPlatformAdmin) {
      return new Response(
        JSON.stringify({ error: "Forbidden: platform admin only" }),
        {
          status: 403,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const { period = "month" } = await req.json().catch(() => ({}));

    // Get tenant count and usage stats (network-wide — authorized above)
    const { count: tenantCount, error: tenantCountError } = await supabase
      .from("tenants")
      .select("*", { count: "exact", head: true });
    if (tenantCountError || tenantCount === null) {
      return new Response(
        JSON.stringify({ error: "Failed to count tenants" }),
        {
          status: 500,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    // profiles has no `is_active` column — it uses `status VARCHAR(50) DEFAULT
    // 'active'` plus a soft-delete `archived_at`. Filtering on the wrong column
    // (42703) made supabase-js return { count: null } → active_users always 0.
    const { count: userCount, error: userErr2 } = await supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("status", "active")
      .is("archived_at", null);
    if (userErr2 || userCount === null) {
      console.error("Network usage active_users query error:", userErr2);
      return new Response(
        JSON.stringify({ error: "Failed to count active users" }),
        {
          status: 500,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    const { count: studentCount, error: studentCountError } = await supabase
      .from("students")
      .select("*", { count: "exact", head: true })
      .is("deleted_at", null);
    if (studentCountError || studentCount === null) {
      return new Response(
        JSON.stringify({ error: "Failed to count students" }),
        {
          status: 500,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Real counts only. api_calls/storage/bandwidth come from a metering source
    // that is not wired yet — report null (honest) rather than fabricated
    // Math.random() values (which were indistinguishable from real metrics).
    const usage = {
      tenants: tenantCount,
      active_users: userCount,
      students: studentCount,
      api_calls: null,
      storage_gb: null,
      bandwidth_gb: null,
      period,
    };

    return new Response(JSON.stringify({ success: true, usage }), {
      status: 200,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    console.error("Network usage error:", error);
    return new Response(
      JSON.stringify({ error: "Failed to get usage" }),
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
