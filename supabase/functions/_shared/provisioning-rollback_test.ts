import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  type ProvisioningCleanupClient,
  ProvisioningRollbackError,
  rollbackProvisionedUser,
} from "./provisioning-rollback.ts";

function mockClient(
  outcomes: Record<string, { error: unknown } | Error | undefined> = {},
) {
  const calls: string[] = [];
  const client: ProvisioningCleanupClient = {
    from(table: string) {
      return {
        delete() {
          const filters: string[] = [];
          const builder = {
            eq(column: string, value: string) {
              filters.push(`${column}=${value}`);
              if (filters.length < 2) return builder;
              const key = table;
              calls.push(`${table}:${filters.join(",")}`);
              const outcome = outcomes[key];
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
        deleteUser(userId: string) {
          calls.push(`auth:${userId}`);
          const outcome = outcomes.auth;
          if (outcome instanceof Error) return Promise.reject(outcome);
          return Promise.resolve(outcome ?? { error: null });
        },
      },
    },
  };
  return { client, calls };
}

Deno.test("rollbackProvisionedUser deletes dependent rows in order and tenant scope", async () => {
  const { client, calls } = mockClient();

  await rollbackProvisionedUser(client, {
    userId: "new-user",
    tenantId: "tenant-a",
    student: true,
    staff: true,
    guardian: true,
    publicUser: true,
    role: true,
    profile: true,
  });

  assertEquals(calls, [
    "students:profile_id=new-user,tenant_id=tenant-a",
    "staff:user_id=new-user,tenant_id=tenant-a",
    "guardians:user_id=new-user,tenant_id=tenant-a",
    "users:id=new-user,tenant_id=tenant-a",
    "user_roles:user_id=new-user,tenant_id=tenant-a",
    "profiles:id=new-user,tenant_id=tenant-a",
    "auth:new-user",
  ]);
});

Deno.test("rollbackProvisionedUser checks resolved errors and still attempts every cleanup", async () => {
  const { client, calls } = mockClient({
    users: { error: { message: "users delete denied" } },
    profiles: new Error("profile cleanup transport failed"),
    auth: { error: { message: "auth delete denied" } },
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
    "users, profiles, auth",
  );

  assertEquals(error.failedSteps, ["users", "profiles", "auth"]);
  assertEquals(calls, [
    "users:id=new-user,tenant_id=tenant-a",
    "user_roles:user_id=new-user,tenant_id=tenant-a",
    "profiles:id=new-user,tenant_id=tenant-a",
    "auth:new-user",
  ]);
});

Deno.test("rollbackProvisionedUser can remove only the resources already created", async () => {
  const { client, calls } = mockClient();

  await rollbackProvisionedUser(client, {
    userId: "new-user",
    tenantId: "tenant-a",
    profile: true,
  });

  assertEquals(calls, [
    "profiles:id=new-user,tenant_id=tenant-a",
    "auth:new-user",
  ]);
});
