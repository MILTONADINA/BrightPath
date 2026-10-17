// F1142 — admitted-student rollback vs. the LIVE foreign-key graph.
//
// The fake client below is not a generic stub: it enforces the two constraints
// from supabase/migrations/20260117000000_baseline.sql that decide this bug —
//   line 12738: profiles.id         -> auth.users.id ON DELETE CASCADE
//   line 13389: students.profile_id -> profiles.id   ON DELETE NO ACTION
// so deleting the Auth identity while an admitted-student row exists is rejected
// exactly as Postgres rejects it. The existing rollback tests mock deleteUser as
// always succeeding, which is why this was invisible.
//
// Run: deno test --no-lock --no-check --allow-all \
//   supabase/functions/bulk-create-users/student-rollback_test.ts
import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  type ProvisioningCleanupClient,
  ProvisioningRollbackError,
  rollbackProvisionedUser,
} from "../_shared/provisioning-rollback.ts";
import {
  rollbackProvisionedUserWithStudent,
  STUDENT_PRE_DELETE_STEP,
} from "./student-rollback.ts";

// Distinctly tagged fixtures: a value read from the wrong table/tenant cannot
// coincidentally look right.
const TENANT = "tenant-alpha-F1142";
const OTHER_TENANT = "tenant-beta-F1142";
const USER = "auth-user-admitted-F1142";
const OTHER_USER = "auth-user-unrelated-F1142";
const STUDENT_ROW = "students-row-admitted-F1142";
const OTHER_STUDENT_ROW = "students-row-unrelated-F1142";

const FK_VIOLATION =
  'update or delete on table "profiles" violates foreign key constraint ' +
  '"students_profile_id_fkey" on table "students"';

type Row = Record<string, unknown>;

interface Seed {
  students?: Row[];
  profiles?: Row[];
  user_roles?: Row[];
  authUsers?: string[];
  auditInsertError?: { message: string };
}

