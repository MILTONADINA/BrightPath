import {
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { isStrictIsoDate, resolveOptionalImportDate } from "./import-date.ts";
import { validateImportRows } from "./import-row-validation.ts";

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
    execute.includes("validateImportRows(type, data, tenantCalendarDay"),
    true,
  );
  assertEquals(
    validate.includes("validateImportRows(type, data, tenantCalendarDay"),
    true,
  );

  const invalid = validateImportRows(
    "staff",
    [{
      full_name: "A Teacher",
      role: "teacher",
      email: "teacher@example.test",
      phone: "+254700000001",
      gender: "female",
      date_of_birth: "1990-01-01",
      hire_date: "2026-02-31",
    }],
    "2026-08-10",
  );
  assertEquals(invalid.errors.some((issue) => issue.field === "hire_date"), true);
  assertThrows(
    () => resolveOptionalImportDate("2026-02-31", "2026-08-10", "hire_date"),
    Error,
    "hire_date must be a valid date in YYYY-MM-DD format",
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
    execute.includes("resolveOptionalImportDate(") &&
      execute.includes('"enrollment_date"'),
    true,
  );
});

Deno.test("REGRESSION: DOB validation rejects normalized impossible dates", () => {
  const result = validateImportRows(
    "students",
    [{
      full_name: "A Student",
      admission_number: "BP-001",
      gender: "female",
      date_of_birth: "2026-02-31",
    }],
    "2026-08-10",
  );
  assertEquals(
    result.errors.some((issue) => issue.field === "date_of_birth"),
    true,
  );
});
