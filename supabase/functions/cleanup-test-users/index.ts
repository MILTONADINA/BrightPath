// Edge Function: Cleanup Test Users
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Hard guard: this function must only run in development.
    if (Deno.env.get("ENVIRONMENT") !== "development") {
      throw new Error("cleanup-test-users is disabled outside of development environments.");
    }

    // Block in production
    const environment = Deno.env.get("ENVIRONMENT") || "development";
    if (environment === "production") {
      return new Response(
        JSON.stringify({ error: "Not allowed in production" }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { tenantId, olderThanDays = 7 } = await req.json();

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const cutoffDate = new Date(
      Date.now() - olderThanDays * 24 * 60 * 60 * 1000
    ).toISOString();

    // Delete test students
    const { count: studentsDeleted } = await supabase
      .from("students")
      .delete({ count: "exact" })
      .like("admission_number", "TEST%")
      .lt("created_at", cutoffDate);

    // Delete test subjects
    const { count: subjectsDeleted } = await supabase
      .from("subjects")
      .delete({ count: "exact" })
      .like("code", "TST%")
      .lt("created_at", cutoffDate);

    return new Response(
      JSON.stringify({
        success: true,
        deleted: {
          students: studentsDeleted || 0,
          subjects: subjectsDeleted || 0,
        },
        cutoff_date: cutoffDate,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Cleanup error:", error);
    return new Response(
      JSON.stringify({ error: "Cleanup failed", details: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
