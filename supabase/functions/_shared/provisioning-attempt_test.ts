import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  beginProvisioningAttempt,
  compensateProvisioningAttempt,
  completeProvisioningWithDelivery,
  provisionAuthIdentity,
  ProvisioningAttemptConflict,
  ProvisioningReconciliationRequired,
} from "./provisioning-attempt.ts";

type Row = Record<string, unknown>;

function eventDb(seed?: { insertThrows?: boolean; selectThrows?: boolean }) {
  const rows = new Map<string, Row>();
  const log: string[] = [];

  function matches(
    row: Row,
    equals: Record<string, unknown>,
    contained: Record<string, unknown>,
  ) {
    if (Object.entries(equals).some(([key, value]) => row[key] !== value)) {
      return false;
    }
    const metadata = row.metadata as Record<string, unknown> | undefined;
    return Object.entries(contained).every(([key, value]) =>
      metadata?.[key] === value
    );
  }

  const db = {
    from(table: string) {
      assertEquals(table, "security_audit_events");
      return {
        insert(input: Row) {
          log.push(`insert:${String(input.id)}`);
          const exists = rows.has(String(input.id));
          if (!exists) {
            rows.set(String(input.id), { ...input });
          }
          const result = exists
            ? { data: null, error: { code: "23505" } }
            : { data: { id: input.id }, error: null };
          return {
            select() {
              return {
                async single() {
                  if (seed?.insertThrows) throw new Error("response lost");
                  return result;
                },
              };
            },
          };
        },
        select() {
          const equals: Record<string, unknown> = {};
          const query = {
            eq(key: string, value: unknown) {
              equals[key] = value;
              return query;
            },
            async maybeSingle() {
              if (seed?.selectThrows) throw new Error("read unavailable");
              const row = [...rows.values()].find((item) =>
                matches(item, equals, {})
              );
              return { data: row ?? null, error: null };
            },
          };
          return query;
        },
        update(patch: Row) {
          const equals: Record<string, unknown> = {};
          let contained: Record<string, unknown> = {};
          const query = {
            eq(key: string, value: unknown) {
              equals[key] = value;
              return query;
            },
            contains(_key: string, value: Record<string, unknown>) {
              contained = value;
              return query;
            },
            select() {
              return query;
            },
            async maybeSingle() {
              const row = [...rows.values()].find((item) =>
                matches(item, equals, contained)
              );
              if (!row) return { data: null, error: null };
              log.push(
                `stage:${String((patch.metadata as Row | undefined)?.stage)}`,
              );
              Object.assign(row, patch);
              return { data: { id: row.id }, error: null };
            },
          };
          return query;
        },
      };
    },
  };
  return { db, rows, log };
}

const PLAN = {
  tenantId: "d4be12c0-9772-4cc7-8e1c-0914a8169e91",
  operationId: "import-operation-1",
  rowKey: "4",
  email: " New.Parent@Example.COM ",
  role: "parent",
  organizationId: "9be78d48-6e09-4c7a-8dc7-6823ccdd62cb",
  source: "bulk-create-users" as const,
  frontendUrl: "https://portal.example.test",
  expectedResources: ["profile", "role"],
  effect: { full_name: "New Parent", role: "parent" },
};

function listUsers(users: Row[]) {
  return async () => ({
    data: { users, nextPage: null },
    error: null,
  });
}

Deno.test("provisioning attempt is durable before Auth and binds the Auth marker", async () => {
  const { db, rows, log } = eventDb();
  const begun = await beginProvisioningAttempt(
    db,
    PLAN,
    new Date(0),
    "owner-a",
  );
  assertEquals(begun.status, "owned");
  if (begun.status !== "owned") return;
  const attempt = begun.attempt;
  const authLog: string[] = [];
  const user = {
    id: "auth-a",
    email: "new.parent@example.com",
    user_metadata: { provisioning_attempt_id: attempt.id },
  };
  const created = await provisionAuthIdentity(
    db,
    { auth: { admin: { listUsers: listUsers([]) } } },
    attempt,
    () => {
      authLog.push("auth:create");
      return Promise.resolve({ data: { user }, error: null });
    },
  );

  assertEquals(created.id, "auth-a");
  assert(log[0].startsWith("insert:"));
  assertEquals(log.slice(1), ["stage:auth_dispatching", "stage:auth_created"]);
  assertEquals(authLog, ["auth:create"]);
  const stored = rows.get(attempt.id)?.metadata as Row;
  assertEquals(stored.normalized_email, "new.parent@example.com");
  assertEquals(stored.auth_user_id, "auth-a");
});

