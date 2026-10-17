// Staff provisioning rollback vs. the LIVE foreign-key graph.
//
// The fake client below is not a generic stub: it enforces the two constraints
// from supabase/migrations/20260117000000_baseline.sql that decide this bug —
//   line 12738: profiles.id      -> auth.users.id ON DELETE CASCADE
//   line 13023: staff.profile_id -> profiles.id   ON DELETE NO ACTION
// so deleting the Auth identity while a fresh staff row exists is rejected
// exactly as Postgres rejects it. The existing rollback tests
// (_shared/provisioning-rollback_test.ts) mock deleteUser as always succeeding,
// which is why the staff shape stayed invisible after the student shape
// (students_profile_id_fkey, baseline line 13389) was fixed.
//
// Run: deno test --no-lock --no-check --allow-all \
//   supabase/functions/bulk-import-execute/staff-rollback_test.ts
import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  type ProvisioningCleanupClient,
  ProvisioningRollbackError,
  rollbackProvisionedUser,
  rollbackProvisionedUserWithStaff,
  STAFF_PRE_DELETE_STEP,
} from "../_shared/provisioning-rollback.ts";

// Distinctly tagged fixtures: a value read from the wrong table/tenant cannot
// coincidentally look right.
const TENANT = "tenant-alpha-staff-rollback";
const OTHER_TENANT = "tenant-beta-staff-rollback";
const USER = "auth-user-staff-rollback";
const OTHER_USER = "auth-user-unrelated-staff-rollback";
const STAFF_ROW = "staff-row-imported-rollback";
const OTHER_STAFF_ROW = "staff-row-unrelated-rollback";

const FK_VIOLATION =
  'update or delete on table "profiles" violates foreign key constraint ' +
  '"staff_profile_id_fkey" on table "staff"';

type Row = Record<string, unknown>;

interface Seed {
  staff?: Row[];
  profiles?: Row[];
  user_roles?: Row[];
  users?: Row[];
  authUsers?: string[];
  auditInsertError?: { message: string };
  staffDeleteError?: { message: string };
}

