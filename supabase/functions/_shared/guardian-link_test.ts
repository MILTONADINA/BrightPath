// INV-CONTRACT-006 + INV-CONC-003 regression: a parent linked through the
// CURRENT product must be recognised by the edge functions.
//
// THE BUG (F1152): generate-report-card, generate-student-report and
// generate-receipt-pdf each proved a parent's claim on a child with
//
//     .from("parent_student_links").eq("parent_id", …).eq("student_id", …)
//
// `parent_student_links` is a legacy baseline table that is not in
// backend/prisma/schema.prisma and that nothing writes any more. The live path
// is POST /guardians/link -> guardians-links.service.ts ->
// `tx.student_guardians.create(...)`, and the canonical ParentChildGuard reads
// users.id -> guardians.user_id -> student_guardians.guardian_id. A parent
// linked today therefore got 403 on their child's report card and a FALSE 404
// on their own payment receipt.
//
// The fake client below models the REAL tables and column names so a query
// against the wrong table or without a tenant filter cannot accidentally match.
//
// Run: deno test --no-lock --no-check --allow-all \
//   supabase/functions/_shared/guardian-link_test.ts
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { isGuardianLinkedToStudent } from "./guardian-link.ts";

const TENANT = "tenant-guardian-link";
const OTHER_TENANT = "tenant-guardian-link-other";
const PARENT = "auth-user-parent-guardian-link";
const STRANGER = "auth-user-stranger-guardian-link";
const STUDENT = "student-guardian-link";
const OTHER_STUDENT = "student-unrelated-guardian-link";
const GUARDIAN_ROW = "guardian-row-guardian-link";

type Row = Record<string, unknown>;

interface Seed {
  guardians?: Row[];
  student_guardians?: Row[];
  parent_student_links?: Row[];
  errors?: Record<string, { message: string }>;
}

/** Records which tables were queried, so ordering claims are checkable. */
function fakeDb(seed: Seed = {}) {
  const tables: Record<string, Row[]> = {
    guardians: seed.guardians ?? [],
    student_guardians: seed.student_guardians ?? [],
    parent_student_links: seed.parent_student_links ?? [],
  };
  const touched: string[] = [];

  function builder(table: string) {
    const eq: Row = {};
    const inFilters: Record<string, unknown[]> = {};
    const query = {
      select: () => query,
      limit: () => finish(false),
      eq(column: string, value: unknown) {
        eq[column] = value;
        return query;
      },
      in(column: string, values: unknown[]) {
        inFilters[column] = values;
        return query;
      },
      maybeSingle: () => finish(true),
      // `await query` without a terminal method resolves like a list read.
      then(
        resolve: (result: { data: unknown; error: unknown }) => unknown,
      ) {
        return Promise.resolve(finish(false)).then(resolve);
      },
    };

    function finish(single: boolean) {
      const error = seed.errors?.[table];
      if (error) return { data: null, error };
      const rows = tables[table].filter((row) =>
        Object.entries(eq).every(([column, value]) => row[column] === value) &&
        Object.entries(inFilters).every(([column, values]) =>
          values.includes(row[column])
        )
      );
      return single
        ? { data: rows[0] ?? null, error: null }
        : { data: rows, error: null };
    }

    return query;
  }

  return {
    touched,
    from(table: string) {
      touched.push(table);
      return builder(table);
    },
  };
}

Deno.test("REGRESSION: a guardian linked through student_guardians is recognised", async () => {
  const db = fakeDb({
    guardians: [{ id: GUARDIAN_ROW, user_id: PARENT, tenant_id: TENANT }],
    student_guardians: [
      {
        id: "sg-1",
        guardian_id: GUARDIAN_ROW,
        student_id: STUDENT,
        tenant_id: TENANT,
      },
    ],
    // Nothing in the legacy table at all — exactly the post-migration state.
    parent_student_links: [],
  });
  assertEquals(
    await isGuardianLinkedToStudent(db, {
      userId: PARENT,
      studentId: STUDENT,
      tenantId: TENANT,
    }),
    { ok: true, linked: true },
  );
  assertEquals(db.touched.includes("student_guardians"), true);
});

Deno.test("PRESERVATION: a legacy parent_student_links row is still honoured", async () => {
  const db = fakeDb({
    guardians: [],
    student_guardians: [],
    parent_student_links: [
      {
        id: "psl-1",
        parent_id: PARENT,
        student_id: STUDENT,
        tenant_id: TENANT,
      },
    ],
  });
  assertEquals(
    await isGuardianLinkedToStudent(db, {
      userId: PARENT,
      studentId: STUDENT,
      tenantId: TENANT,
    }),
    { ok: true, linked: true },
  );
});

