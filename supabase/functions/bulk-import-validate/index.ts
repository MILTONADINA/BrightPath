// Edge Function: Bulk Import Validate
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";

import { bulkImportRowLimit } from "../_shared/batch-limits.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { normalizeImportEnvelope } from "../_shared/import-contract.ts";
import { validateImportRows } from "../_shared/import-row-validation.ts";
import {
  createSupabaseClient,
  resolveCallerTenant,
} from "../_shared/supabase-client.ts";
import { calendarDayInTimeZone } from "../_shared/tenant-calendar.ts";
import {
  listImportOrganizationOptions,
  readRequestedOrganizationId,
  resolveImportOrganization,
} from "../bulk-import-execute/organization-scope.ts";
import { buildValidationResult } from "./validation-result.ts";

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  const headers = {
    ...corsHeaders(req.headers.get("origin")),
    "Content-Type": "application/json",
  };
  try {
    // Validation is read-only, but it is still a direct authenticated boundary:
    // account lock, local session revocation, tenant lifecycle, and Auth outage
    // classification must match the writers it fronts.
    const caller = await resolveCallerTenant(req);
    if ("error" in caller) {
      return new Response(JSON.stringify({ error: caller.error }), {
        status: caller.status,
        headers,
      });
    }

    const service = createSupabaseClient(true);
    const { data: tenant, error: tenantError } = await service
      .from("tenants")
      .select("timezone")
      .eq("id", caller.tenantId)
      .maybeSingle();
    if (tenantError || !tenant) {
      return new Response(
        JSON.stringify({ error: "Unable to resolve tenant calendar" }),
        { status: 503, headers },
      );
    }
    const tenantCalendarDay = calendarDayInTimeZone(
      new Date(),
      tenant.timezone || "UTC",
    );

    const body = (await req.json()) as Record<string, unknown>;
    const { data: callerRoles, error: callerRolesError } = await service
      .from("user_roles")
      .select("role, organization_id")
      .eq("user_id", caller.userId)
      .eq("tenant_id", caller.tenantId);
    if (callerRolesError) {
      return new Response(
        JSON.stringify({ error: "Unable to verify user permissions" }),
        { status: 503, headers },
      );
    }

    if (body.mode === "organizations") {
      const organizationOptions = await listImportOrganizationOptions(service, {
        tenantId: caller.tenantId,
        callerRoles: callerRoles ?? [],
      });
      return new Response(JSON.stringify(organizationOptions), {
        status: 200,
        headers,
      });
    }

    const { data, type, options, contractError } = normalizeImportEnvelope(
      body,
    );
    if (contractError) {
      return new Response(JSON.stringify({ error: contractError }), {
        status: 400,
        headers,
      });
    }
    if (!type || data.length === 0) {
      return new Response(
        JSON.stringify({
          error: "Missing required fields: rows (array), entityType",
        }),
        { status: 400, headers },
      );
    }
    const rowLimit = bulkImportRowLimit(type);
    if (data.length > rowLimit) {
      return new Response(
        JSON.stringify({
          error:
            `Import exceeds the ${rowLimit}-row limit; split it into smaller files.`,
        }),
        { status: 400, headers },
      );
    }

    if (type === "students" || type === "staff") {
      const organization = await resolveImportOrganization(service, {
        tenantId: caller.tenantId,
        requestedOrganizationId: readRequestedOrganizationId(body),
        callerRoles: callerRoles ?? [],
      });
      if (!organization.ok) {
        return new Response(
          JSON.stringify({
            error: organization.error,
            ...(organization.code ? { code: organization.code } : {}),
          }),
          { status: organization.status, headers },
        );
      }
    }

    const validation = validateImportRows(type, data, tenantCalendarDay, {
      skipDuplicates: options.skip_duplicates,
    });
    return new Response(
      JSON.stringify(buildValidationResult({
        totalRows: data.length,
        ...validation,
      })),
      { status: 200, headers },
    );
  } catch (error) {
    console.error("Validation error:", error);
    return new Response(JSON.stringify({ error: "Validation failed" }), {
      status: 500,
      headers,
    });
  }
});
