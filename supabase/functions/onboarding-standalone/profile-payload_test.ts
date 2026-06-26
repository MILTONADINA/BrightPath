// Regression test for standalone-school onboarding (R-edge dead-ui/HIGH):
// before the fix the profiles.update() wrote role/first_name/last_name/is_active
// — none of which exist on public.profiles (real cols: full_name, email, status,
// tenant_id, onboarding_complete). supabase-js .update() resolved with PostgREST
// PGRST204, profileError was truthy, the tenant got rolled back, and EVERY
// standalone onboarding 500'd. The fix routes the payload through
// buildOnboardingProfileUpdate, which emits only real columns (role goes to
// user_roles separately).
//
// Run: deno test supabase/functions/onboarding-standalone/profile-payload_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  ALLOWED_PROFILE_COLUMNS,
  buildOnboardingProfileUpdate,
} from "./profile-payload.ts";

Deno.test("payload contains ONLY real public.profiles columns", () => {
  const payload = buildOnboardingProfileUpdate(
    "tenant-123",
    "Ada Lovelace",
    "ada@school.test",
  );
  for (const key of Object.keys(payload)) {
    assert(
      ALLOWED_PROFILE_COLUMNS.has(key),
      `payload key "${key}" is not a real profiles column`,
    );
  }
});

Deno.test("payload NEVER writes the removed non-existent columns", () => {
  const payload = buildOnboardingProfileUpdate(
    "tenant-123",
    "Ada Lovelace",
    "ada@school.test",
  ) as Record<string, unknown>;
  for (const ghost of ["role", "first_name", "last_name", "is_active"]) {
    assertEquals(
      ghost in payload,
      false,
      `${ghost} must not be written to profiles (PGRST204 / 500 regression)`,
    );
  }
});

Deno.test("maps admin identity + activates onboarding", () => {
  const payload = buildOnboardingProfileUpdate(
    "tenant-abc",
    "  Grace Hopper  ",
    "grace@school.test",
  );
  assertEquals(payload.tenant_id, "tenant-abc");
  assertEquals(payload.full_name, "Grace Hopper"); // trimmed
  assertEquals(payload.email, "grace@school.test");
  assertEquals(payload.status, "active");
  assertEquals(payload.onboarding_complete, true);
});
