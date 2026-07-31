import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("group onboarding authenticates the JWT but performs authorized writes through service role", () => {
  assert(
    src.includes("SUPABASE_ANON_KEY") &&
      src.includes("SUPABASE_SERVICE_ROLE_KEY"),
    "the caller client must authenticate while a separate service client performs the RLS-blocked writes",
  );
  assert(
    src.includes("authorizeGroupOnboarding") &&
      /\.from\(["']user_roles["']\)/.test(src),
    "service-role writes require a tenant-scoped owner/org-admin role gate",
  );
  assert(
    src.includes("serviceClient") &&
      src.includes('.eq("tenant_id", context.tenantId)'),
    "every ownership read/update must remain explicitly tenant scoped when RLS is bypassed",
  );
});
