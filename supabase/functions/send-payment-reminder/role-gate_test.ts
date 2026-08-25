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
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  FIN_ROLES,
  hasFinanceRole,
  hasFinanceRoleForOrganization,
} from "./caller-authorization.ts";

// Mirror the runtime's role-gate computation in send-payment-reminder/index.ts:
//   const FIN_ROLES = ["admin", "finance", "bursar"];
//   const hasFinanceRole = (callerRoles ?? []).some((r) =>
//     FIN_ROLES.includes(String(r?.role ?? "").toLowerCase()));
//   if (!hasFinanceRole) -> 403
function isAllowed(
  callerRoles: Array<{ role?: unknown }> | null | undefined,
): boolean {
  return hasFinanceRole(callerRoles);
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

Deno.test("INV-CONTRACT-006: canonical finance aliases mirror the Nest role gate", () => {
  for (
    const role of [
      "school_admin",
      "finance_officer",
      "accountant",
      "university_bursar",
    ]
  ) {
    assert(isAllowed([{ role }]), `${role} must normalize to a finance role`);
  }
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

Deno.test("REGRESSION: a school-A finance role cannot remind school B", () => {
  assertEquals(
    hasFinanceRoleForOrganization(
      [{ role: "finance", organization_id: "school-a" }],
      "school-b",
    ),
    false,
  );
  assert(
    hasFinanceRoleForOrganization(
      [{ role: "bursar", organization_id: "school-b" }],
      "school-b",
    ),
  );
  assert(
    hasFinanceRoleForOrganization(
      [{ role: "admin", organization_id: null }],
      "school-b",
    ),
  );
  assertEquals(
    hasFinanceRoleForOrganization(
      [
        { role: "finance", organization_id: "school-a" },
        { role: "teacher", organization_id: null },
      ],
      "school-b",
    ),
    false,
  );
});

Deno.test("REGRESSION: handler carries role and invoice school scope to dispatch", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assert(/\.select\(["']role, organization_id["']\)/.test(source));
  assert(source.includes("invoice.student?.organization_id"));
  const invoiceAt = source.indexOf("await fetchReminderInvoice(");
  const organizationGateAt = source.indexOf(
    "hasFinanceRoleForOrganization(",
    invoiceAt,
  );
  const invokeAt = source.indexOf("supabase.functions.invoke(", invoiceAt);
  assert(
    invoiceAt >= 0 && organizationGateAt > invoiceAt &&
      invokeAt > organizationGateAt,
    "the invoice's organization must be authorized before provider dispatch",
  );
});
