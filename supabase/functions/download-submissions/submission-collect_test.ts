// Regression + preservation tests for the submission-archive collection layer.
//
// F1161 (HIGH, cross-tenant child read): assignment_submissions was read by
// `assignment_id` + `status` only, under the service-role key (RLS bypassed),
// with students/submission_files pulled in through unscoped embeds. Because
// authenticated users may INSERT assignment_submissions (RLS only checks the
// row's OWN tenant_id) and no composite (tenant_id, assignment_id) FK exists, a
// tenant-B caller could plant a submission + files against a tenant-A
// assignment id and have them delivered inside tenant A's ZIP.
//
// F1162 (HIGH, silent truncation): the same read had no ordering, no range and
// no completeness signal while supabase/config.toml sets `max_rows = 1000`, so
// an assignment with >1,000 submissions produced an incomplete archive returned
// as HTTP 200.
//
// The fake PostgREST client below mirrors the two behaviours that made both bugs
// invisible: it enforces the max_rows ceiling on every response, and it returns
// rows in an UNSTABLE order when a query does not ask for one (as Postgres does
// without ORDER BY), so paging an unordered query loses rows.
//
// Run: deno test --no-lock --no-check --allow-all \
//   supabase/functions/download-submissions/submission-collect_test.ts
import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  collectStableSubmissionArchiveInput,
  collectSubmissionArchiveInput,
  SUBMISSION_ID_BATCH,
  SUBMISSION_PAGE_SIZE,
  submissionStudentLabel,
} from "./submission-collect.ts";

// Distinctly tagged fixtures: a value from the wrong tenant/table can never
// coincidentally match an expectation.
const TENANT_A = "tenant-A-1111-1111";
const TENANT_B = "tenant-B-9999-9999";
const ASSIGNMENT_A = "assign-A-ALPHA";
const ASSIGNMENT_OTHER = "assign-A-OMEGA";
const FOREIGN_NAME = "FOREIGN_TENANT_B_STUDENT";
const FOREIGN_FILE = "TENANT_B_LEAK.pdf";

type Row = Record<string, unknown>;

interface FakeCall {
  table: string;
  select: string;
  eq: Array<[string, unknown]>;
  inFilters: Array<[string, readonly unknown[]]>;
  order: string | null;
  range: [number, number] | null;
}

interface FakeOptions {
  /** PostgREST `max_rows` (supabase/config.toml). */
  maxRows?: number;
  /** Return a truthy error to fail the nth (0-based) call against a table. */
  failAt?: (call: FakeCall, indexForTable: number) => unknown;
}

function fakeDb(tables: Record<string, Row[]>, options: FakeOptions = {}) {
  const maxRows = options.maxRows ?? 1000;
  const calls: FakeCall[] = [];
  const seenPerTable = new Map<string, number>();

  function run(state: FakeCall): { data: Row[] | null; error: unknown } {
    calls.push(state);
    const seq = seenPerTable.get(state.table) ?? 0;
    seenPerTable.set(state.table, seq + 1);

    const injected = options.failAt?.(state, seq);
    if (injected) return { data: null, error: injected };

    let rows = (tables[state.table] ?? []).slice();
    for (const [column, value] of state.eq) {
      rows = rows.filter((row) => row[column] === value);
    }
    for (const [column, values] of state.inFilters) {
      rows = rows.filter((row) => values.includes(row[column]));
    }
    if (state.order) {
      const key = state.order;
      rows.sort((left, right) =>
        String(left[key]).localeCompare(String(right[key]))
      );
    } else if (rows.length > 0) {
      // No ORDER BY -> no stable order across requests. Rotating per call is
      // exactly what makes offset paging lose rows in production.
      const rotate = (seq * 7) % rows.length;
      rows = rows.slice(rotate).concat(rows.slice(0, rotate));
    }
    const page = state.range
      ? rows.slice(state.range[0], state.range[1] + 1)
      : rows;
    return { data: page.slice(0, maxRows), error: null };
  }

  const db = {
    calls,
    callsFor(table: string) {
      return calls.filter((call) => call.table === table);
    },
    from(table: string) {
      const state: FakeCall = {
        table,
        select: "",
        eq: [],
        inFilters: [],
        order: null,
        range: null,
      };
      const builder = {
        select(columns: string) {
          state.select = columns;
          return builder;
        },
        eq(column: string, value: unknown) {
          state.eq.push([column, value]);
          return builder;
        },
        in(column: string, values: readonly unknown[]) {
          state.inFilters.push([column, values]);
          return builder;
        },
        order(column: string, _options: { ascending: boolean }) {
          state.order = column;
          return builder;
        },
        range(from: number, to: number) {
          state.range = [from, to];
          return builder;
        },
        // deno-lint-ignore no-explicit-any
        then(resolve: any, reject: any) {
          return Promise.resolve(run(state)).then(resolve, reject);
        },
      };
      return builder;
    },
  };
  return db;
}