function fkFaithfulClient(seed: Seed = {}) {
  const tables: Record<string, Row[]> = {
    students: [...(seed.students ?? [])],
    profiles: [...(seed.profiles ?? [])],
    user_roles: [...(seed.user_roles ?? [])],
    users: [],
    guardians: [],
    staff: [],
  };
  const authUsers = new Set<string>(seed.authUsers ?? [USER]);
  const audits = new Map<string, Row>();
  const log: string[] = [];

  const matches = (row: Row, filters: Row) =>
    Object.entries(filters).every(([column, value]) => row[column] === value);

  function runDelete(table: string, filters: Row) {
    log.push(
      `${table}:delete:${
        Object.entries(filters).map(([k, v]) => `${k}=${v}`).join(",")
      }`,
    );
    const rows = tables[table] ?? [];
    const matched = rows.filter((row) => matches(row, filters));
    // students.profile_id -> profiles.id ON DELETE NO ACTION
    if (table === "profiles") {
      const blocked = matched.some((profile) =>
        tables.students.some((student) => student.profile_id === profile.id)
      );
      if (blocked) return { data: null, error: { message: FK_VIOLATION } };
    }
    tables[table] = rows.filter((row) => !matched.includes(row));
    return { data: matched.map((row) => ({ id: row.id })), error: null };
  }

  function deleteBuilder(table: string) {
    const filters: Row = {};
    // deno-lint-ignore no-explicit-any
    const builder: any = {
      eq(column: string, value: unknown) {
        filters[column] = value;
        return builder;
      },
      select(_columns: string) {
        return Promise.resolve(runDelete(table, filters));
      },
      // The shared helper awaits the builder straight after its second .eq().
      // deno-lint-ignore no-explicit-any
      then(onFulfilled: any, onRejected: any) {
        return Promise.resolve(runDelete(table, filters)).then(
          onFulfilled,
          onRejected,
        );
      },
    };
    return builder;
  }

  function auditTable() {
    return {
      insert(row: Row) {
        const id = String(row.id);
        log.push(`audit:insert:${id}`);
        const duplicate = audits.has(id);
        if (!duplicate && !seed.auditInsertError) audits.set(id, { ...row });
        return {
          select(_columns: string) {
            return {
              single() {
                if (seed.auditInsertError) {
                  return Promise.resolve({
                    data: null,
                    error: seed.auditInsertError,
                  });
                }
                if (duplicate) {
                  return Promise.resolve({
                    data: null,
                    error: {
                      message:
                        'duplicate key value violates unique constraint "security_audit_events_pkey"',
                    },
                  });
                }
                return Promise.resolve({ data: { id }, error: null });
              },
            };
          },
        };
      },
      select(_columns: string) {
        const filters: Row = {};
        // deno-lint-ignore no-explicit-any
        const query: any = {
          eq(column: string, value: unknown) {
            filters[column] = value;
            return query;
          },
          maybeSingle() {
            log.push(`audit:recover:${String(filters.id)}`);
            const row = audits.get(String(filters.id));
            return Promise.resolve({
              data: row && matches(row, filters) ? { id: row.id } : null,
              error: null,
            });
          },
        };
        return query;
      },
      update(values: Row) {
        const filters: Row = {};
        // deno-lint-ignore no-explicit-any
        const query: any = {
          eq(column: string, value: unknown) {
            filters[column] = value;
            return query;
          },
          select(_columns: string) {
            log.push(`audit:resolve:${String(filters.id)}`);
            const row = audits.get(String(filters.id));
            if (!row || !matches(row, filters)) {
              return Promise.resolve({ data: [], error: null });
            }
            Object.assign(row, values);
            return Promise.resolve({ data: [{ id: row.id }], error: null });
          },
        };
        return query;
      },
    };
  }

  const client: ProvisioningCleanupClient = {
    from(table: string) {
      if (table === "security_audit_events") return auditTable();
      return { delete: () => deleteBuilder(table) };
    },
    auth: {
      admin: {
        updateUserById(userId: string) {
          log.push(`auth:disable:${userId}`);
          return Promise.resolve({ error: null });
        },
        deleteUser(userId: string) {
          log.push(`auth:delete:${userId}`);
          if (!authUsers.has(userId)) {
            return Promise.resolve({ error: { message: "user not found" } });
          }
          const owned = tables.profiles.filter((profile) =>
            profile.id === userId
          );
          const blocked = owned.some((profile) =>
            tables.students.some((student) => student.profile_id === profile.id)
          );
          // The cascade into profiles is what the students FK rejects.
          if (blocked) {
            return Promise.resolve({ error: { message: FK_VIOLATION } });
          }
          authUsers.delete(userId);
          tables.profiles = tables.profiles.filter((profile) =>
            profile.id !== userId
          );
          return Promise.resolve({ error: null });
        },
      },
    },
  };

  return { client, tables, authUsers, audits, log };
}

function admittedStudentSeed(): Seed {
  return {
    profiles: [{ id: USER, tenant_id: TENANT }],
    user_roles: [{ id: "role-row-F1142", user_id: USER, tenant_id: TENANT }],
    students: [{ id: STUDENT_ROW, profile_id: USER, tenant_id: TENANT }],
  };
}

const ADMITTED_RESOURCES = {
  userId: USER,
  tenantId: TENANT,
  student: true,
  role: true,
  profile: true,
};

// ---------------------------------------------------------------------------
// The defect, stated against the real constraints
// ---------------------------------------------------------------------------

Deno.test("the pre-fix compensation is structurally blocked by the students FK", async () => {
  const { client, tables, authUsers, audits, log } = fkFaithfulClient(
    admittedStudentSeed(),
  );

  // This is exactly what index.ts used to do at line 423.
  const error = await assertRejects(
    () => rollbackProvisionedUser(client, ADMITTED_RESOURCES),
    ProvisioningRollbackError,
    "auth",
  );
  assertEquals(error.failedSteps, ["auth"]);

  // Nothing was cleaned up: the invitee keeps an undisclosed password with no
  // setup email, and a retry now dies on duplicate Auth creation.
  assertEquals(authUsers.has(USER), true);
  assertEquals(tables.students.length, 1);
  assertEquals(tables.profiles.length, 1);
  assertEquals(tables.user_roles.length, 1);
  assert(
    log.includes(`auth:delete:${USER}`),
    "the auth gate must have been tried",
  );
  assertEquals(audits.size, 1);
  assertEquals([...audits.values()][0].resolved, false);
});

