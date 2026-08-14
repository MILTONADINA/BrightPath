// Edge Function: GDPR Export Data
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { collectGdprExportData } from "./export-data.ts";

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
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    // Every resolved Supabase read error aborts the export. Collection reads
    // use stable range pages so PostgREST max_rows cannot silently truncate a
    // long-lived user's retained data.
    const exportData = await collectGdprExportData(
      user,
      {
        loadProfile: () =>
          supabase
            .from("profiles")
            .select()
            .eq("id", user.id)
            .maybeSingle(),
        loadRoles: (from, to) =>
          supabase
            .from("user_roles")
            .select()
            .eq("user_id", user.id)
            .order("id", { ascending: true })
            .range(from, to),
        // Notifications use recipient_id (FK -> public_users.id), not user_id.
        loadNotifications: (from, to) =>
          supabase
            .from("notifications")
            .select()
            .eq("recipient_id", user.id)
            .order("id", { ascending: true })
            .range(from, to),
        loadSessions: (from, to) =>
          supabase
            .from("user_sessions")
            .select()
            .eq("user_id", user.id)
            .order("id", { ascending: true })
            .range(from, to),
      },
      new Date().toISOString(),
    );

    return new Response(JSON.stringify({ success: true, data: exportData }), {
      status: 200,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    console.error("GDPR export error:", error);
    return new Response(
      JSON.stringify({ error: "Export failed" }),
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
