// Regression test for R10-11: subscription-billing initiators must NOT swallow
// a failed pending-payment INSERT and return success — the provider charge is
// already live, so a lost row means collected money is unrecorded.
//
// interpretPendingInsert() is the two-phase decision: a non-null supabase
// `.error` (which `.insert()` RESOLVES with rather than throwing) must yield
// persisted:false + an operator log so the caller surfaces a 502 instead of a
// false success.
//
// Run: deno test supabase/functions/_shared/pending-payment-result_test.ts
import {
  assert,
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { interpretPendingInsert } from "./pending-payment-result.ts";

const ctx = {
  provider: "M-Pesa",
  invoiceId: "inv-1",
  tenantId: "tenant-1",
  reference: "CHK-123",
};

Deno.test("R10-11: a clean insert (error:null) reports persisted, no log", () => {
  const d = interpretPendingInsert({ error: null }, ctx);
  assertEquals(d.persisted, true);
  assertEquals(d.logMessage, null);
});

Deno.test("R10-11: a resolved { error } (NOT thrown) is treated as a failure to persist", () => {
  // This is the core of the finding: supabase-js .insert() resolves with the
  // error in the object — a bare `await ...insert()` swallowed it. The helper
  // must flag it so the caller surfaces a 502 rather than success:true.
  const d = interpretPendingInsert(
    { error: { message: "new row violates row-level security policy" } },
    ctx,
  );
  assertEquals(d.persisted, false);
  assert(d.logMessage !== null);
  assertStringIncludes(d.logMessage!, "manual reconciliation required");
  assertStringIncludes(d.logMessage!, "CHK-123");
  assertStringIncludes(d.logMessage!, "inv-1");
});

Deno.test("R10-11: a missing error message still flags a failure with a fallback log", () => {
  const d = interpretPendingInsert({ error: { code: "23505" } }, ctx);
  assertEquals(d.persisted, false);
  assertStringIncludes(d.logMessage!, "unknown DB error");
});
