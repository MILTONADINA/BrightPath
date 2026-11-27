// INV-TRUTH-004 — the guardian-row read is the whole population an
// authorization decision is made against, so a capped slice MUST NOT be diffed
// as if it were complete.
//
// THE BUG: `isGuardianLinkedToStudent` read
//
//     .from("guardians").select("id")
//       .eq("user_id", …).eq("tenant_id", …).limit(50)
//
// with no `.order()`, and passed those ids into
// `student_guardians.in("guardian_id", guardianIds)` as if they were every
// guardian row the user owns. PostgREST's order without an ORDER BY is
// unspecified, so if the row linking the caller to the requested student fell
// outside the slice the chain MISSED and the caller was told "not linked" — a
// parent denied their own child's report card / receipt.
//
// The >50 state is reachable: `guardians` has only plain indexes on (user_id)
// and (tenant_id) — no unique constraint on the pair
// (backend/prisma/schema.prisma:2432-2436) — and POST /guardians accepts an
// optional `user_id` (create-guardian.dto.ts:48) that guardians.service.ts
// :30-49 writes straight into `prisma.guardians.create` with no dedup.
//
// The failure direction is a wrong DENIAL, so the fix is to stop answering:
// read one row past the set the check can reason about and, when the read was
// truncated and nothing matched, return `{ ok: false }` — which every caller
// already renders as 503 — instead of a false 403/404.
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/_shared/guardian-link-completeness_test.ts
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  GUARDIAN_ROW_MAX_CANDIDATES,
  GUARDIAN_ROW_SCAN_LIMIT,
  isGuardianLinkedToStudent,
} from "./guardian-link.ts";

const TENANT = "tenant-1";
const PARENT = "auth-user-parent";
const STUDENT = "student-1";

type Row = Record<string, unknown>;

/** PostgREST-faithful: unordered, and `.limit(n)` really truncates. */
function fakeDb(seed: {
  guardians?: Row[];
  student_guardians?: Row[];
  parent_student_links?: Row[];
}) {
  const tables: Record<string, Row[]> = {
    guardians: seed.guardians ?? [],
    student_guardians: seed.student_guardians ?? [],
    parent_student_links: seed.parent_student_links ?? [],
  };
  const limits: Record<string, number[]> = {};

  return {
    limits,
    from(table: string) {
      const eq: Row = {};
      const inFilters: Record<string, unknown[]> = {};
      const matching = () =>
        tables[table].filter((row) =>
          Object.entries(eq).every(([column, value]) =>
            row[column] === value
          ) &&
          Object.entries(inFilters).every(([column, values]) =>
            values.includes(row[column])
          )
        );
      const query = {
        select: () => query,
        eq(column: string, value: unknown) {
          eq[column] = value;
          return query;
        },
        in(column: string, values: unknown[]) {
          inFilters[column] = values;
          return query;
        },
        limit(count: number) {
          (limits[table] ??= []).push(count);
          return { data: matching().slice(0, count), error: null };
        },
        maybeSingle: () => ({ data: matching()[0] ?? null, error: null }),
      };
      return query;
    },
  };
}

/** More guardian rows for one user than the check can see. */
function overflowingGuardianRows(count: number): Row[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `guardian-${i}`,
    user_id: PARENT,
    tenant_id: TENANT,
  }));
}

Deno.test("the scan asks for ONE row past the set it can reason about", () => {
  assertEquals(
    GUARDIAN_ROW_SCAN_LIMIT,
    GUARDIAN_ROW_MAX_CANDIDATES + 1,
    "without a probe row a truncated read is indistinguishable from a full one",
  );
});

Deno.test("INV-TRUTH-004: a truncated MISS is 'undetermined', never 'not linked'", async () => {
  // The real link lives on a guardian row past the slice — exactly the state
  // that used to lock a parent out of their own child's record.
  const db = fakeDb({
    guardians: overflowingGuardianRows(GUARDIAN_ROW_SCAN_LIMIT + 10),
    student_guardians: [
      {
        id: "sg-1",
        guardian_id: `guardian-${GUARDIAN_ROW_SCAN_LIMIT + 5}`,
        student_id: STUDENT,
        tenant_id: TENANT,
      },
    ],
  });

  const outcome = await isGuardianLinkedToStudent(db, {
    userId: PARENT,
    studentId: STUDENT,
    tenantId: TENANT,
  });

  assertEquals(
    outcome.ok,
    false,
    "an unprovable denial must be surfaced as an outage (503), not a 403/404",
  );
  assertEquals(db.limits.guardians, [GUARDIAN_ROW_SCAN_LIMIT]);
});

Deno.test("a HIT inside a truncated read is still definitive and grants access", async () => {
  // Truncation only invalidates a MISS. A parent whose link is visible must not
  // be pushed into a 503 by the fix.
  const db = fakeDb({
    guardians: overflowingGuardianRows(GUARDIAN_ROW_SCAN_LIMIT + 10),
    student_guardians: [
      {
        id: "sg-1",
        guardian_id: "guardian-0",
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

Deno.test("a legacy grant still rescues a truncated canonical read", async () => {
  // Pre-migration rows are real grants; a truncated canonical read must not
  // shadow them into a 503.
  const db = fakeDb({
    guardians: overflowingGuardianRows(GUARDIAN_ROW_SCAN_LIMIT + 3),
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

Deno.test("PRESERVATION: a complete read still answers a genuine stranger", async () => {
  // The fix must not turn every non-guardian into a 503.
  const db = fakeDb({
    guardians: [{ id: "guardian-0", user_id: PARENT, tenant_id: TENANT }],
    student_guardians: [
      {
        id: "sg-1",
        guardian_id: "guardian-0",
        student_id: "some-other-student",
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