function submission(overrides: Row): Row {
  return {
    tenant_id: TENANT_A,
    assignment_id: ASSIGNMENT_A,
    status: "submitted",
    submission_text: null,
    file_urls: [],
    submitted_at: "2026-08-01T09:00:00Z",
    ...overrides,
  };
}

function ordinaryTables(): Record<string, Row[]> {
  return {
    assignment_submissions: [
      submission({
        id: "sub-A-1",
        student_id: "stu-A-1",
        submission_text: "ALPHA_ONE_TEXT",
        file_urls: ["https://files.example.test/canonical-one.pdf"],
      }),
      submission({ id: "sub-A-2", student_id: "stu-A-2", status: "graded" }),
      submission({ id: "sub-A-3", student_id: "stu-A-3", status: "late" }),
      // Excluded: still a draft.
      submission({ id: "sub-A-DRAFT", student_id: "stu-A-1", status: "draft" }),
      // Excluded: a different assignment.
      submission({
        id: "sub-A-OTHER",
        student_id: "stu-A-2",
        assignment_id: ASSIGNMENT_OTHER,
      }),
    ],
    students: [
      {
        id: "stu-A-1",
        tenant_id: TENANT_A,
        admission_number: "ADM-A-0001",
        first_name: "Alpha Legit",
        last_name: "One",
      },
      {
        id: "stu-A-2",
        tenant_id: TENANT_A,
        admission_number: "ADM-A-0002",
        first_name: "Alpha Legit",
        last_name: "Two",
      },
      {
        id: "stu-A-3",
        tenant_id: TENANT_A,
        admission_number: "ADM-A-0003",
        // Withdrawn student: academic history is retained by design.
        deleted_at: "2026-05-01T00:00:00Z",
        first_name: "Alpha Withdrawn",
        last_name: "Three",
      },
    ],
    submission_files: [
      {
        id: "file-A-1",
        tenant_id: TENANT_A,
        submission_id: "sub-A-1",
        file_name: "alpha_one_essay.pdf",
        file_path: "uploads/a/one.pdf",
        file_size: 100,
      },
      {
        id: "file-A-2",
        tenant_id: TENANT_A,
        submission_id: "sub-A-1",
        file_name: "alpha_one_appendix.pdf",
        file_path: "uploads/a/appendix.pdf",
        file_size: 200,
      },
      {
        id: "file-A-3",
        tenant_id: TENANT_A,
        submission_id: "sub-A-3",
        file_name: "alpha_three_scan.jpg",
        file_path: "uploads/a/three.jpg",
        file_size: 300,
      },
    ],
  };
}

// ---------------------------------------------------------------- preservation