// ---------------------------------------------------------------------------
// REGRESSION — fails whenever the student row is not removed before auth
// ---------------------------------------------------------------------------

Deno.test("REGRESSION: the admitted-student rollback now completes against the real FKs", async () => {
  const { client, tables, authUsers, audits, log } = fkFaithfulClient(
    admittedStudentSeed(),
  );

  await rollbackProvisionedUserWithStudent(client, ADMITTED_RESOURCES);

  assertEquals(tables.students, []);
  assertEquals(tables.profiles, []);
  assertEquals(tables.user_roles, []);
  assertEquals(authUsers.has(USER), false);

  // The blocking child row must go BEFORE the irreversible auth gate.
  assert(log.length > 0, "the compensation must have done something");
  const studentDelete = log.findIndex((entry) =>
    entry.startsWith("students:delete:")
  );
  const authDisable = log.indexOf(`auth:disable:${USER}`);
  const authDelete = log.indexOf(`auth:delete:${USER}`);
  assert(studentDelete >= 0, `no students delete in ${JSON.stringify(log)}`);
  assert(authDisable >= 0, `no auth disable in ${JSON.stringify(log)}`);
  assert(authDelete >= 0, `no auth delete in ${JSON.stringify(log)}`);
  assert(
    authDisable < studentDelete,
    `auth must be non-loginable before student deletion: ${
      JSON.stringify(log)
    }`,
  );
  assert(
    studentDelete < authDelete,
    `students must be deleted before auth: ${JSON.stringify(log)}`,
  );

  // The student delete is doubly scoped, like every other cleanup delete.
  assertEquals(
    log[studentDelete],
    `students:delete:profile_id=${USER},tenant_id=${TENANT}`,
  );

  // One durable repair item, written before the first destructive step and
  // resolved at the end.
  assertEquals(audits.size, 1);
  const audit = [...audits.values()][0];
  assertEquals(audit.resolved, true);
  assertEquals(audit.tenant_id, TENANT);
  assertEquals(
    (audit.metadata as { resources: string[] }).resources.includes("student"),
    true,
  );
  assert(
    log.indexOf(`audit:insert:${audit.id}`) < studentDelete,
    `the repair item must precede the student delete: ${JSON.stringify(log)}`,
  );
});

Deno.test("REGRESSION: a student row outside the caller's tenant is never deleted, and the failure is loud", async () => {
  const { client, tables, authUsers, audits, log } = fkFaithfulClient({
    profiles: [{ id: USER, tenant_id: TENANT }],
    user_roles: [{ id: "role-row-F1142", user_id: USER, tenant_id: TENANT }],
    // Same profile, a DIFFERENT tenant: the tenant-scoped delete must not match.
    students: [{ id: STUDENT_ROW, profile_id: USER, tenant_id: OTHER_TENANT }],
  });

  await assertRejects(
    () => rollbackProvisionedUserWithStudent(client, ADMITTED_RESOURCES),
    ProvisioningRollbackError,
  );

  assertEquals(tables.students.length, 1);
  assertEquals(tables.students[0].tenant_id, OTHER_TENANT);
  assertEquals(authUsers.has(USER), true);
  assert(log.length > 0, "the compensation must have been attempted");
  assertEquals(audits.size, 1);
  // The repair item stays open for reconciliation.
  assertEquals([...audits.values()][0].resolved, false);
});

// ---------------------------------------------------------------------------
// PRESERVATION — the legitimate compensation paths must keep working
// ---------------------------------------------------------------------------