Deno.test("lost Auth response is recovered only from email plus the saga marker", async () => {
  const { db } = eventDb({ insertThrows: true });
  const begun = await beginProvisioningAttempt(
    db,
    PLAN,
    new Date(0),
    "owner-b",
  );
  assertEquals(begun.status, "owned");
  if (begun.status !== "owned") return;
  const own = {
    id: "auth-recovered",
    email: "NEW.PARENT@example.com",
    user_metadata: { provisioning_attempt_id: begun.attempt.id },
  };
  const result = await provisionAuthIdentity(
    db,
    { auth: { admin: { listUsers: listUsers([own]) } } },
    begun.attempt,
    () => Promise.reject(new Error("socket closed")),
  );
  assertEquals(result.id, "auth-recovered");
});

Deno.test("unresolved Auth ambiguity returns its durable reconciliation ID", async () => {
  const { db, rows } = eventDb();
  const begun = await beginProvisioningAttempt(db, PLAN);
  if (begun.status !== "owned") throw new Error("attempt not owned");
  const error = await assertRejects(
    () =>
      provisionAuthIdentity(
        db,
        { auth: { admin: { listUsers: listUsers([]) } } },
        begun.attempt,
        () => Promise.reject(new Error("response lost")),
      ),
    ProvisioningReconciliationRequired,
  );
  assertEquals(error.reconciliationId, begun.attempt.id);
  assertEquals(error.stage, "auth_dispatching");
  assertEquals(rows.get(begun.attempt.id)?.resolved, false);
});

Deno.test("a different account at the normalized email is never adopted", async () => {
  const { db } = eventDb();
  const begun = await beginProvisioningAttempt(db, PLAN);
  if (begun.status !== "owned") throw new Error("attempt not owned");
  await assertRejects(
    () =>
      provisionAuthIdentity(
        db,
        {
          auth: {
            admin: {
              listUsers: listUsers([{
                id: "somebody-else",
                email: "new.parent@example.com",
                user_metadata: {},
              }]),
            },
          },
        },
        begun.attempt,
        () => Promise.resolve({ data: null, error: { status: 422 } }),
      ),
    ProvisioningAttemptConflict,
  );
});

Deno.test("ambiguous setup delivery stays pending and never invokes rollback", async () => {
  const { db, rows } = eventDb();
  const begun = await beginProvisioningAttempt(db, PLAN);
  if (begun.status !== "owned") throw new Error("attempt not owned");
  const user = {
    id: "auth-delivery",
    email: "new.parent@example.com",
    user_metadata: { provisioning_attempt_id: begun.attempt.id },
  };
  await provisionAuthIdentity(
    db,
    { auth: { admin: { listUsers: listUsers([]) } } },
    begun.attempt,
    () => Promise.resolve({ data: { user }, error: null }),
  );
  let rolledBack = false;
  const client = {
    auth: {
      admin: {
        generateLink: () =>
          Promise.resolve({
            data: { properties: { action_link: "https://setup.test/link" } },
            error: null,
          }),
      },
    },
    functions: {
      invoke: () => Promise.reject(new Error("provider response lost")),
    },
  };
  const error = await assertRejects(
    () =>
      completeProvisioningWithDelivery(
        db,
        client,
        begun.attempt,
        {
          accountId: user.id,
          tenantId: PLAN.tenantId,
          email: PLAN.email,
          role: PLAN.role,
          frontendUrl: PLAN.frontendUrl,
          serviceKey: "service-key",
        },
        () => {
          rolledBack = true;
          return Promise.resolve();
        },
      ),
    ProvisioningReconciliationRequired,
  );
  assertEquals(error.reconciliationId, begun.attempt.id);
  assertEquals(rolledBack, false);
  const metadata = rows.get(begun.attempt.id)?.metadata as Row;
  assertEquals(metadata.stage, "setup_in_doubt");
  assertEquals(rows.get(begun.attempt.id)?.resolved, false);
});