Deno.test("PRESERVATION: an ordinary assignment archives every submitted row, its student and its files", async () => {
  const db = fakeDb(ordinaryTables());
  const input = await collectSubmissionArchiveInput(db, {
    tenantId: TENANT_A,
    assignmentId: ASSIGNMENT_A,
  });

  assert(input.submissions.length > 0, "archive must not be empty");
  assertEquals(input.submissions.map((s) => s.id), [
    "sub-A-1",
    "sub-A-2",
    "sub-A-3",
  ]);
  assertEquals(input.submissions[0].submission_text, "ALPHA_ONE_TEXT");
  assertEquals(input.submissions[0].file_urls, [
    "https://files.example.test/canonical-one.pdf",
  ]);

  assertEquals(input.students.size, 3);
  assertEquals(
    submissionStudentLabel(input.students.get("stu-A-1")),
    { name: "Alpha Legit One", admissionNumber: "ADM-A-0001" },
  );
  assertEquals(
    submissionStudentLabel(input.students.get("stu-A-2")),
    { name: "Alpha Legit Two", admissionNumber: "ADM-A-0002" },
  );

  const oneFiles = input.filesBySubmission.get("sub-A-1") ?? [];
  assert(oneFiles.length > 0, "sub-A-1 must keep its attachments");
  // Attachment order follows the deterministic id ordering of the files read.
  assertEquals(oneFiles.map((f) => f.file_name), [
    "alpha_one_essay.pdf",
    "alpha_one_appendix.pdf",
  ]);
  assertEquals(
    (input.filesBySubmission.get("sub-A-3") ?? []).map((f) => f.file_path),
    ["uploads/a/three.jpg"],
  );
  assertEquals(input.filesBySubmission.get("sub-A-2"), undefined);
});

Deno.test("archive materialization restarts when submissions change between passes", async () => {
  const tables = ordinaryTables();
  const db = fakeDb(tables, {
    failAt: (call, index) => {
      if (call.table === "assignment_submissions" && index === 1) {
        tables.assignment_submissions[0].submission_text = "UPDATED_TEXT";
      }
      return null;
    },
  });
  const input = await collectStableSubmissionArchiveInput(db, {
    tenantId: TENANT_A,
    assignmentId: ASSIGNMENT_A,
  });
  assertEquals(input.submissions[0].submission_text, "UPDATED_TEXT");
  assertEquals(db.callsFor("assignment_submissions").length, 3);
});

Deno.test("continuously changing archive generations fail closed", async () => {
  const tables = ordinaryTables();
  const db = fakeDb(tables, {
    failAt: (call, index) => {
      if (call.table === "assignment_submissions") {
        tables.assignment_submissions[0].submission_text = `version-${index}`;
      }
      return null;
    },
  });
  await assertRejects(
    () =>
      collectStableSubmissionArchiveInput(db, {
        tenantId: TENANT_A,
        assignmentId: ASSIGNMENT_A,
      }),
    Error,
    "changed while it was being materialized",
  );
});

Deno.test("PRESERVATION: a withdrawn (soft-deleted) student keeps their real name in the archive", async () => {
  const db = fakeDb(ordinaryTables());
  const input = await collectSubmissionArchiveInput(db, {
    tenantId: TENANT_A,
    assignmentId: ASSIGNMENT_A,
  });
  const withdrawn = input.students.get("stu-A-3");
  assert(withdrawn, "withdrawn student's row must still be resolved");
  assertEquals(
    submissionStudentLabel(withdrawn),
    { name: "Alpha Withdrawn Three", admissionNumber: "ADM-A-0003" },
  );
});

Deno.test("PRESERVATION: a genuinely empty assignment renders as empty, not as an error", async () => {
  const db = fakeDb(ordinaryTables());
  const input = await collectSubmissionArchiveInput(db, {
    tenantId: TENANT_A,
    assignmentId: "assign-A-WITH-NO-SUBMISSIONS",
  });

  assertEquals(input.submissions, []);
  assertEquals(input.students.size, 0);
  assertEquals(input.filesBySubmission.size, 0);
  // No child reads at all when there is no parent row.
  assertEquals(db.callsFor("students").length, 0);
  assertEquals(db.callsFor("submission_files").length, 0);
  assert(db.callsFor("assignment_submissions").length > 0);
});

