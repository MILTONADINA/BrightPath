import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  type ProvisioningCleanupClient,
  ProvisioningRollbackError,
  rollbackProvisionedUser,
} from "./provisioning-rollback.ts";

interface MockOptions {
  outcomes?: Record<string, { error: unknown } | Error | undefined>;
  auditInsertError?: { message: string };
  loseAuditInsertResponse?: boolean;
  auditRecoveryError?: { message: string };
  auditResolveError?: { message: string };
}

type AuditRow = Record<string, unknown> & { id: string; tenant_id: string };

function mockClient(options: MockOptions = {}) {
  const calls: string[] = [];
  const audits = new Map<string, AuditRow>();
  const outcomes = options.outcomes ?? {};
  const client: ProvisioningCleanupClient = {
    from(table: string) {
      if (table === "security_audit_events") {
        return {
          insert(row: AuditRow) {
            calls.push(`audit:insert:${row.id}`);
            if (!options.auditInsertError || options.loseAuditInsertResponse) {
              audits.set(row.id, { ...row });
            }
            return {
              select(_columns: string) {
                return {
                  single() {
                    if (options.auditInsertError) {
                      return Promise.resolve({
                        data: null,
                        error: options.auditInsertError,
                      });
                    }
                    if (options.loseAuditInsertResponse) {
                      return Promise.resolve({
                        data: null,
                        error: { message: "response lost" },
                      });
                    }
                    return Promise.resolve({
                      data: { id: row.id },
                      error: null,
                    });
                  },
                };
              },
            };
          },
          select(_columns: string) {
            const filters: Record<string, unknown> = {};
            const query = {
              eq(column: string, value: unknown) {
                filters[column] = value;
                return query;
              },
              maybeSingle() {
                calls.push(`audit:recover:${String(filters.id)}`);
                if (options.auditRecoveryError) {
                  return Promise.resolve({
                    data: null,
                    error: options.auditRecoveryError,
                  });
                }
                const row = audits.get(String(filters.id));
                const matched = row &&
                  Object.entries(filters).every(([column, value]) =>
                    row[column] === value
                  );
                return Promise.resolve({
                  data: matched ? { id: row.id } : null,
                  error: null,
                });
              },
            };
            return query;
          },
          update(values: Record<string, unknown>) {
            const filters: Record<string, unknown> = {};
            const query = {
              eq(column: string, value: unknown) {
                filters[column] = value;
                return query;
              },
              select(_columns: string) {
                calls.push(`audit:resolve:${String(filters.id)}`);
                if (options.auditResolveError) {
                  return Promise.resolve({
                    data: null,
                    error: options.auditResolveError,
                  });
                }
                const row = audits.get(String(filters.id));
                const matched = row &&
                  Object.entries(filters).every(([column, value]) =>
                    row[column] === value
                  );
                if (!row || !matched) {
                  return Promise.resolve({ data: [], error: null });
                }
                Object.assign(row, values);
                return Promise.resolve({
                  data: [{ id: row.id }],
                  error: null,
                });
              },
            };
            return query;
          },
        };
      }
      return {
        delete() {
          const filters: string[] = [];
          const builder = {
            eq(column: string, value: string) {
              filters.push(`${column}=${value}`);
              if (filters.length < 2) return builder;
              calls.push(`${table}:${filters.join(",")}`);
              const outcome = outcomes[table];
              if (outcome instanceof Error) return Promise.reject(outcome);
              return Promise.resolve(outcome ?? { error: null });
            },
          };
          return builder;
        },
      };
    },
    auth: {
      admin: {
        updateUserById(userId: string) {
          calls.push(`auth:disable:${userId}`);
          const outcome = outcomes.auth_disable;
          if (outcome instanceof Error) return Promise.reject(outcome);
          return Promise.resolve(outcome ?? { error: null });
        },
        deleteUser(userId: string) {
          calls.push(`auth:delete:${userId}`);
          const outcome = outcomes.auth;
          if (outcome instanceof Error) return Promise.reject(outcome);
          return Promise.resolve(outcome ?? { error: null });
        },
      },
    },
  };
  return { client, calls, audits };
}