Deno.test("definite setup refusal compensates and closes the saga as failed", async () => {
  const { db, rows, log } = eventDb();
  const begun = await beginProvisioningAttempt(db, PLAN);
  if (begun.status !== "owned") throw new Error("attempt not owned");
  const user = {
    id: "auth-definite",
    email: "new.parent@example.com",
    user_metadata: { provisioning_attempt_id: begun.attempt.id },
  };
  await provisionAuthIdentity(
    db,
    { auth: { admin: { listUsers: listUsers([]) } } },
    begun.attempt,
    () => Promise.resolve({ data: { user }, error: null }),
  );
  let rolledBack = false;
  await assertRejects(() =>
    completeProvisioningWithDelivery(
      db,
      {
        auth: {
          admin: {
            generateLink: () =>
              Promise.resolve({ data: null, error: { status: 400 } }),
          },
        },
        functions: {
          invoke: () => Promise.resolve({ data: null, error: null }),
        },
      },
      begun.attempt,
      {
        accountId: user.id,
        tenantId: PLAN.tenantId,
        email: PLAN.email,
        role: PLAN.role,
        frontendUrl: PLAN.frontendUrl,
        serviceKey: "service-key",
      },
      () => {
        rolledBack = true;
        return Promise.resolve();
      },
    )
  );
  assertEquals(rolledBack, true);
  assertEquals(log.slice(-2), ["stage:cleanup_pending", "stage:failed"]);
  assertEquals(rows.get(begun.attempt.id)?.resolved, true);
});

Deno.test("lost attempt insert and read responses still return the deterministic ID", async () => {
  const { db } = eventDb({ insertThrows: true, selectThrows: true });
  const error = await assertRejects(
    () => beginProvisioningAttempt(db, PLAN),
    ProvisioningReconciliationRequired,
  );
  assertEquals(error.stage, "reserved");
  assertEquals(error.reconciliationId.length, 36);
});

Deno.test("an unavailable Auth directory remains typed as response ambiguity", async () => {
  const { db } = eventDb();
  const begun = await beginProvisioningAttempt(db, PLAN);
  if (begun.status !== "owned") throw new Error("attempt not owned");
  const error = await assertRejects(
    () =>
      provisionAuthIdentity(
        db,
        {
          auth: {
            admin: {
              listUsers: () => Promise.reject(new Error("directory lost")),
            },
          },
        },
        begun.attempt,
        () => Promise.reject(new Error("invite response lost")),
      ),
    ProvisioningReconciliationRequired,
  );
  assertEquals(error.reconciliationId, begun.attempt.id);
  assertEquals(error.stage, "auth_dispatching");
});

Deno.test("failed compensation stays retryable at cleanup_pending", async () => {
  const { db, rows } = eventDb();
  const begun = await beginProvisioningAttempt(db, PLAN);
  if (begun.status !== "owned") throw new Error("attempt not owned");
  const error = await assertRejects(
    () =>
      compensateProvisioningAttempt(
        db,
        begun.attempt,
        () => Promise.reject(new Error("delete denied")),
      ),
    ProvisioningReconciliationRequired,
  );
  assertEquals(error.reconciliationId, begun.attempt.id);
  assertEquals(error.stage, "cleanup_pending");
  const metadata = rows.get(begun.attempt.id)?.metadata as Row;
  assertEquals(metadata.stage, "cleanup_pending");
  assertEquals(rows.get(begun.attempt.id)?.resolved, false);
});

Deno.test("a cleanup-delegated attempt remains discoverable by its stable ID", async () => {
  const { db, rows } = eventDb();
  const begun = await beginProvisioningAttempt(db, PLAN);
  if (begun.status !== "owned") throw new Error("attempt not owned");
  const row = rows.get(begun.attempt.id)!;
  row.event_type = "provisioning_cleanup_required";
  row.metadata = {
    ...(row.metadata as Row),
    stage: "cleanup_pending",
  };

  const pending = await assertRejects(
    () => beginProvisioningAttempt(db, PLAN),
    ProvisioningReconciliationRequired,
  );
  assertEquals(pending.reconciliationId, begun.attempt.id);
  assertEquals(pending.stage, "cleanup_pending");

  row.resolved = true;
  await assertRejects(
    () => beginProvisioningAttempt(db, PLAN),
    ProvisioningAttemptConflict,
    "already failed",
  );
});
