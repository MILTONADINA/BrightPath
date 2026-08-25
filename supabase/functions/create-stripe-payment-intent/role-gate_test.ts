// Regression test: create-stripe-payment-intent verified the JWT + derived the
// tenant but had NO role gate, so any authenticated tenant member (teacher/
// student) could mint live Stripe PaymentIntents + pending subscription_payments
// rows against owner-billing invoices — unlike its M-Pesa sibling, which
// fail-closes to finance roles. Lock in the shared normalized role gate, applied
// before the PaymentIntent is created / the pending row is inserted.
//
// Run: deno test --allow-read supabase/functions/create-stripe-payment-intent/role-gate_test.ts
import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("create-stripe-payment-intent enforces the fail-closed finance-role gate", () => {
  assert(
    src.includes('.from("user_roles")'),
    "the caller's roles must be resolved from user_roles",
  );
  assert(
    src.includes("hasSubscriptionCollectionRole") &&
      src.includes("const authorized"),
    "the fail-closed shared role gate must reject non-finance callers",
  );
  assert(
    src.includes("jsonResponse(req, 403"),
    "a non-finance caller must be rejected with 403 Forbidden",
  );
});

Deno.test("Stripe tenant subscription collection excludes organization-scoped roles", () => {
  const roleQueryAt = src.indexOf('.from("user_roles")');
  const scopeAt = src.indexOf(
    '.is("organization_id", null)',
    roleQueryAt,
  );
  const roleGateAt = src.indexOf("const authorized", roleQueryAt);

  assert(
    scopeAt > roleQueryAt && scopeAt < roleGateAt,
    "a school-scoped finance role must not authorize a tenant-wide collection",
  );
});

Deno.test("the role gate runs BEFORE the Stripe PaymentIntent is created", () => {
  // The gate must reject before any billable side effect (PaymentIntent create /
  // subscription_payments insert).
  const gateIdx = src.indexOf("const authorized");
  const intentIdx = src.indexOf("paymentIntents.create");
  assert(gateIdx > -1, "the role gate must exist");
  assert(intentIdx > -1, "the PaymentIntent create call must exist");
  assert(
    gateIdx < intentIdx,
    "the role gate must run before the PaymentIntent is created",
  );
});
