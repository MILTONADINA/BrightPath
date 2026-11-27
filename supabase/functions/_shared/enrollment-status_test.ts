import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

import { ACTIVE_ENROLLMENT_STATUSES } from "../../../backend/src/students/enrollment-status.ts";
import { CURRENT_ENROLLMENT_STATUSES } from "./enrollment-status.ts";

Deno.test("edge current-enrollment statuses match the backend authority", () => {
  assertEquals(
    [...CURRENT_ENROLLMENT_STATUSES].sort(),
    [...ACTIVE_ENROLLMENT_STATUSES].sort(),
  );
});
