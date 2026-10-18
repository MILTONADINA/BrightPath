import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { hasSubscriptionCollectionRole } from "./subscription-payment-roles.ts";

Deno.test("INV-CONTRACT-006: canonical finance aliases authorize tenant subscription collection", () => {
  for (
    const role of [
      "school_admin",
      "school_owner",
      "finance_officer",
      "accountant",
      "university_bursar",
      "super_admin",
    ]
  ) {
    assert(
      hasSubscriptionCollectionRole([{ role }]),
      `${role} must resolve through the canonical alias contract`,
    );
  }
});

Deno.test("subscription collection preserves canonical roles and denies unrelated roles", () => {
  for (
    const role of ["owner", "admin", "finance", "bursar", "platform_admin"]
  ) {
    assert(hasSubscriptionCollectionRole([{ role }]), role);
  }
  for (const role of ["teacher", "student", "parent", "vendor", "nurse"]) {
    assertEquals(hasSubscriptionCollectionRole([{ role }]), false, role);
  }
  assertEquals(hasSubscriptionCollectionRole([]), false);
  assertEquals(hasSubscriptionCollectionRole(null), false);
});

for (
  const functionName of [
    "create-stripe-payment-intent",
    "initiate-mpesa-payment",
    "initiate-airtel-payment",
    "initiate-mtn-payment",
  ]
) {
  Deno.test(`${functionName} consumes the shared normalized collection role gate`, async () => {
    const source = await Deno.readTextFile(
      new URL(`../${functionName}/index.ts`, import.meta.url),
    );
    assert(source.includes('from "../_shared/subscription-payment-roles.ts"'));
    assert(source.includes("hasSubscriptionCollectionRole(callerRoles)"));
    assertEquals(source.includes("const FIN_ROLES"), false);
  });
}
