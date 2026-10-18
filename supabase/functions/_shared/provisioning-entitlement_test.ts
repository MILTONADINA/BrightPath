import {
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  MAX_PAST_DUE_GRACE_MS,
  provisioningEntitlementDecision,
} from "./provisioning-entitlement.ts";

const NOW = Date.parse("2026-08-24T12:00:00.000Z");

Deno.test("provisioning entitlement admits only canonical access-granting states", () => {
  for (const status of ["active", "trial", "trialing"]) {
    assertEquals(provisioningEntitlementDecision({ status }, NOW), {
      allowed: true,
    });
  }
  for (const status of ["expired", "suspended", "none"]) {
    assertFalse(provisioningEntitlementDecision({ status }, NOW).allowed);
  }
  assertFalse(provisioningEntitlementDecision(null, NOW).allowed);
});

Deno.test("past-due provisioning requires finite period evidence inside fixed grace", () => {
  assertFalse(
    provisioningEntitlementDecision({ status: "past_due" }, NOW).allowed,
  );
  assertFalse(
    provisioningEntitlementDecision({
      status: "past_due",
      current_period_end: "not-a-date",
    }, NOW).allowed,
  );
  assertEquals(
    provisioningEntitlementDecision({
      status: "past_due",
      current_period_end: new Date(NOW - MAX_PAST_DUE_GRACE_MS).toISOString(),
    }, NOW),
    { allowed: true },
  );
  assertFalse(
    provisioningEntitlementDecision({
      status: "past_due",
      current_period_end: new Date(NOW - MAX_PAST_DUE_GRACE_MS - 1)
        .toISOString(),
    }, NOW).allowed,
  );
});

Deno.test("cancelled provisioning is allowed only through a proved paid period", () => {
  assertEquals(
    provisioningEntitlementDecision({
      status: "cancelled",
      current_period_end: new Date(NOW + 1).toISOString(),
    }, NOW),
    { allowed: true },
  );
  assertFalse(
    provisioningEntitlementDecision({
      status: "cancelled",
      current_period_end: new Date(NOW).toISOString(),
    }, NOW).allowed,
  );
});
