// Shared scaffolding for the provider connection-test entrypoint tests
// (test-email-connection, test-mpesa-connection): drives the REAL exported
// handler against a stubbed network.
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import type { ConnectionTestRateLimiter } from "../connection-test-rate-limit.ts";
import {
  countResponse,
  type FetchResponder,
  installFetchStub,
  json,
  type RecordedRequest,
} from "./supabase-fetch-stub.ts";

export const SUPABASE_URL = "https://stub.supabase.test";
export const ANON_KEY = "anon-key-for-tests";
export const SERVICE_KEY = "service-role-key-for-tests";
export const USER_TOKEN = "user-jwt-for-tests";

export function configureSupabaseEnv(): void {
  Deno.env.set("SUPABASE_URL", SUPABASE_URL);
  Deno.env.set("SUPABASE_ANON_KEY", ANON_KEY);
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", SERVICE_KEY);
}

/**
 * Bind a connection-test handler (the entrypoints export them and only call
 * `serve()` under `import.meta.main`) with a rate limiter that admits every
 * call, so a test observes the handler's own decision path. The limiter itself
 * is proven in connection-test-guards_test.ts (INV-SEC-041).
 */
export function bindHandler(
  handle: (
    req: Request,
    rateLimit?: ConnectionTestRateLimiter,
  ) => Promise<Response>,
) {
  return {
    handler: (req: Request): Promise<Response> =>
      handle(req, () => Promise.resolve(null)),
  };
}

export interface Scenario {
  /** Auth user returned for USER_TOKEN; null answers 401. */
  user?: { id: string } | null;
  /**
   * user_roles count; "error" answers a PostgREST failure and "null" a 200
   * with no content-range (supabase-js reports count === null).
   */
  roleCount?: number | "error" | "null";
  /**
   * Rows the tenant-wide user_roles read (non-HEAD select of `role`) returns
   * for the caller's own tenant; "error" answers a PostgREST failure.
   */
  tenantRoles?: string[] | "error";
  /** The caller's profiles row; default is an active profile in tenant-1. */
  profile?: Record<string, unknown> | null;
  /** The caller's tenants row; default is an active tenant. */
  tenant?: Record<string, unknown> | null;
  /** Answers every non-Supabase host. */
  provider?: FetchResponder;
}

/**
 * Pin the platform-admin lookup: it must target the verified caller and only
 * the platform roles. Dropping either filter would let any role (or anyone's
 * role) authorize the platform-credential probe.
 */
export function assertPlatformAdminLookup(
  requests: RecordedRequest[],
  userId: string,
): void {
  const lookups = requests.filter((r) =>
    r.url.startsWith(`${SUPABASE_URL}/rest/v1/user_roles`) &&
    r.method === "HEAD"
  );
  assertEquals(lookups.length, 1, "exactly one user_roles lookup");
  const params = new URL(lookups[0].url).searchParams;
  assertEquals(params.get("user_id"), `eq.${userId}`);
  assertEquals(params.get("role"), "in.(platform_admin,super_admin)");
}

export function isSupabase(request: RecordedRequest): boolean {
  return request.url.startsWith(SUPABASE_URL);
}

export function startScenario(scenario: Scenario) {
  const stub = installFetchStub((request) => {
    if (request.url.startsWith(`${SUPABASE_URL}/auth/v1/user`)) {
      return scenario.user
        ? json({ id: scenario.user.id, aud: "authenticated" })
        : json({ message: "invalid JWT" }, 401);
    }
    if (request.url.startsWith(`${SUPABASE_URL}/rest/v1/profiles`)) {
      const profile = scenario.profile === undefined
        ? { tenant_id: "tenant-1", status: "active", archived_at: null }
        : scenario.profile;
      return json(profile ? [profile] : []);
    }
    if (request.url.startsWith(`${SUPABASE_URL}/rest/v1/tenants`)) {
      const tenant = scenario.tenant === undefined
        ? { status: "active", is_active: true }
        : scenario.tenant;
      return json(tenant ? [tenant] : []);
    }
    if (
      request.url.startsWith(`${SUPABASE_URL}/rest/v1/user_roles`) &&
      request.method !== "HEAD"
    ) {
      return scenario.tenantRoles === "error"
        ? json({ message: "db down" }, 500)
        : json((scenario.tenantRoles ?? []).map((role) => ({ role })));
    }
    if (request.url.startsWith(`${SUPABASE_URL}/rest/v1/user_roles`)) {
      if (scenario.roleCount === "null") {
        return new Response(null, { status: 200 });
      }
      return scenario.roleCount === "error"
        ? json({ message: "db down" }, 500)
        : countResponse(scenario.roleCount ?? 0);
    }
    if (isSupabase(request)) {
      return json(
        { message: `unexpected ${request.method} ${request.url}` },
        500,
      );
    }
    if (!scenario.provider) {
      throw new Error(`unexpected provider request ${request.url}`);
    }
    return scenario.provider(request);
  });
  return {
    ...stub,
    providerRequests: () => stub.requests.filter((r) => !isSupabase(r)),
    /** Anything other than a read against Supabase is a write. */
    supabaseWrites: () =>
      stub.requests.filter((r) =>
        isSupabase(r) && !["GET", "HEAD"].includes(r.method)
      ),
  };
}

export function request(
  headers: Record<string, string> = {},
  body?: unknown,
  method = "POST",
): Request {
  return new Request("https://stub.supabase.test/fn", {
    method,
    headers,
    body: method === "OPTIONS" || method === "GET"
      ? undefined
      : typeof body === "string"
      ? body
      : JSON.stringify(body ?? {}),
  });
}
