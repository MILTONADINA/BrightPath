// Regression test for the generate-receipt-pdf dead-ui bug (HIGH): the gate used
// to read a NON-EXISTENT `profiles.role` column, so callerRole was always null
// and EVERY caller (incl. admin/principal/owner/finance/bursar) was treated as
// non-privileged → privileged finance staff failed the ownership branch and got
// a 404 for every receipt. The fix resolves roles from the user_roles table (an
// array of {role}). This test pins the corrected gate behavior.
//
// Run: deno test supabase/functions/generate-receipt-pdf/receipt-authz_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { FINANCE_ALLOWLIST, isReceiptPrivileged } from "./receipt-authz.ts";

Deno.test("finance/management roles are receipt-privileged (the dead-ui fix)", () => {
  for (const role of FINANCE_ALLOWLIST) {
    assert(
      isReceiptPrivileged([{ role }]),
      `${role} must be able to generate receipts`,
    );
  }
  // exam_officer is report-privileged via the level gate even though not in the
  // finance allowlist.
  assert(isReceiptPrivileged([{ role: "exam_officer" }]));
});

Deno.test("passes when ANY held role is privileged", () => {
  assert(isReceiptPrivileged([{ role: "teacher" }, { role: "finance" }]));
  assert(isReceiptPrivileged([{ role: "parent" }, { role: "admin" }]));
});

Deno.test("fail-closed for end users / unknown / empty / null roles", () => {
  assertEquals(isReceiptPrivileged([{ role: "student" }]), false);
  assertEquals(isReceiptPrivileged([{ role: "parent" }, { role: "nurse" }]), false);
  assertEquals(isReceiptPrivileged([{ role: "not_a_role" }]), false);
  assertEquals(isReceiptPrivileged([{ role: null }]), false);
  assertEquals(isReceiptPrivileged([]), false);
  assertEquals(isReceiptPrivileged(null), false);
  assertEquals(isReceiptPrivileged(undefined), false);
});
