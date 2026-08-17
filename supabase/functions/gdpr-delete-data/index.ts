// Edge Function: GDPR Delete Data — SELF-SERVICE right to erasure.
//
// SCOPE CONTRACT (F1167). This endpoint erases ONLY the authenticated caller's
// own account: it records one gdpr_requests row for `user.id` and archives that
// one profile. Tenant-wide erasure ("delete every record for this school") is a
// different, server-authoritative workflow — the canonical NestJS
// POST /settings/data-privacy/deletion-request controller, which atomically
// writes the tenant-scoped system_settings request plus its audit_logs row.
// Before this contract existed, a caller asking for tenant-wide deletion was
// silently downgraded to a self-erasure and answered 200/{success:true}, so an
// operator was told the tenant request had been submitted while the tenant
// workflow had no request to process. A tenant-wide ask is now REJECTED (400)
// and points at the canonical route; it is never recorded as a self-erasure.
//
// The portal's admin "Delete All Tenant Data" control (GDPRTools.tsx) still
// invokes this function with no scope, so it still gets a SELF erasure — that
// control must be removed or re-pointed at the canonical tenant route. This
// function can only refuse to lie about a scope it cannot honour.
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";

/** The only erasure scope this endpoint can honour. */
export const SELF_ERASURE_SCOPE = "self";

/** The canonical tenant-wide erasure workflow, named in the rejection. */
export const TENANT_ERASURE_ROUTE =
  "POST /settings/data-privacy/deletion-request";

/**
 * profiles.status value that actually revokes access.
 *
 * The backend SupabaseStrategy rejects only ['suspended','archived','disabled']
 * (supabase.strategy.ts:145) and the portal signs out on 'archived'
 * (useProfileManager.ts:151). 'inactive' — which this function used to write —
 * is in NEITHER list, so the caller's existing JWT and user_roles stayed fully
 * usable while the response claimed the account had been deactivated. The staff
 * offboarding helper documents the same invariant verbatim: "'inactive' is NOT a
 * disabled status — using it would leave login working."
 */
export const ERASURE_PROFILE_STATUS = "archived";

const RECORD_FAILED =
  "Could not record your deletion request. Please try again or contact support.";

type ClientFactory = (
  url: string,
  key: string,
  options?: Record<string, unknown>,
  // deno-lint-ignore no-explicit-any
) => any;

export type GdprDeleteDependencies = {
  getEnv?: (name: string) => string | undefined;
  createSupabaseClient?: ClientFactory;
};

function jsonResponse(
  body: unknown,
  status: number,
  origin: string | null,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json" },
  });
}

/**
 * Resolve the requested erasure scope.
 *
 * Returns "self" for an absent scope (the long-standing self-service contract
 * the live /settings/privacy caller relies on) and null for ANYTHING this
 * endpoint cannot honour — a tenant-wide ask, or an unrecognised value. Never
 * silently coerce an unhonourable scope to "self".
 */
export function resolveErasureScope(
  body: Record<string, unknown>,
): string | null {
  if (body.tenantWide === true || body.tenant_wide === true) return null;
  const raw = body.scope ?? body.erasureScope;
  if (raw === undefined || raw === null) return SELF_ERASURE_SCOPE;
  if (typeof raw !== "string") return null;
  return raw.trim().toLowerCase() === SELF_ERASURE_SCOPE
    ? SELF_ERASURE_SCOPE
    : null;
}