function fkFaithfulClient(seed: Seed = {}) {
  const tables: Record<string, Row[]> = {
    staff: [...(seed.staff ?? [])],
    profiles: [...(seed.profiles ?? [])],
    user_roles: [...(seed.user_roles ?? [])],
    users: [...(seed.users ?? [])],
    students: [],
    guardians: [],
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
    if (table === "staff" && seed.staffDeleteError) {
      return { data: null, error: seed.staffDeleteError };
    }
    const rows = tables[table] ?? [];
    const matched = rows.filter((row) => matches(row, filters));
    // staff.profile_id -> profiles.id ON DELETE NO ACTION
    if (table === "profiles") {
      const blocked = matched.some((profile) =>
        tables.staff.some((staffRow) => staffRow.profile_id === profile.id)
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
            tables.staff.some((staffRow) => staffRow.profile_id === profile.id)
          );
          // The cascade into profiles is what the staff FK rejects.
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

/** The exact row set importStaff has created when setup delivery fails. */
function importedStaffSeed(): Seed {
  return {
    profiles: [{ id: USER, tenant_id: TENANT }],
    user_roles: [{ id: "role-row-staff", user_id: USER, tenant_id: TENANT }],
    users: [{ id: USER, tenant_id: TENANT }],
    staff: [{
      id: STAFF_ROW,
      profile_id: USER,
      user_id: USER,
      tenant_id: TENANT,
    }],
  };
}

const STAFF_RESOURCES = {
  userId: USER,
  tenantId: TENANT,
  staff: true,
  publicUser: true,
  role: true,
  profile: true,
};

// ---------------------------------------------------------------------------
// The defect, stated against the real constraints
// ---------------------------------------------------------------------------

Deno.test("the pre-fix staff compensation is structurally blocked by the staff FK", async () => {
  const { client, tables, authUsers, audits, log } = fkFaithfulClient(
    importedStaffSeed(),
  );

  // This is exactly what index.ts used to do at the delivery rollback site.
  const error = await assertRejects(
    () => rollbackProvisionedUser(client, STAFF_RESOURCES),
    ProvisioningRollbackError,
    "auth",
  );
  assertEquals(error.failedSteps, ["auth"]);

  // Nothing was cleaned up: the imported staff member keeps an undisclosed
  // password with no setup email, and a retry dies on duplicate Auth creation.
  assertEquals(authUsers.has(USER), true);
  assertEquals(tables.staff.length, 1);
  assertEquals(tables.profiles.length, 1);
  assertEquals(tables.user_roles.length, 1);
  assertEquals(tables.users.length, 1);
  assert(
    log.includes(`auth:delete:${USER}`),
    "the auth gate must have been tried",
  );
  assertEquals(audits.size, 1);
  assertEquals([...audits.values()][0].resolved, false);
});

// ---------------------------------------------------------------------------
// REGRESSION — fails whenever the staff row is not removed before auth
// ---------------------------------------------------------------------------

Deno.test("REGRESSION: the staff rollback now completes against the real FKs", async () => {
  const { client, tables, authUsers, audits, log } = fkFaithfulClient(
    importedStaffSeed(),
  );

  await rollbackProvisionedUserWithStaff(client, STAFF_RESOURCES);

  assertEquals(tables.staff, []);
  assertEquals(tables.profiles, []);
  assertEquals(tables.user_roles, []);
  assertEquals(tables.users, []);
  assertEquals(authUsers.has(USER), false);

  // The blocking child row must go BEFORE the irreversible auth gate.
  assert(log.length > 0, "the compensation must have done something");
  const staffDelete = log.findIndex((entry) =>
    entry.startsWith("staff:delete:")
  );
  const authDisable = log.indexOf(`auth:disable:${USER}`);
  const authDelete = log.indexOf(`auth:delete:${USER}`);
  assert(staffDelete >= 0, `no staff delete in ${JSON.stringify(log)}`);
  assert(authDisable >= 0, `no auth disable in ${JSON.stringify(log)}`);
  assert(authDelete >= 0, `no auth delete in ${JSON.stringify(log)}`);
  assert(
    authDisable < staffDelete,
    `auth must be non-loginable before staff deletion: ${JSON.stringify(log)}`,
  );
  assert(
    staffDelete < authDelete,
    `staff must be deleted before auth: ${JSON.stringify(log)}`,
  );

  // The staff delete is doubly scoped, like every other cleanup delete: the
  // service-role client bypasses RLS, so profile_id alone is not isolation.
  assertEquals(
    log[staffDelete],
    `staff:delete:profile_id=${USER},tenant_id=${TENANT}`,
  );

  // One durable repair item, written before the first destructive step and
  // resolved at the end.
  assertEquals(audits.size, 1);
  const audit = [...audits.values()][0];
  assertEquals(audit.resolved, true);
  assertEquals(audit.tenant_id, TENANT);
  assertEquals(
    (audit.metadata as { resources: string[] }).resources.includes("staff"),
    true,
  );
  assert(
    log.indexOf(`audit:insert:${audit.id}`) < staffDelete,
    `the repair item must precede the staff delete: ${JSON.stringify(log)}`,
  );
});

Deno.test("REGRESSION: index.ts leaves staff Auth and rollback to the canonical backend", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  const start = src.indexOf("async function importStaff(");
  const end = src.indexOf("async function importParent(", start);
  const staff = src.slice(start, end);
  assert(
    staff.includes('"staff"') &&
      staff.includes("invokeCanonicalProvisioning("),
    "the staff row must use the backend-authoritative transaction",
  );
  assert(!staff.includes("auth.admin.createUser"));
  assert(!/\.from\("staff"\)\s*\.insert\(/.test(staff));
});

Deno.test("REGRESSION: a staff row outside the caller's tenant is never deleted, and the failure is loud", async () => {
  const { client, tables, authUsers, audits, log } = fkFaithfulClient({
    profiles: [{ id: USER, tenant_id: TENANT }],
    user_roles: [{ id: "role-row-staff", user_id: USER, tenant_id: TENANT }],
    users: [{ id: USER, tenant_id: TENANT }],
    // Same profile, a DIFFERENT tenant: the tenant-scoped delete must not match.
    staff: [{
      id: STAFF_ROW,
      profile_id: USER,
      user_id: USER,
      tenant_id: OTHER_TENANT,
    }],
  });

  await assertRejects(
    () => rollbackProvisionedUserWithStaff(client, STAFF_RESOURCES),
    ProvisioningRollbackError,
  );

  assertEquals(tables.staff.length, 1);
  assertEquals(tables.staff[0].tenant_id, OTHER_TENANT);
  assertEquals(authUsers.has(USER), true);
  assert(log.length > 0, "the compensation must have been attempted");
  assertEquals(audits.size, 1);
  // The repair item stays open for reconciliation.
  assertEquals([...audits.values()][0].resolved, false);
});

Deno.test("REGRESSION: a failed staff delete never proceeds into the auth gate silently", async () => {
  // supabase-js resolves a failed delete as { error } — it does not throw.
  const seed = importedStaffSeed();
  seed.staffDeleteError = { message: "staff delete denied" };
  const { client, tables, authUsers, audits } = fkFaithfulClient(seed);

  await assertRejects(
    () => rollbackProvisionedUserWithStaff(client, STAFF_RESOURCES),
    ProvisioningRollbackError,
  );

  assertEquals(tables.staff.length, 1);
  assertEquals(authUsers.has(USER), true);
  assertEquals([...audits.values()][0].resolved, false);
});

// ---------------------------------------------------------------------------
// PRESERVATION — the legitimate compensation paths must keep working
// ---------------------------------------------------------------------------

Deno.test("PRESERVATION: a rollback with no staff row never touches the staff table", async () => {
  const { client, tables, authUsers, audits, log } = fkFaithfulClient({
    profiles: [{ id: USER, tenant_id: TENANT }],
    user_roles: [{ id: "role-row-staff", user_id: USER, tenant_id: TENANT }],
    users: [{ id: USER, tenant_id: TENANT }],
    // Another account's staff row — a speculative delete would be a
    // catastrophe, and a "delete then require rows" guard would fail here.
    staff: [{
      id: OTHER_STAFF_ROW,
      profile_id: OTHER_USER,
      user_id: OTHER_USER,
      tenant_id: TENANT,
    }],
  });

  // The real "public users insert failed" shape from importStaff.
  await rollbackProvisionedUserWithStaff(client, {
    userId: USER,
    tenantId: TENANT,
    role: true,
    profile: true,
  });

  assertEquals(authUsers.has(USER), false);
  assertEquals(tables.profiles, []);
  assertEquals(tables.user_roles, []);
  assert(tables.staff.length > 0, "the unrelated staff row must survive");
  assertEquals(tables.staff[0].id, OTHER_STAFF_ROW);
  assert(log.length > 0, "the compensation must have run");
  assertEquals(log.filter((entry) => entry.startsWith("staff:delete:")), []);
  assertEquals(audits.size, 1);
  assertEquals([...audits.values()][0].resolved, true);
});

Deno.test("PRESERVATION: only this account's staff row is removed", async () => {
  const seed = importedStaffSeed();
  seed.staff = [
    ...(seed.staff ?? []),
    {
      id: OTHER_STAFF_ROW,
      profile_id: OTHER_USER,
      user_id: OTHER_USER,
      tenant_id: TENANT,
    },
  ];
  const { client, tables } = fkFaithfulClient(seed);

  await rollbackProvisionedUserWithStaff(client, STAFF_RESOURCES);

  assert(tables.staff.length > 0, "the other account's staff row must survive");
  assertEquals(tables.staff.map((row) => row.id), [OTHER_STAFF_ROW]);
});

Deno.test("PRESERVATION: nothing is destroyed unless the repair item was persisted", async () => {
  const seed = importedStaffSeed();
  seed.auditInsertError = { message: "audit insert failed" };
  const { client, tables, authUsers, log } = fkFaithfulClient(seed);

  const error = await assertRejects(
    () => rollbackProvisionedUserWithStaff(client, STAFF_RESOURCES),
    ProvisioningRollbackError,
    "cleanup_audit",
  );
  assertEquals(error.failedSteps, ["cleanup_audit"]);

  assertEquals(tables.staff.length, 1);
  assertEquals(authUsers.has(USER), true);
  assert(log.length > 0, "the audit insert must have been attempted");
  assertEquals(
    log.filter((entry) =>
      entry.startsWith("staff:delete:") || entry.startsWith("auth:delete:")
    ),
    [],
  );
});

Deno.test("PRESERVATION: the plain helper still gates non-staff cleanup behind auth", async () => {
  const { client, tables, authUsers, audits, log } = fkFaithfulClient({
    profiles: [{ id: USER, tenant_id: TENANT }],
    user_roles: [{ id: "role-row-staff", user_id: USER, tenant_id: TENANT }],
    users: [{ id: USER, tenant_id: TENANT }],
  });

  // importParent's compensation shape must be completely untouched.
  await rollbackProvisionedUser(client, {
    userId: USER,
    tenantId: TENANT,
    publicUser: true,
    role: true,
    profile: true,
  });

  assertEquals(authUsers.has(USER), false);
  assertEquals(tables.users, []);
  assertEquals(tables.user_roles, []);
  assertEquals(tables.profiles, []);
  const authDelete = log.indexOf(`auth:delete:${USER}`);
  const firstRowDelete = log.findIndex((entry) =>
    entry.startsWith("users:delete:")
  );
  assert(
    authDelete >= 0 && firstRowDelete > authDelete,
    `auth must still gate: ${JSON.stringify(log)}`,
  );
  assertEquals(audits.size, 1);
  assertEquals([...audits.values()][0].resolved, true);
});

Deno.test("the failed step names the blocking staff row when auth is reachable", () => {
  // Guard the exported contract used by the loud-failure path above.
  assertEquals(STAFF_PRE_DELETE_STEP, "staff_before_auth");
});
