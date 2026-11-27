import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  importedStaffDepartment,
  importedStudentGuardianFields,
} from "./import-row-fields.ts";

Deno.test("student guardian columns survive the mapped import row", () => {
  assertEquals(
    importedStudentGuardianFields({
      guardian_name: "  Jane Doe  ",
      guardian_phone: " +254700000001 ",
      guardian_email: " jane@example.test ",
      guardian_relationship: " Mother ",
    }),
    {
      guardian_name: "Jane Doe",
      guardian_phone: "+254700000001",
      guardian_email: "jane@example.test",
      guardian_relationship: "Mother",
    },
  );
});

Deno.test("missing optional guardian data remains null rather than fabricated", () => {
  assertEquals(importedStudentGuardianFields({}), {
    guardian_name: null,
    guardian_phone: null,
    guardian_email: null,
    guardian_relationship: null,
  });
});

Deno.test("the advertised department_name is the canonical staff field", () => {
  assertEquals(
    importedStaffDepartment({
      department_name: " Mathematics ",
      department: "Legacy value",
    }),
    "Mathematics",
  );
});

Deno.test("legacy department remains accepted for older import clients", () => {
  assertEquals(
    importedStaffDepartment({ department: " Sciences " }),
    "Sciences",
  );
  assertEquals(importedStaffDepartment({ department_name: " " }), null);
});

Deno.test("the execute path persists both canonical field groups", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assertEquals(source.includes("importedStudentGuardianFields(row)"), true);
  assertEquals(source.includes("guardian_first_name"), true);
  assertEquals(source.includes("guardian_phone"), true);
  assertEquals(
    source.includes("department: importedStaffDepartment(row) ?? undefined"),
    true,
  );
});
