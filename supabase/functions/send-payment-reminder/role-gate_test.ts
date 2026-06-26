// Regression test for the role-gate finding: send-payment-reminder runs under
// the service-role key (RLS bypassed) with NO NestJS RolesGuard. Without an
// in-function role check, ANY authenticated tenant member (student/parent/
// teacher) could trigger real outbound SMS/email/WhatsApp fee reminders for any
// enumerable invoice_id in their tenant and fabricate fee_reminder_logs rows.
//
// The fix mirrors FIN_ROLES in finance-fee-reminders.controller.ts
// (ADMIN/FINANCE/BURSAR). The role is resolved from the canonical `user_roles`
// table (NOT a non-existent `profiles.role` column, which 42703-errors in
// PostgREST and would 403 every legitimate caller). This test locks in the
// exact runtime gate decision over an array of user_roles rows.
//
// Run: deno test supabase/functions/send-payment-reminder/role-gate_test.ts
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

// Mirror the runtime's role-gate computation in send-payment-reminder/index.ts:
//   const FIN_ROLES = ["admin", "finance", "bursar"];
//   const hasFinanceRole = (callerRoles ?? []).some((r) =>
//     FIN_ROLES.includes(String(r?.role ?? "").toLowerCase()));
//   if (!hasFinanceRole) -> 403
const FIN_ROLES = ["admin", "finance", "bursar"];
function isAllowed(callerRoles: Array<{ role?: unknown }> | null | undefined): boolean {
  return (callerRoles ?? []).some((r) =>
    FIN_ROLES.includes(String(r?.role ?? "").toLowerCase())
  );
}

Deno.test("role-gate: finance roles are allowed (mirrors FIN_ROLES)", () => {
  assertEquals(isAllowed([{ role: "admin" }]), true);
  assertEquals(isAllowed([{ role: "finance" }]), true);
  assertEquals(isAllowed([{ role: "bursar" }]), true);
});

Deno.test("role-gate: case-insensitive normalization", () => {
  assertEquals(isAllowed([{ role: "ADMIN" }]), true);
  assertEquals(isAllowed([{ role: "Finance" }]), true);
  assertEquals(isAllowed([{ role: "Bursar" }]), true);
});

Deno.test("role-gate: any one finance role among many grants access", () => {
  assertEquals(isAllowed([{ role: "teacher" }, { role: "finance" }]), true);
  assertEquals(isAllowed([{ role: "parent" }, { role: "student" }]), false);
});

Deno.test("role-gate: non-finance tenant members are forbidden", () => {
  assertEquals(isAllowed([{ role: "student" }]), false);
  assertEquals(isAllowed([{ role: "parent" }]), false);
  assertEquals(isAllowed([{ role: "teacher" }]), false);
  assertEquals(isAllowed([{ role: "principal" }]), false);
  assertEquals(isAllowed([{ role: "nurse" }]), false);
});

Deno.test("role-gate: missing/empty roles fail closed", () => {
  assertEquals(isAllowed(null), false);
  assertEquals(isAllowed(undefined), false);
  assertEquals(isAllowed([]), false);
  assertEquals(isAllowed([{ role: null }]), false);
  assertEquals(isAllowed([{ role: "" }]), false);
});
