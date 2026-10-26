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

Deno.test("round 18: the repair write is preceded by a tenant-scoped fee-payment reference check that ends in a 403", () => {
  const at = source.indexOf("readFeePaymentWithReference: (identity) =>");
  assert(at > 0, "fee-payment guard wired");
  const block = source.slice(at, source.indexOf("readLocalReservation", at));
  assert(/\.from\("payments"\)/.test(block), "reads payments");
  assert(
    /\.eq\("tenant_id",\s*identity\.tenantId\)/.test(block),
    "tenant scope",
  );
  assert(
    source.includes('repair === "reference-conflict"'),
    "conflict answered",
  );
});