export async function handleGdprDeleteData(
  req: Request,
  dependencies: GdprDeleteDependencies = {},
): Promise<Response> {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(origin) });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse({ error: "Missing authorization" }, 401, origin);
    }

    const body = ((await req.json()) ?? {}) as Record<string, unknown>;
    if (!body.confirmDelete) {
      return jsonResponse({ error: "Deletion not confirmed" }, 400, origin);
    }

    // F1167: refuse a scope this endpoint cannot perform instead of quietly
    // downgrading it to a self-erasure and reporting success.
    const scope = resolveErasureScope(body);
    if (scope === null) {
      return jsonResponse(
        {
          error:
            "This endpoint erases only your own account. Tenant-wide data " +
            `deletion must be requested through the canonical tenant ` +
            `workflow (${TENANT_ERASURE_ROUTE}).`,
        },
        400,
        origin,
      );
    }

    const reason = typeof body.reason === "string" ? body.reason : null;

    const getEnv = dependencies.getEnv ?? Deno.env.get.bind(Deno.env);
    const supabaseUrl = getEnv("SUPABASE_URL");
    const supabaseServiceKey = getEnv("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !supabaseServiceKey) {
      console.error("GDPR delete: Supabase credentials are not configured");
      return jsonResponse({ error: RECORD_FAILED }, 500, origin);
    }

    const makeClient = dependencies.createSupabaseClient ?? createClient;
    const supabase = makeClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: authData, error: authError } = await supabase.auth.getUser();
    const user = authData?.user ?? null;
    if (authError || !user) {
      return jsonResponse({ error: "Unauthorized" }, 401, origin);
    }

    // Resolve the caller's tenant so the request log is tenant-scoped. The
    // edge client carries the caller's JWT, so RLS confines this read to their
    // own profile row. tenant_id may be null for a first owner pre-tenant.
    const { data: profile, error: profileFetchError } = await supabase
      .from("profiles")
      .select("tenant_id")
      .eq("id", user.id)
      .single();

    if (profileFetchError) {
      console.error("GDPR delete: profile lookup failed:", profileFetchError);
      return jsonResponse({ error: RECORD_FAILED }, 500, origin);
    }

    // FAIL-CLOSED (R9-21): this is a legally-mandated right-to-erasure path, so
    // we must NOT report success unless the request was durably recorded. The
    // client is built with the caller's own JWT (RLS-enforced), so a rejected
    // write returns { error } silently instead of throwing — we therefore check
    // every { error } and surface a 5xx (which fires the portal's onError) when
    // any step fails. A swallowed failure would falsely tell the user their data
    // will be deleted while no record exists for the 30-day batch job to act on.
    // Log deletion request — the ONLY durable artifact the 30-day batch erasure
    // keys on. This MUST precede the profile archive: otherwise a transient
    // insert failure leaves the user archived with no compliance audit record
    // proving that erasure was requested.
    const { error: requestError } = await supabase
      .from("gdpr_requests")
      .insert({
        user_id: user.id,
        tenant_id: profile?.tenant_id ?? null,
        request_type: "delete",
        status: "pending",
        reason,
      });

    if (requestError) {
      console.error("GDPR delete: gdpr_requests insert failed:", requestError);
      return jsonResponse({ error: RECORD_FAILED }, 500, origin);
    }

    // Revoke access now (GDPR allows 30 days to complete the erasure itself).
    // ERASURE_PROFILE_STATUS is the authoritative gate: SupabaseStrategy 401s
    // every authenticated backend request for an archived profile, and the
    // portal signs the session out on the same value.
    const { error: profileError } = await supabase
      .from("profiles")
      .update({
        status: ERASURE_PROFILE_STATUS,
        archived_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    if (profileError) {
      console.error("GDPR delete: profiles update failed:", profileError);
      return jsonResponse({ error: RECORD_FAILED }, 500, origin);
    }

    // Terminate every live session for this account. The archive above already
    // makes the current bearer token 401 at the API boundary; a global logout
    // additionally revokes the refresh tokens so a cached session cannot mint a
    // fresh one. Needs a service-role client WITHOUT the caller-header override
    // (the admin logout endpoint is not reachable with the caller's own key).
    //
    // Best-effort but NEVER swallowed — same shape as the staff-offboarding ban:
    // failing here leaves refresh tokens alive (still 401ing on the archived
    // profile), which must not undo an erasure request that already committed.
    await revokeAllSessions(
      makeClient(supabaseUrl, supabaseServiceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      }),
      authHeader,
      user.id,
    );

    return jsonResponse(
      {
        success: true,
        scope: SELF_ERASURE_SCOPE,
        message:
          "Deletion request received. Your data will be deleted within 30 days.",
      },
      200,
      origin,
    );
  } catch (error) {
    console.error("GDPR delete error:", error);
    return jsonResponse({ error: "Deletion request failed" }, 500, origin);
  }
}

/** Bearer token of the verified caller, used for the global logout. */
export function bearerToken(authHeader: string): string {
  return authHeader.replace(/^Bearer\s+/i, "").trim();
}

async function revokeAllSessions(
  // deno-lint-ignore no-explicit-any
  adminClient: any,
  authHeader: string,
  userId: string,
): Promise<void> {
  try {
    // supabase-js resolves with { error }; it does not throw.
    const result = await adminClient.auth.admin.signOut(
      bearerToken(authHeader),
      "global",
    );
    if (result?.error) {
      console.error(
        `GDPR delete: failed to revoke sessions for ${userId}:`,
        result.error,
      );
    }
  } catch (error) {
    console.error(
      `GDPR delete: failed to revoke sessions for ${userId}:`,
      error instanceof Error ? error.message : String(error),
    );
  }
}

if (import.meta.main) {
  serve(handleGdprDeleteData);
}
