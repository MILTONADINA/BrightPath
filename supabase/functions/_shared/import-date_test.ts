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
    /resolveOptionalImportDate\(\s*row\.hire_date,\s*tenantCalendarDay,\s*"hire_date",?\s*\)/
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

Deno.test("provisioning date defaults use the tenant calendar, never UTC today", async () => {
  const create = await Deno.readTextFile(
    new URL("../bulk-create-users/index.ts", import.meta.url),
  );
  const execute = await Deno.readTextFile(
    new URL("../bulk-import-execute/index.ts", import.meta.url),
  );
  for (const source of [create, execute]) {
    assertEquals(source.includes('.select("timezone")'), true);
    assertEquals(source.includes("calendarDayInTimeZone("), true);
    assertEquals(
      source.includes("new Date().toISOString().slice(0, 10)"),
      false,
    );
  }
  assertEquals(create.includes("enrollment_date: tenantCalendarDay"), true);
  assertEquals(
    execute.includes(
      "enrollment_date: isoDate(row.enrollment_date) ?? tenantCalendarDay",
    ),
    true,
  );
});

Deno.test("REGRESSION: DOB validation rejects normalized impossible dates", async () => {
  const validate = await Deno.readTextFile(
    new URL("../bulk-import-validate/index.ts", import.meta.url),
  );
  assertEquals(
    /row\.date_of_birth[\s\S]{0,120}!isStrictIsoDate\(row\.date_of_birth\)/
      .test(
        validate,
      ),
    true,
  );
  assertEquals(validate.includes("new Date(date).getTime()"), false);
});
