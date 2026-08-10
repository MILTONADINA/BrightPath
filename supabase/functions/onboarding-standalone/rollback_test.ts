import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { rollbackStandaloneOnboarding } from "./rollback.ts";

function fakeClient(opts: {
  profileError?: { message: string } | null;
  tenantError?: { message: string } | null;
} = {}) {
  const calls: Array<{
    table: string;
    op: string;
    values?: Record<string, unknown>;
    filters: Array<[string, unknown]>;
  }> = [];
  return {
    calls,
    client: {
      from(table: string) {
        const call = { table, op: "", filters: [] as Array<[string, unknown]> };
        calls.push(call);
        const chain = {
          update(values: Record<string, unknown>) {
            call.op = "update";
            Object.assign(call, { values });
            return chain;
          },
          delete() {
            call.op = "delete";
            return chain;
          },
          eq(column: string, value: unknown) {
            call.filters.push([column, value]);
            const error = table === "profiles"
              ? opts.profileError ?? null
              : opts.tenantError ?? null;
            return Promise.resolve({ data: null, error });
          },
        };
        return chain;
      },
    },
  };
}

Deno.test("role-failure rollback resets the profile before deleting its tenant", async () => {
  const { client, calls } = fakeClient();
  await rollbackStandaloneOnboarding(client, {
    tenantId: "tenant-1",
    userId: "user-1",
    resetProfile: true,
  });

  assertEquals(calls.map((call) => [call.table, call.op]), [
    ["profiles", "update"],
    ["tenants", "delete"],
  ]);
  assertEquals(calls[0].values, {
    tenant_id: null,
    onboarding_complete: false,
  });
});

Deno.test("a resolved profile-reset error aborts before an FK-doomed tenant delete", async () => {
  const { client, calls } = fakeClient({
    profileError: { message: "connection reset" },
  });
  await assertRejects(
    () =>
      rollbackStandaloneOnboarding(client, {
        tenantId: "tenant-1",
        userId: "user-1",
        resetProfile: true,
      }),
    Error,
    "rollback profile reset failed",
  );
  assertEquals(calls.length, 1);
});

Deno.test("a resolved tenant-delete error is surfaced instead of silently orphaning it", async () => {
  const { client } = fakeClient({
    tenantError: { message: "foreign key violation" },
  });
  await assertRejects(
    () =>
      rollbackStandaloneOnboarding(client, {
        tenantId: "tenant-1",
        userId: "user-1",
        resetProfile: false,
      }),
    Error,
    "rollback tenant delete failed",
  );
});

Deno.test("the compatibility handler cannot roll back canonical tenant state", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assertEquals(
    src.match(/rollbackStandaloneOnboarding\(/g)?.length ?? 0,
    0,
    "the edge handler must not compensate writes owned by the backend",
  );
  assertEquals(
    src.includes('.from("tenants")'),
    false,
    "direct tenant mutation must not return",
  );
});