Deno.test("PRESERVATION: the submissions read stays deterministic and tenant-scoped", async () => {
  const db = fakeDb(ordinaryTables());
  await collectSubmissionArchiveInput(db, {
    tenantId: TENANT_A,
    assignmentId: ASSIGNMENT_A,
  });
  const [call] = db.callsFor("assignment_submissions");
  assert(call, "submissions must be queried");
  assertEquals(call.order, "id");
  assertEquals(call.range, [0, SUBMISSION_PAGE_SIZE - 1]);
  assert(
    call.eq.some(([c, v]) => c === "tenant_id" && v === TENANT_A),
    "submissions read must carry the caller's tenant predicate",
  );
  assert(
    call.eq.some(([c, v]) => c === "assignment_id" && v === ASSIGNMENT_A),
  );
  assert(
    call.select.includes("tenant_id"),
    "tenant_id must be projected so ownership can be re-asserted on the rows",
  );
  assert(
    SUBMISSION_PAGE_SIZE < 1000,
    "page size must stay under PostgREST max_rows so a short page is authoritative",
  );
});

// ------------------------------------------------------- regression: F1161

Deno.test("F1161: a planted cross-tenant submission never reaches the archive", async () => {
  const tables = ordinaryTables();
  tables.assignment_submissions.push(
    // Insertable by a tenant-B caller: own tenant_id, tenant-A assignment id.
    submission({
      id: "sub-B-PLANTED",
      tenant_id: TENANT_B,
      student_id: "stu-B-FOREIGN",
      submission_text: "PLANTED_TENANT_B_TEXT",
    }),
  );
  tables.students.push({
    id: "stu-B-FOREIGN",
    tenant_id: TENANT_B,
    admission_number: "ADM-B-9999",
    first_name: FOREIGN_NAME,
    last_name: "",
  });
  tables.submission_files.push(
    // Foreign file hung off the PLANTED submission …
    {
      id: "file-B-1",
      tenant_id: TENANT_B,
      submission_id: "sub-B-PLANTED",
      file_name: FOREIGN_FILE,
      file_path: "uploads/b/leak.pdf",
      file_size: 1,
    },
    // … and one hung off a LEGITIMATE tenant-A submission (mismatched FK).
    {
      id: "file-B-2",
      tenant_id: TENANT_B,
      submission_id: "sub-A-1",
      file_name: FOREIGN_FILE,
      file_path: "uploads/b/injected.pdf",
      file_size: 1,
    },
  );

  const db = fakeDb(tables);
  const input = await collectSubmissionArchiveInput(db, {
    tenantId: TENANT_A,
    assignmentId: ASSIGNMENT_A,
  });

  assert(input.submissions.length > 0, "legitimate submissions must survive");
  assertEquals(input.submissions.map((s) => s.id), [
    "sub-A-1",
    "sub-A-2",
    "sub-A-3",
  ]);
  for (const row of input.submissions) assertEquals(row.tenant_id, TENANT_A);
  assertEquals(input.students.get("stu-B-FOREIGN"), undefined);

  // The mismatched-FK file must not be injected into the tenant-A submission.
  const oneFiles = input.filesBySubmission.get("sub-A-1") ?? [];
  assert(oneFiles.length > 0, "legitimate attachments must survive");
  assertEquals(oneFiles.map((f) => f.id), ["file-A-2", "file-A-1"].sort());
  assertEquals(input.filesBySubmission.get("sub-B-PLANTED"), undefined);

  const serialized = JSON.stringify({
    submissions: input.submissions,
    students: [...input.students.values()],
    files: [...input.filesBySubmission.values()].flat(),
  });
  assert(
    !serialized.includes(FOREIGN_NAME),
    "foreign student identity must never appear in the archive input",
  );
  assert(!serialized.includes(FOREIGN_FILE));
  assert(!serialized.includes(TENANT_B));
  assert(!serialized.includes("PLANTED_TENANT_B_TEXT"));
});

// ------------------------------------------------------- regression: F1162