Deno.test("PRESERVATION: a rollback with no student row never touches the students table", async () => {
  const { client, tables, authUsers, audits, log } = fkFaithfulClient({
    profiles: [{ id: USER, tenant_id: TENANT }],
    user_roles: [{ id: "role-row-F1142", user_id: USER, tenant_id: TENANT }],
    // Another account's admitted student — a speculative delete would be a
    // catastrophe, and a "delete then require rows" guard would fail here.
    students: [{
      id: OTHER_STUDENT_ROW,
      profile_id: OTHER_USER,
      tenant_id: TENANT,
    }],
  });

  // The real "profile insert failed" / "role insert failed" shape.
  await rollbackProvisionedUserWithStudent(client, {
    userId: USER,
    tenantId: TENANT,
    role: true,
    profile: true,
  });

  assertEquals(authUsers.has(USER), false);
  assertEquals(tables.profiles, []);
  assertEquals(tables.user_roles, []);
  assert(tables.students.length > 0, "the unrelated student row must survive");
  assertEquals(tables.students[0].id, OTHER_STUDENT_ROW);
  assert(log.length > 0, "the compensation must have run");
  assertEquals(
    log.filter((entry) => entry.startsWith("students:delete:")),
    [],
  );
  assertEquals(audits.size, 1);
  assertEquals([...audits.values()][0].resolved, true);
});

Deno.test("PRESERVATION: only this account's student row is removed", async () => {
  const seed = admittedStudentSeed();
  seed.students = [
    ...(seed.students ?? []),
    { id: OTHER_STUDENT_ROW, profile_id: OTHER_USER, tenant_id: TENANT },
  ];
  const { client, tables } = fkFaithfulClient(seed);

  await rollbackProvisionedUserWithStudent(client, ADMITTED_RESOURCES);

  assert(
    tables.students.length > 0,
    "the other account's student must survive",
  );
  assertEquals(tables.students.map((row) => row.id), [OTHER_STUDENT_ROW]);
});

Deno.test("PRESERVATION: nothing is destroyed unless the repair item was persisted", async () => {
  const seed = admittedStudentSeed();
  seed.auditInsertError = { message: "audit insert failed" };
  const { client, tables, authUsers, log } = fkFaithfulClient(seed);

  const error = await assertRejects(
    () => rollbackProvisionedUserWithStudent(client, ADMITTED_RESOURCES),
    ProvisioningRollbackError,
    "cleanup_audit",
  );
  assertEquals(error.failedSteps, ["cleanup_audit"]);

  assertEquals(tables.students.length, 1);
  assertEquals(authUsers.has(USER), true);
  assert(log.length > 0, "the audit insert must have been attempted");
  assertEquals(
    log.filter((entry) =>
      entry.startsWith("students:delete:") || entry.startsWith("auth:delete:")
    ),
    [],
  );
});

Deno.test("the failed step names the blocking student row when auth is reachable", () => {
  // Guard the exported contract used by the loud-failure path above.
  assertEquals(STUDENT_PRE_DELETE_STEP, "students_before_auth");
});

// ---------------------------------------------------------------------------
// WIRING — a revert of the CALL SITE must not pass while this module sits idle
// ---------------------------------------------------------------------------

Deno.test("index.ts routes every compensation through the FK-ordered wrapper", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assert(
    src.includes('from "./student-rollback.ts"'),
    "index.ts must import the FK-ordered rollback wrapper",
  );
  const wrapped = src.match(/rollbackProvisionedUserWithStudent\(supabase,/g) ??
    [];
  assert(
    wrapped.length > 0,
    "index.ts must call rollbackProvisionedUserWithStudent",
  );
  // Any direct call re-introduces the auth-before-students ordering.
  assert(
    !/[^h]rollbackProvisionedUser\(supabase,/.test(src),
    "index.ts must never call rollbackProvisionedUser directly",
  );
  // Every rollback site, including the catch-all with `provisioned`, is wrapped.
  const sites = src.match(/rollbackProvisionedUser\w*\(supabase,/g) ?? [];
  assert(sites.length > 0, "there must be rollback sites to check");
  for (const site of sites) {
    assert(
      site.includes("rollbackProvisionedUserWithStudent("),
      `unwrapped rollback site: ${site}`,
    );
  }
});