const ALL_RESOURCES = {
  userId: "new-user",
  tenantId: "tenant-a",
  student: true,
  staff: true,
  guardian: true,
  publicUser: true,
  role: true,
  profile: true,
};

Deno.test("cleanup is durably tracked, auth-first, tenant-scoped, then resolved", async () => {
  const { client, calls, audits } = mockClient();

  await rollbackProvisionedUser(client, ALL_RESOURCES);

  assertEquals(audits.size, 1);
  const [audit] = [...audits.values()];
  assertEquals(audit.tenant_id, "tenant-a");
  assertEquals(audit.event_type, "provisioning_cleanup_required");
  assertEquals(audit.severity, "high");
  assertEquals(audit.metadata, {
    auth_user_id: "new-user",
    resources: [
      "student",
      "staff",
      "guardian",
      "public_user",
      "role",
      "profile",
    ],
  });
  assertEquals(audit.resolved, true);
  assertEquals(typeof audit.resolved_at, "string");
  assertEquals(calls, [
    `audit:insert:${audit.id}`,
    "auth:disable:new-user",
    "auth:delete:new-user",
    "students:profile_id=new-user,tenant_id=tenant-a",
    "staff:user_id=new-user,tenant_id=tenant-a",
    "guardians:user_id=new-user,tenant_id=tenant-a",
    "users:id=new-user,tenant_id=tenant-a",
    "user_roles:user_id=new-user,tenant_id=tenant-a",
    "profiles:id=new-user,tenant_id=tenant-a",
    `audit:resolve:${audit.id}`,
  ]);
});

Deno.test("resolved auth deletion failure preserves every public account row", async () => {
  const { client, calls, audits } = mockClient({
    outcomes: { auth: { error: { message: "auth delete denied" } } },
  });

  const error = await assertRejects(
    () => rollbackProvisionedUser(client, ALL_RESOURCES),
    ProvisioningRollbackError,
    "auth",
  );

  assertEquals(error.failedSteps, ["auth"]);
  assertEquals(calls.length, 3);
  assertEquals(calls[1], "auth:disable:new-user");
  assertEquals(calls[2], "auth:delete:new-user");
  assertEquals(
    calls.filter((call) =>
      /^(students|staff|guardians|users|user_roles|profiles):/.test(call)
    ),
    [],
  );
  assertEquals(audits.size, 1);
  assertEquals([...audits.values()][0].resolved, false);
});

Deno.test("thrown auth deletion failure also preserves every public row", async () => {
  const { client, calls, audits } = mockClient({
    outcomes: { auth: new Error("auth transport failed") },
  });

  const error = await assertRejects(
    () => rollbackProvisionedUser(client, ALL_RESOURCES),
    ProvisioningRollbackError,
    "auth",
  );
  assertEquals(error.failedSteps, ["auth"]);
  assertEquals(calls.length, 3);
  assertEquals(audits.size, 1);
  assertEquals([...audits.values()][0].resolved, false);
});

Deno.test("a fresh identity is never deleted from the domain before its ban is proved", async () => {
  const { client, calls, audits } = mockClient({
    outcomes: {
      auth_disable: { error: { message: "auth ban denied" } },
    },
  });

  const error = await assertRejects(
    () => rollbackProvisionedUser(client, ALL_RESOURCES),
    ProvisioningRollbackError,
    "auth_disable",
  );

  assertEquals(error.failedSteps, ["auth_disable"]);
  assertEquals(calls.length, 2);
  assertEquals(calls[1], "auth:disable:new-user");
  assertEquals(
    calls.some((call) =>
      /^(students|staff|guardians|users|user_roles|profiles):/.test(call)
    ),
    false,
  );
  assertEquals([...audits.values()][0].resolved, false);
});

