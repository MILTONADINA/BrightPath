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
    // use immutable UUID keysets so concurrent deletes cannot shift a later
    // live row behind an offset, and PostgREST max_rows cannot truncate it.
    const exportData = await collectGdprExportData(
      user,
      {
        loadProfile: () =>
          supabase
            .from("profiles")
            .select()
            .eq("id", user.id)
            .maybeSingle(),
        loadRoles: (afterId, limit) => {
          let query = supabase
            .from("user_roles")
            .select()
            .eq("user_id", user.id)
            .order("id", { ascending: true })
            .limit(limit);
          if (afterId !== null) query = query.gt("id", afterId);
          return query;
        },
        // Notifications use recipient_id (FK -> public_users.id), not user_id.
        loadNotifications: (afterId, limit) => {
          let query = supabase
            .from("notifications")
            .select()
            .eq("recipient_id", user.id)
            .order("id", { ascending: true })
            .limit(limit);
          if (afterId !== null) query = query.gt("id", afterId);
          return query;
        },
        loadSessions: (afterId, limit) => {
          let query = supabase
            .from("user_sessions")
            .select()
            .eq("user_id", user.id)
            .order("id", { ascending: true })
            .limit(limit);
          if (afterId !== null) query = query.gt("id", afterId);
          return query;
        },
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
