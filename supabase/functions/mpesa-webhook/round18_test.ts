// Round-18 review follow-ups (INV-SEC-036): source guards for scoping rules
// that cannot be driven through the handler without a second tenant fixture.
import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("round 18: the failed-credit revert is scoped to the bound tenant", () => {
  const at = source.indexOf("await revertClaimedFeePayment(");
  assert(at > 0, "revert call present");
  const call = source.slice(at, source.indexOf(");", at));
  assert(call.includes("boundTenantId"), "revert uses boundTenantId");
  assert(
    !call.includes("pendingPayment.tenant_id"),
    "not the row's own tenant",
  );
});

Deno.test("round 18: the mapped-reservation lookup is scoped by the alias tenant", () => {
  const at = source.indexOf("readMappedReservation: (identity) =>");
  assert(at > 0, "readMappedReservation takes the identity");
  const block = source.slice(
    at,
    source.indexOf("readFeePaymentWithReference", at),
  );
  assert(
    /\.eq\("tenant_id",\s*identity\.tenantId\)/.test(block),
    "tenant predicate present",
  );
});

Deno.test("round 18/23: the repair write is preceded by a GLOBAL reference check over both payment tables that ends in a 403", () => {
  const at = source.indexOf("readFeePaymentWithReference: async () =>");
  assert(at > 0, "reference guard wired");
  const block = source.slice(at, source.indexOf("readLocalReservation", at));
  assert(/\.from\(table\)/.test(block), "reads through one helper");
  assert(
    block.includes('held("payments")') &&
      block.includes('held("subscription_payments")'),
    "reads both payment tables",
  );
  // Round 23: another tenant's row holding the reference must block the
  // repair write too, so the guard may not be tenant-scoped.
  assert(!/\.eq\("tenant_id"/.test(block), "not tenant scoped");
  assert(
    source.includes('repair === "reference-conflict"'),
    "conflict answered",
  );
});