Deno.test("cleanup never starts unless its repair item was durably persisted", async () => {
  const { client, calls, audits } = mockClient({
    auditInsertError: { message: "audit insert failed" },
  });

  const error = await assertRejects(
    () => rollbackProvisionedUser(client, ALL_RESOURCES),
    ProvisioningRollbackError,
    "cleanup_audit",
  );
  assertEquals(error.failedSteps, ["cleanup_audit"]);
  assertEquals(calls.length, 2);
  assertEquals(calls[0].startsWith("audit:insert:"), true);
  assertEquals(calls[1].startsWith("audit:recover:"), true);
  assertEquals(calls.some((call) => call.startsWith("auth:")), false);
  assertEquals(audits.size, 0);
});

Deno.test("lost audit insert response recovers one work item and continues", async () => {
  const { client, calls, audits } = mockClient({
    loseAuditInsertResponse: true,
  });

  await rollbackProvisionedUser(client, {
    userId: "new-user",
    tenantId: "tenant-a",
    profile: true,
  });

  assertEquals(audits.size, 1);
  const [audit] = [...audits.values()];
  assertEquals(audit.resolved, true);
  assertEquals(calls, [
    `audit:insert:${audit.id}`,
    `audit:recover:${audit.id}`,
    "auth:disable:new-user",
    "auth:delete:new-user",
    "profiles:id=new-user,tenant_id=tenant-a",
    `audit:resolve:${audit.id}`,
  ]);
});

Deno.test("after auth succeeds every selected public cleanup is still attempted", async () => {
  const { client, calls, audits } = mockClient({
    outcomes: {
      users: { error: { message: "users delete denied" } },
      profiles: new Error("profile cleanup transport failed"),
    },
  });

  const error = await assertRejects(
    () =>
      rollbackProvisionedUser(client, {
        userId: "new-user",
        tenantId: "tenant-a",
        publicUser: true,
        role: true,
        profile: true,
      }),
    ProvisioningRollbackError,
    "users, profiles",
  );

  assertEquals(error.failedSteps, ["users", "profiles"]);
  assertEquals(calls.slice(1), [
    "auth:disable:new-user",
    "auth:delete:new-user",
    "users:id=new-user,tenant_id=tenant-a",
    "user_roles:user_id=new-user,tenant_id=tenant-a",
    "profiles:id=new-user,tenant_id=tenant-a",
  ]);
  assertEquals([...audits.values()][0].resolved, false);
});

Deno.test("rollback can remove only the resources created before failure", async () => {
  const { client, calls, audits } = mockClient();

  await rollbackProvisionedUser(client, {
    userId: "new-user",
    tenantId: "tenant-a",
    profile: true,
  });

  const [audit] = [...audits.values()];
  assertEquals((audit.metadata as Record<string, unknown>).resources, [
    "profile",
  ]);
  assertEquals(calls, [
    `audit:insert:${audit.id}`,
    "auth:disable:new-user",
    "auth:delete:new-user",
    "profiles:id=new-user,tenant_id=tenant-a",
    `audit:resolve:${audit.id}`,
  ]);
});

Deno.test("audit-resolution failure remains visible after successful cleanup", async () => {
  const { client, calls, audits } = mockClient({
    auditResolveError: { message: "audit update failed" },
  });

  const error = await assertRejects(
    () =>
      rollbackProvisionedUser(client, {
        userId: "new-user",
        tenantId: "tenant-a",
        profile: true,
      }),
    ProvisioningRollbackError,
    "cleanup_audit_resolution",
  );
  assertEquals(error.failedSteps, ["cleanup_audit_resolution"]);
  assertEquals(calls.some((call) => call === "auth:delete:new-user"), true);
  assertEquals(
    calls.some((call) => call === "profiles:id=new-user,tenant_id=tenant-a"),
    true,
  );
  assertEquals([...audits.values()][0].resolved, false);
});
