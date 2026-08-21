import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { corsHeaders, handleCors } from "../_shared/cors.ts";
import { createSupabaseClient } from "../_shared/supabase-client.ts";

serve(async (req) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  try {
    const supabase = createSupabaseClient(true);

    const checks = {
      database: await checkDatabase(supabase),
      storage: await checkStorage(supabase),
      timestamp: new Date().toISOString(),
      version: "1.0.0",
    };

    const healthy = Object.values(checks).every((c) =>
      typeof c === "object" ? c.status === "ok" : true
    );

    return new Response(
      JSON.stringify({
        status: healthy ? "healthy" : "degraded",
        checks,
      }),
      {
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
        status: healthy ? 200 : 503,
      },
    );
  } catch (error) {
    return new Response(
      JSON.stringify({
        status: "error",
        error: "Internal server error",
      }),
      {
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
        status: 500,
      },
    );
  }
});

async function checkDatabase(supabase: any) {
  try {
    const start = Date.now();
    const { error } = await supabase
      .from("tenants")
      .select("*", { count: "exact", head: true });

    const latency = Date.now() - start;

    return {
      status: error ? "error" : "ok",
      latency: `${latency}ms`,
    };
  } catch (_e) {
    return {
      status: "error",
    };
  }
}

async function checkStorage(supabase: any) {
  try {
    const { data, error } = await supabase.storage.listBuckets();
    return {
      status: error ? "error" : "ok",
      buckets: data?.length || 0,
    };
  } catch (_e) {
    return {
      status: "error",
    };
  }
}
