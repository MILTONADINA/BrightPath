/**
 * Health check endpoint for uptime monitoring
 * No authentication required
 *
 * Returns:
 * - status: "ok" | "degraded" | "down"
 * - timestamp: ISO timestamp
 * - service: Service name
 * - version: Service version (if available)
 * - checks: Individual service health checks
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { withCors } from "../_shared/cors-guard.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(withCors(async (req) => {
  const startTime = Date.now();
  const checks: Record<string, { status: string; responseTime?: number; error?: string }> = {};
  let overallStatus = "ok";

  // Check database connectivity
  // Gracefully handle missing credentials (e.g., in CI/test environments)
  try {
    const dbStartTime = Date.now();
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

    if (supabaseUrl && supabaseKey) {
      try {
        const supabase = createClient(supabaseUrl, supabaseKey);
        const { error } = await supabase.from("tenants").select("id").limit(1);
        const dbResponseTime = Date.now() - dbStartTime;

        if (error) {
          checks.database = { status: "degraded", responseTime: dbResponseTime, error: error.message };
          overallStatus = "degraded";
        } else {
          checks.database = { status: "ok", responseTime: dbResponseTime };
        }
      } catch (dbError) {
        // Database connection failed but service is still running
        checks.database = {
          status: "degraded",
          error: dbError instanceof Error ? dbError.message : String(dbError)
        };
        overallStatus = "degraded";
      }
    } else {
      // Missing credentials - service can still run (e.g., in test environments)
      checks.database = { status: "degraded", error: "Database credentials not configured" };
      overallStatus = "degraded";
    }
  } catch (error) {
    // Unexpected error - mark as degraded but don't fail completely
    checks.database = { status: "degraded", error: error instanceof Error ? error.message : String(error) };
    overallStatus = "degraded";
  }

  const totalResponseTime = Date.now() - startTime;

  const health = {
    status: overallStatus,
    timestamp: new Date().toISOString(),
    service: "africa-hub",
    version: Deno.env.get("APP_VERSION") || "unknown",
    responseTime: totalResponseTime,
    checks,
  };

  const statusCode = overallStatus === "ok" ? 200 : overallStatus === "degraded" ? 200 : 503;

  return new Response(JSON.stringify(health), {
    status: statusCode,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store, max-age=0",
    },
  });
}));
