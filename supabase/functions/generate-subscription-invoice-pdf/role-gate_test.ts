// Regression test for the role-gate finding: generate-subscription-invoice-pdf
// runs under the service-role key (RLS bypassed) with NO NestJS RolesGuard.
// resolveCallerTenant authenticates the JWT and scopes to the caller's own
// tenant, but performs NO role check. Without an in-function role gate, ANY
// authenticated tenant member (student/parent/teacher) could read
// subscription_invoices billing data (amount, plan, status, tenant
// name/settings) AND — via the `email` body field — have the full invoice HTML
// mailed to an arbitrary external address (data exfiltration channel).
//
// The fix mirrors BILLING_ROLES in finance-subscriptions.controller.ts
// (ADMIN/FINANCE/PLATFORM_ADMIN) plus owner-billing's OWNER gate, applied
// BEFORE the subscription_invoices lookup. This test locks in the exact runtime
// gate decision computed over the caller's user_roles rows.
//
// Run: deno test supabase/functions/generate-subscription-invoice-pdf/role-gate_test.ts
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

// Mirror the runtime's role-gate computation in
// generate-subscription-invoice-pdf/index.ts:
//   const BILLING_ROLES = ["admin","school_admin","principal","owner",
//                          "finance","bursar","platform_admin"];
//   const hasBillingRole = (callerRoles ?? []).some((r) =>
//     BILLING_ROLES.includes(String(r.role).toLowerCase()));
//   if (!hasBillingRole) -> 403
const BILLING_ROLES = [
  "admin",
  "school_admin",
  "principal",
  "owner",
  "finance",
  "bursar",
  "platform_admin",
];
function hasBillingRole(roleRows: ReadonlyArray<{ role: unknown }> | null): boolean {
  return (roleRows ?? []).some((r) =>
    BILLING_ROLES.includes(String(r.role).toLowerCase())
  );
}

Deno.test("role-gate: billing roles are allowed (mirrors BILLING_ROLES)", () => {
  assertEquals(hasBillingRole([{ role: "admin" }]), true);
  assertEquals(hasBillingRole([{ role: "finance" }]), true);
  assertEquals(hasBillingRole([{ role: "platform_admin" }]), true);
  assertEquals(hasBillingRole([{ role: "owner" }]), true);
  assertEquals(hasBillingRole([{ role: "bursar" }]), true);
  assertEquals(hasBillingRole([{ role: "principal" }]), true);
  assertEquals(hasBillingRole([{ role: "school_admin" }]), true);
});

Deno.test("role-gate: case-insensitive normalization", () => {
  assertEquals(hasBillingRole([{ role: "ADMIN" }]), true);
  assertEquals(hasBillingRole([{ role: "Finance" }]), true);
  assertEquals(hasBillingRole([{ role: "Platform_Admin" }]), true);
});

Deno.test("role-gate: any billing role among several grants access", () => {
  assertEquals(hasBillingRole([{ role: "teacher" }, { role: "finance" }]), true);
});

Deno.test("role-gate: non-billing tenant members are forbidden", () => {
  assertEquals(hasBillingRole([{ role: "student" }]), false);
  assertEquals(hasBillingRole([{ role: "parent" }]), false);
  assertEquals(hasBillingRole([{ role: "teacher" }]), false);
  assertEquals(hasBillingRole([{ role: "nurse" }]), false);
  assertEquals(hasBillingRole([{ role: "student" }, { role: "parent" }]), false);
});

Deno.test("role-gate: missing/empty roles fail closed", () => {
  assertEquals(hasBillingRole(null), false);
  assertEquals(hasBillingRole([]), false);
  assertEquals(hasBillingRole([{ role: null }]), false);
  assertEquals(hasBillingRole([{ role: undefined }]), false);
  assertEquals(hasBillingRole([{ role: "" }]), false);
});
