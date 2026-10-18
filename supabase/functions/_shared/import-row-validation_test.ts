import {
  assertEquals,
  assertMatch,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { validateImportRows } from "./import-row-validation.ts";

const TODAY = "2026-08-24";
const STUDENT = {
  full_name: "Amina Doe",
  admission_number: "ADM-1",
  date_of_birth: "2012-02-29",
  gender: "female",
};

Deno.test("shared import validation rejects future DOB and malformed supplied enrollment dates", () => {
  const future = validateImportRows(
    "students",
    [{ ...STUDENT, date_of_birth: "2027-01-01" }],
    TODAY,
  );
  assertEquals(future.validRows, 0);
  assertMatch(future.errors[0].message, /future/);

  const malformed = validateImportRows(
    "students",
    [{ ...STUDENT, enrollment_date: "05/06/2026" }],
    TODAY,
  );
  assertEquals(malformed.validRows, 0);
  assertEquals(malformed.errors[0].field, "enrollment_date");
});

Deno.test("shared import validation blocks fields the student writer cannot preserve", () => {
  for (const field of ["email", "phone", "address"] as const) {
    const result = validateImportRows(
      "students",
      [{
        ...STUDENT,
        [field]: field === "email" ? "a@example.test" : "+254700000000",
      }],
      TODAY,
    );
    assertEquals(result.invalidRows, 1);
    assertEquals(result.errors[0].field, field);
  }
});

Deno.test("shared import validation uses spreadsheet coordinates and invalidates every duplicate", () => {
  const result = validateImportRows(
    "staff",
    [
      {
        full_name: "One Staff",
        role: "teacher",
        email: "DUP@example.test",
        date_of_birth: "1990-01-01",
        gender: "female",
        phone: "+254700000001",
      },
      {
        full_name: "Two Staff",
        role: "teacher",
        email: "dup@example.test",
        date_of_birth: "1991-01-01",
        gender: "male",
        phone: "+254700000002",
      },
    ],
    TODAY,
  );
  assertEquals(result.validRows, 0);
  assertEquals(result.invalidRows, 2);
  assertEquals(result.errors.map((item) => item.row), [2, 3]);
});

Deno.test("one normalized guardian email may link distinct children but not repeat one link", () => {
  const parent = {
    full_name: "Amina Diallo",
    email: " Guardian@Example.test ",
    phone: "+254700000001",
    student_admission_number: "ADM-1",
  };
  const distinctChildren = validateImportRows(
    "parents",
    [parent, {
      ...parent,
      email: "guardian@example.test",
      student_admission_number: "ADM-2",
    }],
    TODAY,
  );
  assertEquals(distinctChildren.errors, []);
  assertEquals(distinctChildren.validRows, 2);

  const repeatedLink = validateImportRows(
    "parents",
    [parent, {
      ...parent,
      email: "guardian@example.test",
      student_admission_number: "adm-1",
    }],
    TODAY,
  );
  assertEquals(repeatedLink.invalidRows, 2);
  assertEquals(repeatedLink.errors.map((entry) => entry.row), [2, 3]);
});

Deno.test("shared import validation accepts a fully valid staff row", () => {
  const result = validateImportRows(
    "staff",
    [{
      full_name: "Grace Hopper",
      role: "teacher",
      email: "grace@example.test",
      date_of_birth: "1990-01-01",
      gender: "female",
      phone: "+254700000000",
      hire_date: "2026-08-01",
    }],
    TODAY,
  );
  assertEquals(result, {
    errors: [],
    warnings: [],
    validRows: 1,
    invalidRows: 0,
  });
});
