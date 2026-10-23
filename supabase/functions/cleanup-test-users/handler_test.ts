// INV-SEC-037 behavioural tests for cleanup-test-users.
//
// The REAL handler out of index.ts is executed (loadEdgeHandler rewrites only
// import specifiers), so each assertion observes the shipped closure:
//   - outside ENVIRONMENT=development every request is refused before the
//     caller is resolved, a client is built or a row is touched (only a
//     credential-free CORS preflight is answered first);
//   - CORS never answers "*" and falls back to the exact-origin allowlist;
//   - the tenant-wide admin role check is kept;
//   - every delete's `{ error }` is checked before success is reported.
//
// Run:
//   bash scripts/test-edge-functions.sh \
//     supabase/functions/cleanup-test-users/handler_test.ts
import {
  assert,
  assertEquals,
  assertNotEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import { loadEdgeHandler } from "../_shared/testing/load-edge-handler.ts";
import {
  clearCreateClientStub,
  createFakeSupabaseClient,
  type PostgrestOp,
  type PostgrestResult,
  setCreateClientStub,
} from "../_shared/testing/fake-supabase-client.ts";
import {
  resolveCalls,
  setCallerTenantAnswer,
} from "../_shared/testing/caller-tenant-double.ts";
import { isCleanupEnvironmentEnabled } from "./environment-guard.ts";

Deno.env.set("SUPABASE_URL", "https://stub.supabase.test");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-key-for-tests");

const loaded = await loadEdgeHandler(new URL("./index.ts", import.meta.url), {
  "../_shared/release-contained-serve.ts": new URL(
    "../_shared/testing/serve-capture.ts",
    import.meta.url,
  ).href,
  "https://esm.sh/@supabase/supabase-js@2": new URL(
    "../_shared/testing/fake-supabase-client.ts",
    import.meta.url,
  ).href,
  "../_shared/supabase-client.ts": new URL(
    "../_shared/testing/caller-tenant-double.ts",
    import.meta.url,
  ).href,
});

const CANONICAL = "https://bright-path-ten.vercel.app";
const TENANT = "tenant-cleanup-a";
const USER = "user-cleanup-a";

type Responder = (op: PostgrestOp) => PostgrestResult;

let clientsBuilt = 0;

function install(respond: Responder) {
  clientsBuilt = 0;
  const client = createFakeSupabaseClient({ respond });
  setCreateClientStub(() => {
    clientsBuilt++;
    return client;
  });
  return client;
}

const adminRoles: Responder = (op) =>
  op.table === "user_roles"
    ? { data: [{ role: "owner", organization_id: null }] }
    : { count: op.table === "students" ? 3 : 5 };

async function call(
  options: {
    env?: string | null;
    method?: string;
    origin?: string;
    body?: unknown;
  } = {},
): Promise<Response> {
  if (options.env === null || options.env === undefined) {
    Deno.env.delete("ENVIRONMENT");
  } else {
    Deno.env.set("ENVIRONMENT", options.env);
  }
  const headers: Record<string, string> = { Authorization: "Bearer user-jwt" };
  if (options.origin) headers.origin = options.origin;
  try {
    return await loaded.handler(
      new Request("https://stub.supabase.test/cleanup-test-users", {
        method: options.method ?? "POST",
        headers,
        body: options.method === "OPTIONS" ? undefined : JSON.stringify(
          "body" in options ? options.body : { confirm: "DELETE_ALL" },
        ),
      }),
    );
  } finally {
    Deno.env.delete("ENVIRONMENT");
  }
}

// The stub is process-global: clear it even when an assertion throws so a
// failing case cannot leak a client into the next one.
function stubTest(name: string, fn: () => void | Promise<void>) {
  Deno.test(name, async () => {
    try {
      await fn();
    } finally {
      clearCreateClientStub();
    }
  });
}

function resetCaller() {
  setCallerTenantAnswer({ userId: USER, tenantId: TENANT });
}

stubTest("environment guard enables only the exact development flag", () => {
  assertEquals(isCleanupEnvironmentEnabled(() => "development"), true);
  for (
    const value of [
      undefined,
      "",
      "production",
      "staging",
      "Development",
      " development",
    ]
  ) {
    assertEquals(isCleanupEnvironmentEnabled(() => value), false, `${value}`);
  }
  assertEquals(
    isCleanupEnvironmentEnabled(() => {
      throw new Error("env read denied");
    }),
    false,
    "an unreadable environment must refuse, never enable",
  );
});

for (
  const env of [
    null,
    "",
    "production",
    "staging",
    "Development",
    "DEVELOPMENT",
    " development",
    "development ",
  ]
) {
  stubTest(
    `refuses with 403 and no effects when ENVIRONMENT=${env ?? "(unset)"}`,
    async () => {
      const client = install(adminRoles);
      resetCaller();
      const response = await call({ env, origin: CANONICAL });
      assertEquals(response.status, 403);
      assertEquals(
        (await response.json()).error,
        "Cleanup is disabled outside development",
      );
      assertEquals(resolveCalls.length, 0, "caller must not be resolved");
      assertEquals(clientsBuilt, 0, "no database client may be built");
      assertEquals(client.calls.length, 0, "no query may be issued");
    },
  );
}

stubTest(
  "a preflight outside development is answered with CORS and no effects",
  async () => {
    const client = install(adminRoles);
    resetCaller();
    const response = await call({
      env: "production",
      method: "OPTIONS",
      origin: CANONICAL,
    });
    assertEquals(response.status, 200);
    assertEquals(
      response.headers.get("Access-Control-Allow-Origin"),
      CANONICAL,
    );
    await response.body?.cancel();
    assertEquals(resolveCalls.length, 0, "caller must not be resolved");
    assertEquals(clientsBuilt, 0, "no database client may be built");
    assertEquals(client.calls.length, 0, "no query may be issued");
  },
);

stubTest("CORS never answers * and rejects look-alike origins", async () => {
  install(adminRoles);
  resetCaller();
  const allowed = await call({
    env: "development",
    method: "OPTIONS",
    origin: "http://localhost:8080",
  });
  assertEquals(allowed.status, 200);
  assertEquals(
    allowed.headers.get("Access-Control-Allow-Origin"),
    "http://localhost:8080",
  );
  await allowed.body?.cancel();

  const evil = await call({
    env: "development",
    method: "OPTIONS",
    origin: `${CANONICAL}.evil.example`,
  });
  assertEquals(evil.headers.get("Access-Control-Allow-Origin"), CANONICAL);
  await evil.body?.cancel();

  // The refusal response is allowlisted too, not wildcard.
  const refused = await call({ env: null, origin: "https://attacker.example" });
  assertNotEquals(refused.headers.get("Access-Control-Allow-Origin"), "*");
  assertEquals(refused.headers.get("Access-Control-Allow-Origin"), CANONICAL);
  await refused.body?.cancel();
});

stubTest(
  "an unauthenticated caller gets the resolver status and no query",
  async () => {
    const client = install(adminRoles);
    setCallerTenantAnswer({ error: "Missing authorization", status: 401 });
    const response = await call({ env: "development" });
    assertEquals(response.status, 401);
    assertEquals((await response.json()).error, "Missing authorization");
    assertEquals(client.calls.length, 0);
  },
);

for (
  const roles of [
    [{ role: "teacher", organization_id: null }],
    [],
    [{ role: "school_admin", organization_id: "school-a" }],
  ]
) {
  stubTest(
    `denies 403 and deletes nothing for roles ${JSON.stringify(roles)}`,
    async () => {
      const client = install((op) =>
        op.table === "user_roles" ? { data: roles } : { count: 9 }
      );
      resetCaller();
      const response = await call({ env: "development" });
      assertEquals(response.status, 403);
      assertEquals((await response.json()).error, "Forbidden");
      assertEquals(
        client.calls.filter((op) => op.verb === "delete").length,
        0,
      );
    },
  );
}

stubTest(
  "a failed role lookup is a 500, not an authorization decision",
  async () => {
    const client = install((op) =>
      op.table === "user_roles" ? { error: { message: "down" } } : { count: 1 }
    );
    resetCaller();
    const response = await call({ env: "development" });
    assertEquals(response.status, 500);
    assertEquals((await response.json()).error, "Cleanup failed");
    assertEquals(client.calls.filter((op) => op.verb === "delete").length, 0);
  },
);

stubTest(
  "requires explicit confirmation and a valid age before deleting",
  async () => {
    const confirmation = "Cleanup confirmation required";
    const invalidAge = "Invalid olderThanDays";
    for (
      const [body, error] of [
        [{}, confirmation],
        [{ confirm: "yes" }, confirmation],
        [{ confirm: "DELETE_ALL", olderThanDays: -1 }, invalidAge],
        [{ confirm: "DELETE_ALL", olderThanDays: "abc" }, invalidAge],
        // Number() would coerce each of these to 0 (cutoff = now), silently
        // dropping the 7-day retention.
        [{ confirm: "DELETE_ALL", olderThanDays: "" }, invalidAge],
        [{ confirm: "DELETE_ALL", olderThanDays: "  " }, invalidAge],
        [{ confirm: "DELETE_ALL", olderThanDays: false }, invalidAge],
        [{ confirm: "DELETE_ALL", olderThanDays: true }, invalidAge],
        [{ confirm: "DELETE_ALL", olderThanDays: [] }, invalidAge],
        [{ confirm: "DELETE_ALL", olderThanDays: {} }, invalidAge],
        [{ confirm: "DELETE_ALL", olderThanDays: "-3" }, invalidAge],
        // Number() accepts hex/exponent strings; only plain decimals pass.
        [{ confirm: "DELETE_ALL", olderThanDays: "0x10" }, invalidAge],
        [{ confirm: "DELETE_ALL", olderThanDays: "1e3" }, invalidAge],
        [{ confirm: "DELETE_ALL", olderThanDays: "Infinity" }, invalidAge],
        // Above the cap toISOString() would throw into a 500.
        [{ confirm: "DELETE_ALL", olderThanDays: 36501 }, invalidAge],
        [{ confirm: "DELETE_ALL", olderThanDays: "36501" }, invalidAge],
        [{ confirm: "DELETE_ALL", olderThanDays: 1e9 }, invalidAge],
        [{ confirm: "DELETE_ALL", olderThanDays: 1e308 }, invalidAge],
        // A JSON body that is not an object is an empty one: 400, never 500.
        [null, confirmation],
        [[], confirmation],
        ["DELETE_ALL", confirmation],
      ] as const
    ) {
      const client = install(adminRoles);
      resetCaller();
      const response = await call({ env: "development", body });
      assertEquals(response.status, 400, JSON.stringify(body));
      assertEquals((await response.json()).error, error, JSON.stringify(body));
      assertEquals(client.calls.filter((op) => op.verb === "delete").length, 0);
    }
  },
);

for (
  const [days, label] of [
    [30, "30"],
    [0, "0 (boundary)"],
    [36500, "36500 (upper boundary)"],
    ["45", '"45" (decimal string)'],
  ] as const
) {
  stubTest(
    `a custom olderThanDays of ${label} moves the cutoff accordingly`,
    async () => {
      const client = install(adminRoles);
      resetCaller();
      const response = await call({
        env: "development",
        body: { confirm: "DELETE_ALL", olderThanDays: days },
      });
      assertEquals(response.status, 200);
      const payload = await response.json();
      const expected = Date.now() - Number(days) * 24 * 60 * 60 * 1000;
      assert(
        Math.abs(Date.parse(payload.cutoff_date) - expected) < 60_000,
        `cutoff must be ${days} days before now`,
      );
      for (const op of client.calls.filter((c) => c.verb === "delete")) {
        assertEquals(
          op.filters.filter((f) => f.op === "lt").map((f) => f.value),
          [payload.cutoff_date],
          `${op.table} delete must use the requested cutoff`,
        );
      }
    },
  );
}

stubTest(
  "authorized development cleanup deletes only caller-tenant test rows",
  async () => {
    const client = install(adminRoles);
    resetCaller();
    const response = await call({
      env: "development",
      body: { confirm: "DELETE_ALL", tenantId: "other-tenant" },
    });
    assertEquals(response.status, 200);
    const payload = await response.json();
    assertEquals(payload.success, true);
    assertEquals(payload.deleted, { students: 3, subjects: 5 });

    const roleLookups = client.calls.filter((op) => op.table === "user_roles");
    assertEquals(roleLookups.length, 1);
    assertEquals(roleLookups[0].columns, "role, organization_id");
    assertEquals(
      roleLookups[0].filters.map((f) => [f.op, f.column, f.value]),
      [["eq", "user_id", USER], ["eq", "tenant_id", TENANT]],
      "the role lookup must target the verified caller in the verified tenant",
    );

    const deletes = client.calls.filter((op) => op.verb === "delete");
    assertEquals(deletes.map((op) => op.table), ["students", "subjects"]);
    for (const op of deletes) {
      assertEquals(
        op.deleteOptions,
        { count: "exact" },
        `${op.table} delete must request an exact count`,
      );
    }
    const cutoff = Date.parse(payload.cutoff_date);
    const expected = Date.now() - 7 * 24 * 60 * 60 * 1000;
    assert(
      Math.abs(cutoff - expected) < 60_000,
      "default cutoff must be 7 days before now",
    );
    const prefixColumn = { students: "admission_number", subjects: "code" };
    const prefix = { students: "TEST%", subjects: "TST%" };
    for (const op of deletes) {
      const table = op.table as "students" | "subjects";
      assertEquals(
        op.filters.filter((f) => f.op === "like").map((
          f,
        ) => [f.column, f.value]),
        [[prefixColumn[table], prefix[table]]],
        `${table} delete must be limited to the test-row prefix`,
      );
      assertEquals(
        op.filters.filter((f) => f.op === "lt").map((f) => [f.column, f.value]),
        [["created_at", payload.cutoff_date]],
        `${table} delete must be limited to rows older than the cutoff`,
      );
      assert(
        op.filters.some((f) =>
          f.op === "eq" && f.column === "tenant_id" && f.value === TENANT
        ),
        `${op.table} delete must be scoped to the verified tenant`,
      );
      assert(!op.filters.some((f) => f.value === "other-tenant"));
    }
  },
);

for (const failing of ["students", "subjects"]) {
  stubTest(
    `a failed ${failing} delete is a 500 and never reports success`,
    async () => {
      const client = install((op) => {
        if (op.table === "user_roles") {
          return { data: [{ role: "owner", organization_id: null }] };
        }
        return op.table === failing
          ? { error: { message: "fk violation" } }
          : { count: 2 };
      });
      resetCaller();
      const response = await call({ env: "development" });
      assertEquals(response.status, 500);
      const payload = await response.json();
      assertEquals(payload.success, undefined);
      assertEquals(payload.error, "Cleanup failed");
      // The 500 must come from the checked `{ error }`, not an unrelated throw:
      // the failing table was actually attempted, and a failed students delete
      // stops before subjects are touched.
      const attempted = client.calls.filter((op) => op.verb === "delete").map(
        (op) => op.table,
      );
      assertEquals(
        attempted,
        failing === "students" ? ["students"] : ["students", "subjects"],
      );
    },
  );
}

stubTest(
  "a throwing caller resolver is a generic 500 with no query",
  async () => {
    const client = install(adminRoles);
    setCallerTenantAnswer(new Error("jwks fetch failed SECRET-DETAIL"));
    const response = await call({ env: "development" });
    assertEquals(response.status, 500);
    const text = await response.text();
    assertEquals(JSON.parse(text).error, "Cleanup failed");
    assert(!text.includes("SECRET-DETAIL"));
    assertEquals(client.calls.length, 0);
  },
);

stubTest("a null delete count is reported as 0, not null", async () => {
  install((op) =>
    op.table === "user_roles"
      ? { data: [{ role: "owner", organization_id: null }] }
      : { count: null }
  );
  resetCaller();
  const response = await call({ env: "development" });
  assertEquals(response.status, 200);
  assertEquals((await response.json()).deleted, { students: 0, subjects: 0 });
});

for (
  const role of [
    "platform_admin",
    "super_admin",
    "owner",
    "school_owner",
    "org_admin",
    "admin",
    "school_admin",
  ]
) {
  stubTest(`tenant-wide ${role} may run cleanup`, async () => {
    const client = install((op) =>
      op.table === "user_roles"
        ? { data: [{ role, organization_id: null }] }
        : { count: 1 }
    );
    resetCaller();
    const response = await call({ env: "development" });
    assertEquals(response.status, 200);
    await response.body?.cancel();
    assertEquals(client.calls.filter((op) => op.verb === "delete").length, 2);
  });
}

stubTest("an explicit null olderThanDays keeps the 7-day default", async () => {
  install(adminRoles);
  resetCaller();
  const response = await call({
    env: "development",
    body: { confirm: "DELETE_ALL", olderThanDays: null },
  });
  assertEquals(response.status, 200);
  const payload = await response.json();
  const expected = Date.now() - 7 * 24 * 60 * 60 * 1000;
  assert(Math.abs(Date.parse(payload.cutoff_date) - expected) < 60_000);
});

stubTest("a numeric-string olderThanDays is honoured", async () => {
  install(adminRoles);
  resetCaller();
  const response = await call({
    env: "development",
    body: { confirm: "DELETE_ALL", olderThanDays: "30" },
  });
  assertEquals(response.status, 200);
  const payload = await response.json();
  const expected = Date.now() - 30 * 24 * 60 * 60 * 1000;
  assert(Math.abs(Date.parse(payload.cutoff_date) - expected) < 60_000);
});

for (const status of [403, 500]) {
  stubTest(
    `the resolver status ${status} is passed through with no query`,
    async () => {
      const client = install(adminRoles);
      setCallerTenantAnswer({ error: `resolver-${status}`, status });
      const response = await call({ env: "development" });
      assertEquals(response.status, status);
      assertEquals((await response.json()).error, `resolver-${status}`);
      assertEquals(client.calls.length, 0);
    },
  );
}

// INV-SEC-037: every response class answers the allowlisted origin, never *.
stubTest("every response class answers the allowlisted origin", async () => {
  const origin = "https://attacker.example";
  const deleteFails: Responder = (op) =>
    op.table === "user_roles"
      ? { data: [{ role: "owner", organization_id: null }] }
      : { error: { message: "fk" } };
  const cases: Array<[number, () => Promise<Response>]> = [
    [403, () => {
      install(adminRoles);
      resetCaller();
      return call({ env: null, origin });
    }],
    [401, () => {
      install(adminRoles);
      setCallerTenantAnswer({ error: "no auth", status: 401 });
      return call({ env: "development", origin });
    }],
    [403, () => {
      install((op) =>
        op.table === "user_roles"
          ? { data: [{ role: "teacher", organization_id: null }] }
          : { count: 1 }
      );
      resetCaller();
      return call({ env: "development", origin });
    }],
    [400, () => {
      install(adminRoles);
      resetCaller();
      return call({ env: "development", origin, body: {} });
    }],
    [400, () => {
      install(adminRoles);
      resetCaller();
      return call({
        env: "development",
        origin,
        body: { confirm: "DELETE_ALL", olderThanDays: -1 },
      });
    }],
    [200, () => {
      install(adminRoles);
      resetCaller();
      return call({ env: "development", origin });
    }],
    [500, () => {
      install(deleteFails);
      resetCaller();
      return call({ env: "development", origin });
    }],
  ];
  for (const [status, run] of cases) {
    const response = await run();
    assertEquals(response.status, status);
    assertEquals(
      response.headers.get("Access-Control-Allow-Origin"),
      CANONICAL,
    );
    await response.body?.cancel();
  }
});

// The role check precedes body validation: a non-admin learns nothing about
// the body contract and a malformed body never shadows the 403.
for (
  const body of [
    {},
    null,
    { confirm: "DELETE_ALL", olderThanDays: -1 },
    { confirm: "DELETE_ALL", olderThanDays: 36501 },
  ]
) {
  stubTest(
    `a non-admin with body ${JSON.stringify(body)} gets 403, not a 400`,
    async () => {
      const client = install((op) =>
        op.table === "user_roles"
          ? { data: [{ role: "teacher", organization_id: null }] }
          : { count: 9 }
      );
      resetCaller();
      const response = await call({ env: "development", body });
      assertEquals(response.status, 403);
      assertEquals((await response.json()).error, "Forbidden");
      assertEquals(client.calls.filter((op) => op.verb === "delete").length, 0);
    },
  );
}

stubTest(
  "a non-OPTIONS response echoes an allowlisted non-canonical origin",
  async () => {
    const origin = "http://localhost:8080";
    for (const [status, env] of [[403, null], [200, "development"]] as const) {
      install(adminRoles);
      resetCaller();
      const response = await call({ env, origin });
      assertEquals(response.status, status);
      assertEquals(response.headers.get("Access-Control-Allow-Origin"), origin);
      await response.body?.cancel();
    }
  },
);

for (
  const [days, label] of [
    [" 30 ", "padded string"],
    ["1.5", "decimal string"],
  ] as const
) {
  stubTest(`olderThanDays ${label} ${JSON.stringify(days)} is honoured`, async () => {
    install(adminRoles);
    resetCaller();
    const response = await call({
      env: "development",
      body: { confirm: "DELETE_ALL", olderThanDays: days },
    });
    assertEquals(response.status, 200);
    const payload = await response.json();
    const expected = Date.now() - Number(days.trim()) * 24 * 60 * 60 * 1000;
    assert(Math.abs(Date.parse(payload.cutoff_date) - expected) < 60_000);
  });
}
