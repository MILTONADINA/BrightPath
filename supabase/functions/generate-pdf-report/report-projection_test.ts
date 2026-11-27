// Regression test for the generate-pdf-report PII leak + missing authz (R-edge):
// before the fix the student_list report selected('*') from students and echoed
// the raw row (national_id, date_of_birth, nationality, special_needs,
// guardian_name/email/phone/relationship) back to the caller in the JSON `data`
// blob AND a JSON.stringify <pre> dump, with NO role check — so any tenant
// member (student/parent/nurse) could dump every student's PII.
//
// Defenses tested here:
//   1. isReportPrivileged — fail-closed role gate (only management-tier+ run reports).
//   2. toSafeReportData — single choke point; ONLY whitelisted columns leave the
//      function. Even if the upstream query regressed to '*', no PII escapes.
//
// Run: deno test supabase/functions/generate-pdf-report/report-projection_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  anyRolePrivileged,
  isReportPrivileged,
  toSafeReportData,
} from "./report-projection.ts";

const BANNED_PII = [
  "national_id",
  "date_of_birth",
  "nationality",
  "special_needs",
  "guardian_name",
  "guardian_email",
  "guardian_phone",
  "guardian_relationship",
];

Deno.test("role gate: management-tier+ roles may run reports", () => {
  for (
    const role of [
      "admin",
      "school_admin",
      "principal",
      "finance",
      "bursar",
      "exam_officer",
      "owner",
    ]
  ) {
    assert(isReportPrivileged(role), `${role} should be report-privileged`);
  }
});

Deno.test("role gate: end users / weak support / unknown roles are DENIED", () => {
  for (
    const role of [
      "student",
      "parent",
      "nurse",
      "librarian",
      "teacher",
      "security",
      "not_a_role",
      "",
      null,
      undefined,
    ]
  ) {
    assertEquals(isReportPrivileged(role), false, `${role} must be denied`);
  }
});

// Regression for the dead-report bug: roles come from the user_roles table
// (an array of {role}), NOT a non-existent profiles.role column. The gate must
// pass when ANY held role is privileged and fail-closed when none / null.
Deno.test("anyRolePrivileged: passes when any user_roles row is privileged", () => {
  assert(anyRolePrivileged([{ role: "teacher" }, { role: "admin" }]));
  assert(anyRolePrivileged([{ role: "finance" }]));
});

Deno.test("anyRolePrivileged: fail-closed for non-privileged / empty / null roles", () => {
  assertEquals(
    anyRolePrivileged([{ role: "student" }, { role: "parent" }]),
    false,
  );
  assertEquals(anyRolePrivileged([{ role: "nurse" }]), false);
  assertEquals(anyRolePrivileged([]), false);
  assertEquals(anyRolePrivileged(null), false);
  assertEquals(anyRolePrivileged(undefined), false);
  assertEquals(
    anyRolePrivileged([{ role: null }, { role: "not_a_role" }]),
    false,
  );
});

Deno.test("student_list: only admission_number + name leave the function (no PII)", () => {
  // Simulate a row that STILL carries every PII column (i.e. an upstream '*'
  // regression). The projector must drop all of it.
  const rawRow = {
    id: "stu-1",
    admission_number: "ADM-001",
    first_name: "Ada",
    last_name: "Obi",
    national_id: "12345678",
    date_of_birth: "2010-01-01",
    nationality: "Kenyan",
    special_needs: "none",
    guardian_name: "Mr Obi",
    guardian_email: "obi@example.com",
    guardian_phone: "+254700000000",
    guardian_relationship: "father",
  };
  const safe = toSafeReportData("student_list", [rawRow]);
  assertEquals(safe, [{ admission_number: "ADM-001", name: "Ada Obi" }]);

  const serialized = JSON.stringify(safe);
  for (const col of BANNED_PII) {
    assert(!serialized.includes(col), `PII column ${col} leaked into payload`);
  }
  assert(!serialized.includes("12345678"), "national_id value leaked");
  assert(
    !serialized.includes("obi@example.com"),
    "guardian_email value leaked",
  );
});

Deno.test("fee_collection: keeps narrow student name + amount + date only", () => {
  const safe = toSafeReportData("fee_collection", [
    {
      id: "p1",
      status: "completed",
      deleted_at: null,
      amount: "500.00",
      currency: "KES",
      created_at: "2026-01-01",
      tenant_id: "t1",
      invoice: { student: { first_name: "Ada", last_name: "Obi" } },
    },
  ]);
  assertEquals(safe, [{
    student: "Ada Obi",
    amount: "500.00",
    currency: "KES",
    date: "2026-01-01",
  }]);
});

/**
 * The report is FILTERED and ORDERED by `payment_date`, but the Date column
 * read `created_at ?? payment_date` — the RECORDING instant in preference to
 * the payment day. A bursar entering a cash payment received on the 1st on the
 * 20th produced a row the report selected for the 1st and printed as
 * "2026-08-20T09:12:33.123456+00:00": a date outside the requested window, and
 * a raw instant where a calendar date belongs.
 */
