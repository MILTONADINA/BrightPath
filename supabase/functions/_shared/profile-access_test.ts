import {
  assert,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import { isDisabledProfileStatus } from "./profile-access.ts";

Deno.test("canonical disabled profile states fail closed", () => {
  for (const status of ["suspended", "archived", "disabled", " SUSPENDED "]) {
    assert(isDisabledProfileStatus(status));
  }
});

Deno.test("active, transitional, and absent states are not over-rejected", () => {
  for (const status of ["active", "pending", "locked", null, undefined]) {
    assertFalse(isDisabledProfileStatus(status));
  }
});