Deno.test("F1162: an assignment above PostgREST max_rows is archived completely", async () => {
  const total = 1001;
  const submissions: Row[] = [];
  const students: Row[] = [];
  const files: Row[] = [];
  for (let i = 0; i < total; i++) {
    const key = String(i).padStart(4, "0");
    submissions.push(
      submission({ id: `sub-A-${key}`, student_id: `stu-A-${key}` }),
    );
    students.push({
      id: `stu-A-${key}`,
      tenant_id: TENANT_A,
      admission_number: `ADM-A-${key}`,
      first_name: "Alpha Legit",
      last_name: key,
    });
    files.push({
      id: `file-A-${key}`,
      tenant_id: TENANT_A,
      submission_id: `sub-A-${key}`,
      file_name: `alpha_${key}.pdf`,
      file_path: `uploads/a/${key}.pdf`,
      file_size: 1,
    });
  }

  const db = fakeDb(
    { assignment_submissions: submissions, students, submission_files: files },
    { maxRows: 1000 },
  );
  const input = await collectSubmissionArchiveInput(db, {
    tenantId: TENANT_A,
    assignmentId: ASSIGNMENT_A,
  });

  assert(input.submissions.length > 0);
  assertEquals(input.submissions.length, total);
  assertEquals(new Set(input.submissions.map((s) => s.id)).size, total);
  // The rows a single capped read would have dropped.
  assertEquals(input.submissions[total - 1].id, "sub-A-1000");
  assert(
    input.submissions.some((s) => s.id === "sub-A-0999"),
    "the row sitting exactly on the max_rows ceiling must be present",
  );

  // Every late student and attachment came along too.
  assertEquals(input.students.size, total);
  assertEquals(
    submissionStudentLabel(input.students.get("stu-A-1000")).name,
    "Alpha Legit 1000",
  );
  assertEquals(input.filesBySubmission.size, total);
  assertEquals(
    (input.filesBySubmission.get("sub-A-1000") ?? []).map((f) => f.file_name),
    ["alpha_1000.pdf"],
  );

  // Paging really happened, in id order, and the child reads were batched.
  const pages = db.callsFor("assignment_submissions");
  assertEquals(pages.map((p) => p.range), [[0, 499], [500, 999], [1000, 1499]]);
  for (const page of pages) assertEquals(page.order, "id");
  assertEquals(
    db.callsFor("students").length,
    Math.ceil(total / SUBMISSION_ID_BATCH),
  );
  assertEquals(
    db.callsFor("submission_files").length,
    Math.ceil(total / SUBMISSION_ID_BATCH),
  );
});

Deno.test("F1162: a failing page fails the archive instead of returning a partial one", async () => {
  const submissions: Row[] = [];
  for (let i = 0; i < 900; i++) {
    submissions.push(submission({ id: `sub-A-${String(i).padStart(4, "0")}` }));
  }
  const db = fakeDb(
    { assignment_submissions: submissions, students: [], submission_files: [] },
    {
      failAt: (call, index) =>
        call.table === "assignment_submissions" && index === 1
          ? { message: "database unavailable" }
          : null,
    },
  );

  await assertRejects(
    () =>
      collectSubmissionArchiveInput(db, {
        tenantId: TENANT_A,
        assignmentId: ASSIGNMENT_A,
      }),
    Error,
    "database unavailable",
  );
});

Deno.test("F1162: a failing CHILD read fails the archive (never an Unknown-student ZIP)", async () => {
  const db = fakeDb(ordinaryTables(), {
    failAt: (call) =>
      call.table === "students" ? { message: "students read failed" } : null,
  });

  await assertRejects(
    () =>
      collectSubmissionArchiveInput(db, {
        tenantId: TENANT_A,
        assignmentId: ASSIGNMENT_A,
      }),
    Error,
    "students read failed",
  );
});

// ----------------------------------------------------------------- label edges

Deno.test("a student row absent from the caller's tenant falls back to Unknown/N-A", () => {
  assertEquals(submissionStudentLabel(undefined), {
    name: "Unknown",
    admissionNumber: "N/A",
  });
  assertEquals(
    submissionStudentLabel({
      id: "stu-A-9",
      tenant_id: TENANT_A,
      admission_number: null,
      first_name: null,
      last_name: null,
    }),
    { name: "Unknown", admissionNumber: "N/A" },
  );
});