Deno.test("an unrelated caller is not linked to the child", async () => {
  const db = fakeDb({
    guardians: [{ id: GUARDIAN_ROW, user_id: PARENT, tenant_id: TENANT }],
    student_guardians: [
      {
        id: "sg-1",
        guardian_id: GUARDIAN_ROW,
        student_id: STUDENT,
        tenant_id: TENANT,
      },
    ],
  });
  assertEquals(
    await isGuardianLinkedToStudent(db, {
      userId: STRANGER,
      studentId: STUDENT,
      tenantId: TENANT,
    }),
    { ok: true, linked: false },
  );
});

Deno.test("a guardian of ANOTHER child is not linked to this one", async () => {
  const db = fakeDb({
    guardians: [{ id: GUARDIAN_ROW, user_id: PARENT, tenant_id: TENANT }],
    student_guardians: [
      {
        id: "sg-1",
        guardian_id: GUARDIAN_ROW,
        student_id: OTHER_STUDENT,
        tenant_id: TENANT,
      },
    ],
  });
  assertEquals(
    await isGuardianLinkedToStudent(db, {
      userId: PARENT,
      studentId: STUDENT,
      tenantId: TENANT,
    }),
    { ok: true, linked: false },
  );
});

Deno.test("INV-TENANCY-001: a link in another tenant never matches", async () => {
  // The service-role client bypasses RLS, so the tenant filter is the ONLY
  // isolation on both hops of the chain.
  const db = fakeDb({
    guardians: [{ id: GUARDIAN_ROW, user_id: PARENT, tenant_id: OTHER_TENANT }],
    student_guardians: [
      {
        id: "sg-1",
        guardian_id: GUARDIAN_ROW,
        student_id: STUDENT,
        tenant_id: OTHER_TENANT,
      },
    ],
    parent_student_links: [
      {
        id: "psl-1",
        parent_id: PARENT,
        student_id: STUDENT,
        tenant_id: OTHER_TENANT,
      },
    ],
  });
  assertEquals(
    await isGuardianLinkedToStudent(db, {
      userId: PARENT,
      studentId: STUDENT,
      tenantId: TENANT,
    }),
    { ok: true, linked: false },
  );
});

Deno.test("INV-CONC-003: a failed guardians read is NOT 'not linked'", async () => {
  const db = fakeDb({
    errors: { guardians: { message: "guardians timed out" } },
  });
  const outcome = await isGuardianLinkedToStudent(db, {
    userId: PARENT,
    studentId: STUDENT,
    tenantId: TENANT,
  });
  assertEquals(outcome.ok, false);
  assertEquals(db.touched.includes("student_guardians"), false);
});

Deno.test("INV-CONC-003: a failed student_guardians read is NOT 'not linked'", async () => {
  const db = fakeDb({
    guardians: [{ id: GUARDIAN_ROW, user_id: PARENT, tenant_id: TENANT }],
    errors: { student_guardians: { message: "student_guardians timed out" } },
  });
  assertEquals(
    (await isGuardianLinkedToStudent(db, {
      userId: PARENT,
      studentId: STUDENT,
      tenantId: TENANT,
    })).ok,
    false,
  );
});

Deno.test("INV-CONC-003: a failed legacy read is NOT 'not linked'", async () => {
  const db = fakeDb({
    guardians: [],
    errors: { parent_student_links: { message: "legacy table timed out" } },
  });
  assertEquals(
    (await isGuardianLinkedToStudent(db, {
      userId: PARENT,
      studentId: STUDENT,
      tenantId: TENANT,
    })).ok,
    false,
  );
});

Deno.test("WIRING: all three report/receipt functions use the shared helper", async () => {
  for (
    const fn of [
      "generate-report-card",
      "generate-student-report",
      "generate-receipt-pdf",
    ]
  ) {
    const src = await Deno.readTextFile(
      new URL(`../${fn}/index.ts`, import.meta.url),
    );
    const code = src.split("\n").filter((line) => !line.trim().startsWith("//"))
      .join("\n");
    assertEquals(
      code.includes("isGuardianLinkedToStudent("),
      true,
      `${fn} must prove guardianship through the shared helper`,
    );
    assertEquals(
      /\.from\(\s*["']parent_student_links["']\s*\)/.test(code),
      false,
      `${fn} must not read the legacy link table directly`,
    );
  }
});
