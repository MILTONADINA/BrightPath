import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import { initializeStandaloneEntitlements } from "./entitlement-setup.ts";

function fakeClient(errors: {
  settings?: { message: string };
  plan?: { message: string };
} = {}) {
  const calls: Array<{
    table: string;
    op: string;
    values?: unknown;
    filters: Array<[string, unknown]>;
  }> = [];

  return {
    calls,
    client: {
      from(table: string) {
        const call = {
          table,
          op: "",
          filters: [] as Array<[string, unknown]>,
        };
        calls.push(call);
        const chain = {
          insert(values: unknown) {
            call.op = "insert";
            call.values = values;
            const error = table === "tenant_settings"
              ? errors.settings ?? null
              : table === "tenant_plans"
              ? errors.plan ?? null
              : null;
            return Promise.resolve({ data: null, error });
          },
          update(values: unknown) {
            call.op = "update";
            call.values = values;
            return chain;
          },
          delete() {
            call.op = "delete";
            return chain;
          },
          eq(column: string, value: unknown) {
            call.filters.push([column, value]);
            return Promise.resolve({ data: null, error: null });
          },
        };
        return chain;
      },
    },
  };
}

Deno.test("default-settings failure compensates identity and tenant bootstrap", async () => {
  const { client, calls } = fakeClient({
    settings: { message: "settings unavailable" },
  });

  await assertRejects(
    () =>
      initializeStandaloneEntitlements(client, {
        tenantId: "tenant-1",
        userId: "user-1",
      }),
    Error,
    "Failed to create default tenant settings",
  );

  assertEquals(calls.map(({ table, op }) => [table, op]), [
    ["tenant_settings", "insert"],
    ["profiles", "update"],
    ["tenants", "delete"],
  ]);
});

Deno.test("requested-plan failure rolls back so onboarding remains retryable", async () => {
  const { client, calls } = fakeClient({
    plan: { message: "invalid plan" },
  });

  await assertRejects(
    () =>
      initializeStandaloneEntitlements(client, {
        tenantId: "tenant-1",
        userId: "user-1",
        planId: "plan-1",
        now: new Date("2026-07-31T00:00:00Z"),
      }),
    Error,
    "Failed to record tenant plan",
  );

  assertEquals(calls.map(({ table, op }) => [table, op]), [
    ["tenant_settings", "insert"],
    ["tenant_plans", "insert"],
    ["profiles", "update"],
    ["tenants", "delete"],
  ]);
});

Deno.test("successful entitlement setup does not invoke compensation", async () => {
  const { client, calls } = fakeClient();

  await initializeStandaloneEntitlements(client, {
    tenantId: "tenant-1",
    userId: "user-1",
  });

  assertEquals(calls.map(({ table, op }) => [table, op]), [
    ["tenant_settings", "insert"],
  ]);
});
