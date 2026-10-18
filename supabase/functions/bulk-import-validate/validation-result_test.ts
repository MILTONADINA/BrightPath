import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { buildValidationResult } from "./validation-result.ts";

Deno.test("validation diagnostics expose totals and truncation instead of silent slices", () => {
  const errors = Array.from({ length: 3 }, (_, index) => ({
    row: index + 2,
    field: "email",
    message: "invalid",
  }));
  const warnings = Array.from({ length: 2 }, (_, index) => ({
    row: index + 2,
    field: "phone",
    message: "warning",
  }));
  const result = buildValidationResult(
    { totalRows: 3, validRows: 0, invalidRows: 3, errors, warnings },
    2,
    1,
  );
  assertEquals(result.errors.length, 2);
  assertEquals(result.warnings.length, 1);
  assertEquals(result.errorsTotal, 3);
  assertEquals(result.warningsTotal, 2);
  assertEquals(result.errorsTruncated, true);
  assertEquals(result.warningsTruncated, true);
});
