// Edge Function: GDPR Delete Data — SELF-SERVICE right to erasure.
//
// SCOPE CONTRACT (F1167). This endpoint accepts a request ONLY for the
// authenticated caller's own account: it records one gdpr_requests row for
// `user.id` and archives that one profile. It does not erase stored data.
// Tenant-wide erasure ("delete every record for this school") is a different,
// server-authoritative workflow — the canonical NestJS
// POST /settings/data-privacy/deletion-request controller, which atomically
// writes the tenant-scoped system_settings request plus its audit_logs row.
// Before this contract existed, a caller asking for tenant-wide deletion was
// silently downgraded to a self-erasure and answered 200/{success:true}, so an
// operator was told the tenant request had been submitted while the tenant
// workflow had no request to process. A tenant-wide ask is now REJECTED (400)
// and points at the canonical route; it is never recorded as a self-erasure.
//
// The rejection above was UNREACHABLE from the product for one release: the
// portal's admin "Delete All Tenant Data" control (GDPRTools.tsx) invoked this
// function with NO scope, and an absent scope resolves to "self" — so the
// operator's tenant-wide ask was still silently narrowed to a self-erasure,
// answered 200, and (since ERASURE_PROFILE_STATUS = 'archived') locked the
// admin out of their own account instead of erasing tenant data. That control
// now calls the canonical tenant route directly and never reaches this
// function. Two things follow, and both are load-bearing:
//   1. An absent scope still means "self" — that is the contract the live
//      self-service caller (/settings/privacy "Delete my account") relies on,
//      and it sends no scope. Requiring an explicit scope would 400 a
//      legitimate right-to-erasure request.
//   2. Because of (1), ANY tenant-scope signal must be recognised in EVERY
//      shape it can arrive in and refused — `tenantWide: "true"` and
//      `tenant_wide: 1` used to fall past a `=== true` check straight into
//      the "self" default, reintroducing the same silent narrowing from a
//      non-JS caller. See resolveErasureScope.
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

/** Body keys that can only ever mean "erase beyond my own account". */
const TENANT_WIDE_FLAG_KEYS = [
  "tenantwide",
  "alltenants",
  "alltenantdata",
  "wholetenant",
  "organizationwide",
];

/** Body keys that carry an explicit erasure scope. */
const SCOPE_KEYS = ["scope", "erasurescope", "deletionscope", "requestscope"];

/** Case/separator-insensitive key match, so tenant_wide === tenantWide. */
function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z]/g, "");
}

/**
 * True only for a value that unambiguously says "no". Everything else — `true`,
 * `1`, `"true"`, `"yes"`, an object — counts as asserting the flag, because a
 * `=== true` check let `tenantWide: "true"` from a non-JS caller fall through
 * to the "self" default and be silently narrowed.
 */
function isExplicitlyFalse(value: unknown): boolean {
  if (value === false || value === 0 || value === null || value === undefined) {
    return true;
  }
  if (typeof value !== "string") return false;
  return ["", "false", "0", "no", "off"].includes(value.trim().toLowerCase());
}

/**
 * Resolve the requested erasure scope.
 *
 * Returns "self" ONLY when the body asks for nothing this endpoint cannot do:
 * no tenant-wide flag asserted in any shape, and every explicit scope key that
 * is present says exactly "self". Returns null for anything else — a tenant-wide
 * ask, an unrecognised scope, or a body that asks for both at once
 * (`{scope:"self", erasureScope:"tenant"}`), which the previous `??` chain
 * resolved to "self" and honoured.
 *
 * An absent scope means "self": the live /settings/privacy "Delete my account"
 * caller sends none, and rejecting it would break a legitimate right-to-erasure
 * request. A caller-supplied `tenant_id` is deliberately NOT a rejection signal
 * — it is ignored, and the tenant is always read from the caller's own profile
 * row (see the request log below), which is the isolation that actually matters.
 */
export function resolveErasureScope(
  body: Record<string, unknown>,
): string | null {
  for (const [key, value] of Object.entries(body)) {
    const normalized = normalizeKey(key);
    if (TENANT_WIDE_FLAG_KEYS.includes(normalized)) {
      if (!isExplicitlyFalse(value)) return null;
      continue;
    }
    if (!SCOPE_KEYS.includes(normalized)) continue;
    if (value === undefined || value === null) continue;
    if (typeof value !== "string") return null;
    if (value.trim().toLowerCase() !== SELF_ERASURE_SCOPE) return null;
  }
  return SELF_ERASURE_SCOPE;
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
    const authClient = makeClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const serviceClient = makeClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: authData, error: authError } = await authClient.auth
      .getUser();
    const user = authData?.user ?? null;
    if (authError || !user) {
      return jsonResponse({ error: "Unauthorized" }, 401, origin);
    }

    // Resolve the caller's tenant so the request log is tenant-scoped. The
    // service client has no caller-header override. Every data mutation below
    // is bound to the immutable id returned by getUser(), so the function keeps
    // its self-only contract without requiring direct profiles/GDPR grants.
    // tenant_id may be null for a first owner pre-tenant.
    const { data: profile, error: profileFetchError } = await serviceClient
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
    // supabase-js returns { error } instead of throwing — we therefore check
    // every result and surface a 5xx (which fires the portal's onError) when
    // any step fails. A swallowed failure would falsely tell the user the
    // request was recorded when no durable request exists.
    // Log the deletion request — the only durable request artifact. No deployed
    // consumer currently processes pending rows automatically. This MUST precede
    // the profile archive: otherwise a transient
    // insert failure leaves the user archived with no compliance audit record
    // proving that erasure was requested.
    const { error: requestError } = await serviceClient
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

    // Revoke access now. ERASURE_PROFILE_STATUS is the authoritative gate:
    // SupabaseStrategy 401s
    // every authenticated backend request for an archived profile, and the
    // portal signs the session out on the same value.
    const { error: profileError } = await serviceClient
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
      serviceClient,
      authHeader,
      user.id,
    );

    // INV-TRUTH-003: report only the durable request and archived profile above;
    // no consumer exists, so a timed or automatic-erasure promise would be false.
    return jsonResponse(
      {
        success: true,
        scope: SELF_ERASURE_SCOPE,
        message:
          "Erasure request recorded. Your account has been deactivated. No automatic data erasure is currently scheduled; contact support to arrange completion.",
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
