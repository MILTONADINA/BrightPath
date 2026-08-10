import {
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { isStrictIsoDate, resolveOptionalImportDate } from "./import-date.ts";

Deno.test("staff hire date rejects non-ISO and impossible supplied dates", () => {
  assertEquals(isStrictIsoDate("2010-06-05"), true);
  assertEquals(isStrictIsoDate("05/06/2010"), false);
  assertEquals(isStrictIsoDate("2010-02-31"), false);
  assertThrows(
    () => resolveOptionalImportDate("05/06/2010", "2026-08-10", "hire_date"),
    Error,
    "hire_date must be a valid date in YYYY-MM-DD format",
  );
  assertThrows(
    () => resolveOptionalImportDate("2010-02-31", "2026-08-10", "hire_date"),
    Error,
    "hire_date must be a valid date in YYYY-MM-DD format",
  );
});

Deno.test("staff hire date defaults only when the import value is absent", () => {
  assertEquals(
    resolveOptionalImportDate(undefined, "2026-08-10", "hire_date"),
    "2026-08-10",
  );
  assertEquals(
    resolveOptionalImportDate(null, "2026-08-10", "hire_date"),
    "2026-08-10",
  );
  assertEquals(
    resolveOptionalImportDate("   ", "2026-08-10", "hire_date"),
    "2026-08-10",
  );
  assertEquals(
    resolveOptionalImportDate(" 2010-06-05 ", "2026-08-10", "hire_date"),
    "2010-06-05",
  );
});

Deno.test("validation and execution use the same strict hire-date contract", async () => {
  const execute = await Deno.readTextFile(
    new URL("../bulk-import-execute/index.ts", import.meta.url),
  );
  const validate = await Deno.readTextFile(
    new URL("../bulk-import-validate/index.ts", import.meta.url),
  );
  assertEquals(
    /resolveOptionalImportDate\(\s*row\.hire_date,\s*todayDate\(\),\s*"hire_date",?\s*\)/
      .test(
        execute,
      ),
    true,
  );
  assertEquals(
    /type === "staff"[\s\S]{0,200}row\.hire_date[\s\S]{0,200}!isStrictIsoDate\(row\.hire_date\)/
      .test(
        validate,
      ),
    true,
  );
});
