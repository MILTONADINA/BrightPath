import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isDisabledProfileStatus } from "./profile-access.ts";

export function createSupabaseClient(serviceRole = false) {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const key = serviceRole
    ? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    : Deno.env.get("SUPABASE_ANON_KEY")!;
  return createClient(supabaseUrl, key);
}

export type CallerTenant =
  | { userId: string; tenantId: string }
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

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ??
    Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userErr } = await authClient.auth.getUser();
  if (userErr || !userData?.user) {
    return { error: "Invalid or expired token", status: 401 };
  }

  // Resolve the tenant via service role (RLS-exempt) from the caller's profile.
  const service = createClient(
    supabaseUrl,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  const { data: profile, error: profileError } = await service
    .from("profiles")
    .select("tenant_id, status")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (profileError) {
    return { error: "Unable to verify account status", status: 503 };
  }
  if (isDisabledProfileStatus(profile?.status)) {
    return { error: "Account is not active", status: 401 };
  }
  if (!profile?.tenant_id) {
    return { error: "No tenant for user", status: 403 };
  }
  return { userId: userData.user.id, tenantId: profile.tenant_id as string };
}
