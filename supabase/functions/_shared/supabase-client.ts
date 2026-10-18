import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { validateEdgePrincipal } from "./edge-principal.ts";

export function createSupabaseClient(serviceRole = false) {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const key = serviceRole
    ? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    : Deno.env.get("SUPABASE_ANON_KEY")!;
  return createClient(supabaseUrl, key);
}

export type CallerTenant =
  | { userId: string; tenantId: string; email?: string }
  | { error: string; status: number };

/**
 * Validate the caller's JWT (Authorization header) and resolve the tenant they
 * actually belong to from their profile.
 *
 * SECURITY: a service-role edge function must NEVER trust a tenant id from the
 * request body — a header-presence-only check + body tenantId is a cross-tenant
 * IDOR (any authenticated user could read/write any tenant's data). Always
 * derive the tenant from the authenticated identity. Returns
 * { userId, tenantId } on success, or { error, status } to short-circuit.
 */
export async function resolveCallerTenant(req: Request): Promise<CallerTenant> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return { error: "Missing authorization", status: 401 };

  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) return { error: "Missing authorization", status: 401 };

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ??
    Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const service = createClient(
    supabaseUrl,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const principal = await validateEdgePrincipal({
    token,
    getUser: () => authClient.auth.getUser(),
    fetchProfile: async (userId) =>
      await service
        .from("profiles")
        .select("tenant_id, status")
        .eq("id", userId)
        .maybeSingle(),
    fetchTenant: async (tenantId) =>
      await service
        .from("tenants")
        .select("status, is_active")
        .eq("id", tenantId)
        .maybeSingle(),
    fetchSessions: async (userId, sessionTokens) =>
      await service
        .from("user_sessions")
        .select("session_token, is_active, ended_at")
        .eq("user_id", userId)
        .in("session_token", sessionTokens),
  });
  return principal.ok
    ? {
      userId: principal.userId,
      tenantId: principal.tenantId,
      ...(principal.email ? { email: principal.email } : {}),
    }
    : { error: principal.error, status: principal.status };
}
