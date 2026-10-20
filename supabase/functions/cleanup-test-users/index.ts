// Edge Function: Cleanup Test Users
import { serve } from "../_shared/release-contained-serve.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";
import {
  corsHeaders as allowlistedCorsHeaders,
  handleCors,
} from "../_shared/cors.ts";
import { hasCleanupAdminRole } from "./authorization.ts";
import { isCleanupEnvironmentEnabled } from "./environment-guard.ts";

// 100 years: far beyond any retention window, well inside the Date range.
const MAX_OLDER_THAN_DAYS = 36500;

serve(async (req: Request) => {
  // A preflight carries no credentials and has no effect; answer it first, as
  // the sibling functions do, so a browser sees a normal CORS response instead
  // of an opaque failure. INV-SEC-037: origins come from the shared
  // exact-match allowlist, never "*".
  const preflight = handleCors(req);
  if (preflight) return preflight;
  const corsHeaders = allowlistedCorsHeaders(req.headers.get("origin"));

  // INV-SEC-037: fail closed before authentication, body parsing or any
  // database effect unless the explicit non-production flag is set. The
  // default (unset, unreadable or any other value) is refusal.
  if (!isCleanupEnvironmentEnabled()) {
    return new Response(
      JSON.stringify({ error: "Cleanup is disabled outside development" }),
      {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  try {
    const caller = await resolveCallerTenant(req);
    if ("error" in caller) {
      return new Response(JSON.stringify({ error: caller.error }), {
        status: caller.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const tenantId = caller.tenantId;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data: callerRoles, error: rolesError } = await supabase
      .from("user_roles")
      .select("role, organization_id")
      .eq("user_id", caller.userId)
      .eq("tenant_id", tenantId);
    if (rolesError) {
      throw new Error("Cleanup role lookup failed");
    }
    if (!hasCleanupAdminRole(callerRoles)) {
      console.warn(
        `Forbidden cleanup attempt: user=${caller.userId} tenant=${tenantId}`,
      );
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // A JSON null/array/string body is not an object: treat it like an empty
    // one so it earns the 400 confirmation error, never a TypeError 500.
    const parsed = await req.json().catch(() => null);
    const body: Record<string, unknown> =
      parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed
        : {};
    if (body.confirm !== "DELETE_ALL") {
      return new Response(
        JSON.stringify({ error: "Cleanup confirmation required" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }
    // Only an absent value takes the 7-day retention default. Number() would
    // turn "", false and [] into 0 (cutoff = now), silently dropping retention,
    // and accepts "0x10"/"1e3", so only a number or a plain decimal string is
    // accepted, capped so the cutoff is always a representable date (a larger
    // value would make toISOString() throw into a 500).
    const rawDays = body.olderThanDays ?? 7;
    const olderThanDays = typeof rawDays === "number"
      ? rawDays
      : typeof rawDays === "string" && /^\d+(\.\d+)?$/.test(rawDays.trim())
      ? Number(rawDays.trim())
      : NaN;
    if (
      !Number.isFinite(olderThanDays) || olderThanDays < 0 ||
      olderThanDays > MAX_OLDER_THAN_DAYS
    ) {
      return new Response(JSON.stringify({ error: "Invalid olderThanDays" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const cutoffDate = new Date(
      Date.now() - olderThanDays * 24 * 60 * 60 * 1000,
    ).toISOString();

    // Delete test students
    const { count: studentsDeleted, error: studentsError } = await supabase
      .from("students")
      .delete({ count: "exact" })
      .eq("tenant_id", tenantId)
      .like("admission_number", "TEST%")
      .lt("created_at", cutoffDate);
    if (studentsError) {
      throw new Error("Test-student cleanup failed");
    }

    // Delete test subjects
    const { count: subjectsDeleted, error: subjectsError } = await supabase
      .from("subjects")
      .delete({ count: "exact" })
      .eq("tenant_id", tenantId)
      .like("code", "TST%")
      .lt("created_at", cutoffDate);
    if (subjectsError) {
      throw new Error("Test-subject cleanup failed");
    }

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
      },
    );
  } catch (error) {
    console.error("Cleanup error:", error);
    return new Response(
      JSON.stringify({ error: "Cleanup failed" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