Deno.test("fee_collection: REGRESSION prints the payment day, not the recording instant", () => {
  const safe = toSafeReportData("fee_collection", [
    {
      id: "p1",
      status: "completed",
      deleted_at: null,
      amount: "500.00",
      currency: "KES",
      payment_date: "2026-08-01",
      created_at: "2026-08-20T09:12:33.123456+00:00",
      tenant_id: "t1",
      invoice: { student: { first_name: "Ada", last_name: "Obi" } },
    },
  ]);
  assertEquals(safe, [{
    student: "Ada Obi",
    amount: "500.00",
    currency: "KES",
    date: "2026-08-01",
  }]);
});

Deno.test("fee_collection: renders a calendar day, never a raw instant", () => {
  const safe = toSafeReportData("fee_collection", [
    {
      id: "p1",
      status: "completed",
      deleted_at: null,
      amount: "500.00",
      currency: "KES",
      payment_date: "2026-08-01T00:00:00.000Z",
      tenant_id: "t1",
      invoice: { student: { first_name: "Ada", last_name: "Obi" } },
    },
  ]) as Array<{ date: string }>;
  assertEquals(safe[0].date, "2026-08-01");
});

Deno.test("fee_collection: falls back to created_at only when there is no payment day", () => {
  const safe = toSafeReportData("fee_collection", [
    {
      id: "p1",
      status: "completed",
      deleted_at: null,
      amount: "500.00",
      currency: "KES",
      created_at: "2026-08-20T09:12:33.123456+00:00",
      tenant_id: "t1",
      invoice: { student: { first_name: "Ada", last_name: "Obi" } },
    },
  ]) as Array<{ date: string }>;
  assertEquals(safe[0].date, "2026-08-20");
});

Deno.test("attendance / grades projectors expose no extra columns", () => {
  assertEquals(
    toSafeReportData("attendance", [
      {
        status: "present",
        date: "2026-01-01",
        student: { first_name: "Ada", last_name: "Obi" },
      },
    ]),
    [{ student: "Ada Obi", status: "present", date: "2026-01-01" }],
  );
  assertEquals(
    toSafeReportData("grades", [
      {
        letter_grade: "A",
        student: { first_name: "Ada", last_name: "Obi" },
        subject: { name: "Math" },
      },
    ]),
    [{ student: "Ada Obi", subject: "Math", grade: "A" }],
  );
});

Deno.test("canonical attendance entries project the parent record date", () => {
  assertEquals(
    toSafeReportData("attendance", [
      {
        id: "entry-1",
        status: "late",
        student: { first_name: "Ada", last_name: "Obi" },
        attendance_record: { date: "2026-08-10" },
      },
    ]),
    [{ student: "Ada Obi", status: "late", date: "2026-08-10" }],
  );
});

Deno.test("financial summary is currency-labelled and unknown types yield []", () => {
  assertEquals(
    toSafeReportData("financial", {
      total_invoices: 3,
      currency: "KES",
      total_amount: "1000.00",
      total_paid: "600.00",
      outstanding: "400.00",
    }),
    [{
      currency: "KES",
      total_invoices: 3,
      total_amount: "1000.00",
      total_paid: "600.00",
      outstanding: "400.00",
    }],
  );
  assertEquals(toSafeReportData("bogus", [{ secret: 1 }]), []);
});

Deno.test("REGRESSION: financial totals never add different currencies", () => {
  assertEquals(
    toSafeReportData("financial", [
      {
        status: "pending",
        deleted_at: null,
        currency: "kes",
        total_amount: "1000.00",
        amount_paid: "250.00",
      },
      {
        status: "paid",
        deleted_at: null,
        currency: "USD",
        total_amount: "10.00",
        amount_paid: "10.00",
      },
    ]),
    [
      {
        currency: "KES",
        total_invoices: 1,
        total_amount: "1000.00",
        total_paid: "250.00",
        outstanding: "750.00",
      },
      {
        currency: "USD",
        total_invoices: 1,
        total_amount: "10.00",
        total_paid: "10.00",
        outstanding: "0.00",
      },
    ],
  );
});

Deno.test("INV-MONEY-002: financial accumulation stays exact beyond MAX_SAFE_INTEGER cents", () => {
  const rows = Array.from({ length: 45_037 }, () => ({
    status: "pending",
    deleted_at: null,
    currency: "USD",
    total_amount: "1999999997.99",
    amount_paid: "0.00",
  }));
  assertEquals(toSafeReportData("financial", rows), [{
    currency: "USD",
    total_invoices: 45_037,
    total_amount: "90073999909475.63",
    total_paid: "0.00",
    outstanding: "90073999909475.63",
  }]);
});
