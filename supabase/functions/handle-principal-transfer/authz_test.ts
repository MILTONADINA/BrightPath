// Regression test for R8-13: handle-principal-transfer MUST NOT let an
// authenticated user from any role / any tenant approve a principal transfer.
//
// Before the fix the only gate was `if (!user) return 401` and the request was
// loaded by id alone, so a tenant-A user could approve a known tenant-B
// requestId and hijack that tenant's principal seat. authorizeTransfer() now
// enforces (a) a privileged caller role and (b) caller tenant == request tenant.
//
// Run: deno test supabase/functions/handle-principal-transfer/authz_test.ts
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { authorizeTransfer } from "./authz.ts";

const TENANT_A = "11111111-1111-1111-1111-111111111111";
const TENANT_B = "22222222-2222-2222-2222-222222222222";

Deno.test("R8-13: owner in the request's tenant is authorized", () => {
  assertEquals(
    authorizeTransfer({ tenantId: TENANT_A, role: "owner" }, TENANT_A),
    { ok: true },
  );
});

Deno.test("R8-13: admin/principal/platform_admin are all authorized in-tenant", () => {
  for (const role of ["admin", "principal", "platform_admin", "OWNER", "Admin"]) {
    assertEquals(
      authorizeTransfer({ tenantId: TENANT_A, role }, TENANT_A).ok,
      true,
      `role ${role} should be authorized`,
    );
  }
});

Deno.test("R8-13: a non-privileged role (teacher) is FORBIDDEN even in-tenant", () => {
  const r = authorizeTransfer({ tenantId: TENANT_A, role: "teacher" }, TENANT_A);
  assertEquals(r, { ok: false, status: 403, error: "Forbidden: insufficient privileges" });
});

Deno.test("R8-13: a privileged caller from ANOTHER tenant is rejected (cross-tenant hijack)", () => {
  // The core of the finding: tenant-B owner approving a tenant-A request.
  const r = authorizeTransfer({ tenantId: TENANT_B, role: "owner" }, TENANT_A);
  assertEquals(r.ok, false);
  // 404 (not 403) so existence of the tenant-A request is not leaked.
  assertEquals((r as { status: number }).status, 404);
});

Deno.test("R8-13: missing tenant on the caller is forbidden", () => {
  assertEquals(
    authorizeTransfer({ tenantId: null, role: "owner" }, TENANT_A).ok,
    false,
  );
});

Deno.test("R8-13: missing role on the caller is forbidden", () => {
  assertEquals(
    authorizeTransfer({ tenantId: TENANT_A, role: null }, TENANT_A).ok,
    false,
  );
});

Deno.test("R8-13: a null request tenant never authorizes", () => {
  assertEquals(
    authorizeTransfer({ tenantId: TENANT_A, role: "owner" }, null).ok,
    false,
  );
});
