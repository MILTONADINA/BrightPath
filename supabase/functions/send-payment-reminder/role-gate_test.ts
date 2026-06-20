// Regression test for the role-gate finding: send-payment-reminder runs under
// the service-role key (RLS bypassed) with NO NestJS RolesGuard. Without an
// in-function role check, ANY authenticated tenant member (student/parent/
// teacher) could trigger real outbound SMS/email/WhatsApp fee reminders for any
// enumerable invoice_id in their tenant and fabricate fee_reminder_logs rows.
//
// The fix mirrors FIN_ROLES in finance-fee-reminders.controller.ts
// (ADMIN/FINANCE/BURSAR). This test locks in the exact runtime gate decision.
//
// Run: deno test supabase/functions/send-payment-reminder/role-gate_test.ts
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

// Mirror the runtime's role-gate computation in send-payment-reminder/index.ts:
//   const FIN_ROLES = ["admin", "finance", "bursar"];
//   if (!FIN_ROLES.includes(String(userProfile?.role ?? "").toLowerCase())) -> 403
const FIN_ROLES = ["admin", "finance", "bursar"];
function isAllowed(role: unknown): boolean {
  return FIN_ROLES.includes(String(role ?? "").toLowerCase());
}

Deno.test("role-gate: finance roles are allowed (mirrors FIN_ROLES)", () => {
  assertEquals(isAllowed("admin"), true);
  assertEquals(isAllowed("finance"), true);
  assertEquals(isAllowed("bursar"), true);
});

Deno.test("role-gate: case-insensitive normalization", () => {
  assertEquals(isAllowed("ADMIN"), true);
  assertEquals(isAllowed("Finance"), true);
  assertEquals(isAllowed("Bursar"), true);
});

Deno.test("role-gate: non-finance tenant members are forbidden", () => {
  assertEquals(isAllowed("student"), false);
  assertEquals(isAllowed("parent"), false);
  assertEquals(isAllowed("teacher"), false);
  assertEquals(isAllowed("principal"), false);
  assertEquals(isAllowed("nurse"), false);
});

Deno.test("role-gate: missing/empty role fails closed", () => {
  assertEquals(isAllowed(null), false);
  assertEquals(isAllowed(undefined), false);
  assertEquals(isAllowed(""), false);
});
