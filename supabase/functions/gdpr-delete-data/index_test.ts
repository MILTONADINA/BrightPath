// Behavioural tests for the GDPR right-to-erasure edge function.
//
// Covers three generations of defect in this one handler:
//
// R9-21 (already fixed, locked in here): the durable gdpr_requests INSERT was
//   terminated with `.catch(() => {})` and the profiles UPDATE result was never
//   checked, so a rejected write still returned 200 / { success: true } and the
//   user was falsely told their data would be deleted.
//
// F1167 (fixed here): the function had no notion of scope. A caller asking for
//   TENANT-WIDE erasure (the portal's admin "Delete All Tenant Data" control)
//   was silently downgraded to a self-erasure of the caller's own profile and
//   answered 200, so the operator believed a tenant deletion request existed
//   while the canonical tenant workflow had nothing to process.
//
// F1168 (fixed here): the "account deactivated immediately" claim was false.
//   The function wrote profiles.status = 'inactive', which is NOT one of
//   SupabaseStrategy's DISABLED_STATUSES (['suspended','archived','disabled'],
//   supabase.strategy.ts:145), so the caller's JWT and user_roles kept working;
//   no session was revoked either.
//
// The handler is exported (serve() is guarded by import.meta.main, matching
// onboarding-standalone/index.ts) so these are real request/response tests
// against fake supabase clients, not source-string assertions.
//
// Run: deno test --no-lock --no-check --allow-all \
//        supabase/functions/gdpr-delete-data/index_test.ts
import {
  assert,
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { handleGdprDeleteData, resolveErasureScope } from "./index.ts";

const CALLER_ID = "f1168-user-11111111-1111-1111-1111-111111111111";
const CALLER_TENANT = "f1168-tenant-22222222-2222-2222-2222-222222222222";
const CALLER_TOKEN = "f1167-caller-access-token";
const ENV: Record<string, string> = {
  SUPABASE_URL: "https://gdpr.test.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "service-role-key-fixture",
};
const TRUTHFUL_SUCCESS_MESSAGE =
  "Erasure request recorded. Your account has been deactivated. No automatic data erasure is currently scheduled; contact support to arrange completion.";

type Call =
  | { kind: "select"; table: string; columns: string; id: unknown }
  | { kind: "insert"; table: string; row: Record<string, unknown> }
  | { kind: "update"; table: string; patch: Record<string, unknown>; id: unknown }
  | { kind: "signOut"; token: unknown; scope: unknown }
  | { kind: "client"; authorization: unknown };

type FakeOptions = {
  user?: { id: string } | null;
  authError?: unknown;
  profile?: { tenant_id: string | null } | null;
  profileFetchError?: unknown;
  insertError?: unknown;
  updateError?: unknown;
  signOutError?: unknown;
};

function fakeDeps(options: FakeOptions = {}) {
  const calls: Call[] = [];
  const {
    user = { id: CALLER_ID },
    authError = null,
    profile = { tenant_id: CALLER_TENANT },
    profileFetchError = null,
    insertError = null,
    updateError = null,
    signOutError = null,
  } = options;

  const createSupabaseClient = (
    _url: string,
    _key: string,
    clientOptions?: Record<string, unknown>,
  ) => {
    const global = clientOptions?.global as
      | { headers?: Record<string, string> }
      | undefined;
    const authorization = global?.headers?.Authorization ?? null;
    calls.push({ kind: "client", authorization });

    return {
      auth: {
        getUser: () =>
          Promise.resolve({ data: { user }, error: authError }),
        admin: {
          signOut: (token: unknown, scope: unknown) => {
            calls.push({ kind: "signOut", token, scope });
            return Promise.resolve({ data: null, error: signOutError });
          },
        },
      },
      from: (table: string) => ({
        select: (columns: string) => ({
          eq: (_column: string, id: unknown) => ({
            single: () => {
              calls.push({ kind: "select", table, columns, id });
              return Promise.resolve({
                data: profile,
                error: profileFetchError,
              });
            },
          }),
        }),
        insert: (row: Record<string, unknown>) => {
          calls.push({ kind: "insert", table, row });
          return Promise.resolve({ error: insertError });
        },
        update: (patch: Record<string, unknown>) => ({
          eq: (_column: string, id: unknown) => {
            calls.push({ kind: "update", table, patch, id });
            return Promise.resolve({ error: updateError });
          },
        }),
      }),
    };
  };

  return {
    calls,
    deps: {
      getEnv: (name: string) => ENV[name],
      createSupabaseClient,
    },
  };
}

function request(body: unknown, authorization: string | null = `Bearer ${CALLER_TOKEN}`) {
  return new Request("https://edge.test/gdpr-delete-data", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(authorization ? { Authorization: authorization } : {}),
      origin: "https://portal.test",
    },
    body: JSON.stringify(body),
  });
}

async function captureErrors<T>(run: () => Promise<T>): Promise<{
  result: T;
  logged: string[];
}> {
  const logged: string[] = [];
  const original = console.error;
  console.error = (...args: unknown[]) => {
    logged.push(args.map((a) => String(a)).join(" "));
  };
  try {
    const result = await run();
    return { result, logged };
  } finally {
    console.error = original;
  }
}

const writes = (calls: Call[]) =>
  calls.filter((c) => c.kind === "insert" || c.kind === "update");

// ---------------------------------------------------------------------------
// F1167 — scope is honoured or refused, never silently downgraded
// ---------------------------------------------------------------------------

for (
  const body of [
    { confirmDelete: true, scope: "tenant" },
    { confirmDelete: true, scope: "all" },
    { confirmDelete: true, scope: "TENANT" },
    { confirmDelete: true, tenantWide: true },
    { confirmDelete: true, tenant_wide: true },
    { confirmDelete: true, scope: 42 },
    { confirmDelete: true, scope: "" },
  ]
) {
  Deno.test(`F1167: ${JSON.stringify(body)} is refused, not downgraded to a self-erasure`, async () => {
    const { calls, deps } = fakeDeps();
    const response = await handleGdprDeleteData(request(body), deps);

    assertEquals(response.status, 400);
    const payload = await response.json();
    assertStringIncludes(payload.error, "only your own account");
    assertStringIncludes(
      payload.error,
      "POST /settings/data-privacy/deletion-request",
    );
    assertEquals(payload.success, undefined);
    // Nothing may be written, and the caller must NOT be told a request exists.
    assertEquals(writes(calls).length, 0);
  });
}

Deno.test("F1167: the honoured scope is reported back on the self-erasure path", async () => {
  const { deps } = fakeDeps();
  const response = await handleGdprDeleteData(
    request({ confirmDelete: true }),
    deps,
  );
  assertEquals(response.status, 200);
  const payload = await response.json();
  assertEquals(payload.success, true);
  assertEquals(payload.scope, "self");
});

Deno.test("F1167: resolveErasureScope defaults to self and refuses everything else", () => {
  assertEquals(resolveErasureScope({}), "self");
  assertEquals(resolveErasureScope({ scope: "self" }), "self");
  assertEquals(resolveErasureScope({ scope: " SELF " }), "self");
  assertEquals(resolveErasureScope({ scope: "tenant" }), null);
  assertEquals(resolveErasureScope({ scope: "tenant_data" }), null);
  assertEquals(resolveErasureScope({ tenantWide: true }), null);
  assertEquals(resolveErasureScope({ scope: null }), "self");
});

// ---------------------------------------------------------------------------
// F1167b — the tenant-wide refusal must be reachable in EVERY shape
//
// The refusal above was written against `tenantWide === true` only, and an
// absent scope resolves to "self". So every tenant-wide signal that is not a
// JSON boolean — `"true"` from a form/query-string proxy, `1` from a Dart or
// curl caller, a `tenant-wide` header-style key, or a body asking for both
// scopes at once — fell straight past the guard into the "self" default and was
// silently narrowed to a self-erasure answered 200/{success:true}. That is the
// exact defect the guard exists to prevent, reintroduced by a coercion gap.
// ---------------------------------------------------------------------------

for (
  const body of [
    { confirmDelete: true, tenantWide: "true" },
    { confirmDelete: true, tenantWide: 1 },
    { confirmDelete: true, tenant_wide: 1 },
    { confirmDelete: true, tenant_wide: "yes" },
    { confirmDelete: true, "tenant-wide": "on" },
    { confirmDelete: true, tenantWide: {} },
    { confirmDelete: true, allTenantData: true },
    { confirmDelete: true, organizationWide: "1" },
    // Asks for both at once: `body.scope ?? body.erasureScope` read only the
    // first key, resolved "self", and honoured it.
    { confirmDelete: true, scope: "self", erasureScope: "tenant" },
    { confirmDelete: true, scope: "self", deletionScope: "all" },
  ]
) {
  Deno.test(`F1167b: ${JSON.stringify(body)} is refused, never narrowed to a self-erasure`, async () => {
    const { calls, deps } = fakeDeps();
    const response = await handleGdprDeleteData(request(body), deps);

    assertEquals(response.status, 400);
    const payload = await response.json();
    assertStringIncludes(payload.error, "only your own account");
    assertStringIncludes(
      payload.error,
      "POST /settings/data-privacy/deletion-request",
    );
    assertEquals(payload.success, undefined);
    // Nothing written — in particular the caller's own profile is NOT archived,
    // which is how this defect locked an admin out of their own account.
    assertEquals(writes(calls).length, 0);
  });
}

Deno.test("F1167b: resolveErasureScope refuses non-boolean tenant-wide flags", () => {
  assertEquals(resolveErasureScope({ tenantWide: "true" }), null);
  assertEquals(resolveErasureScope({ tenantWide: 1 }), null);
  assertEquals(resolveErasureScope({ tenant_wide: "YES" }), null);
  assertEquals(resolveErasureScope({ "tenant-wide": "on" }), null);
  assertEquals(resolveErasureScope({ tenantWide: [] }), null);
  assertEquals(resolveErasureScope({ wholeTenant: true }), null);
  assertEquals(
    resolveErasureScope({ scope: "self", erasureScope: "tenant" }),
    null,
  );
  assertEquals(resolveErasureScope({ requestScope: "tenant" }), null);
});

// ---------------------------------------------------------------------------
// F1168 — the erasure actually revokes access
// ---------------------------------------------------------------------------

Deno.test("F1168: the profile is archived (a status the API rejects), not left 'inactive'", async () => {
  const { calls, deps } = fakeDeps();
  const response = await handleGdprDeleteData(
    request({ confirmDelete: true }),
    deps,
  );
  assertEquals(response.status, 200);

  const updates = calls.filter(
    (c): c is Extract<Call, { kind: "update" }> => c.kind === "update",
  );
  assert(updates.length > 0, "expected a profiles update");
  assertEquals(updates.length, 1);
  assertEquals(updates[0].table, "profiles");
  assertEquals(updates[0].id, CALLER_ID);
  // 'inactive' is NOT in SupabaseStrategy's DISABLED_STATUSES, so it left the
  // caller's JWT and roles fully usable.
  assertEquals(updates[0].patch.status, "archived");
  assert(
    typeof updates[0].patch.archived_at === "string" &&
      !Number.isNaN(Date.parse(updates[0].patch.archived_at as string)),
    "archived_at must be stamped with a real timestamp",
  );
});

Deno.test("F1168: every live session is revoked with a service-role client", async () => {
  const { calls, deps } = fakeDeps();
  const response = await handleGdprDeleteData(
    request({ confirmDelete: true }),
    deps,
  );
  assertEquals(response.status, 200);

  const signOuts = calls.filter(
    (c): c is Extract<Call, { kind: "signOut" }> => c.kind === "signOut",
  );
  assert(signOuts.length > 0, "the erasure must revoke the caller's sessions");
  assertEquals(signOuts.length, 1);
  // The bare access token, not the raw "Bearer …" header, and a GLOBAL logout
  // so the refresh tokens cannot mint a fresh session.
  assertEquals(signOuts[0].token, CALLER_TOKEN);
  assertEquals(signOuts[0].scope, "global");

  // The admin logout is unreachable with the caller's own key, so a second
  // client must be built WITHOUT the caller-header override.
  const clients = calls.filter(
    (c): c is Extract<Call, { kind: "client" }> => c.kind === "client",
  );
  assertEquals(clients.length, 2);
  assertEquals(clients[0].authorization, `Bearer ${CALLER_TOKEN}`);
  assertEquals(clients[1].authorization, null);
});

Deno.test("F1168: session revocation runs only after the request is durably recorded", async () => {
  const { calls, deps } = fakeDeps();
  await handleGdprDeleteData(request({ confirmDelete: true }), deps);

  const order = calls.map((c) => c.kind);
  const insertAt = order.indexOf("insert");
  const updateAt = order.indexOf("update");
  const signOutAt = order.indexOf("signOut");
  assert(insertAt > -1 && updateAt > -1 && signOutAt > -1, "expected all three steps");
  assert(insertAt < updateAt, "the durable request must precede the archive");
  assert(updateAt < signOutAt, "sessions are revoked after the archive commits");
});

Deno.test("F1168: a failed session revocation is logged, never swallowed", async () => {
  const { calls, deps } = fakeDeps({
    signOutError: { message: "gotrue unavailable" },
  });
  const { result: response, logged } = await captureErrors(() =>
    handleGdprDeleteData(request({ confirmDelete: true }), deps)
  );

  // PRESERVATION half: the erasure request and the archive already committed,
  // so the user must still be told their request was received (a 500 here
  // would claim nothing was recorded, which is false).
  assertEquals(response.status, 200);
  assertEquals((await response.json()).success, true);
  assertEquals(
    calls.filter((c) => c.kind === "insert").length,
    1,
  );
  assert(logged.length > 0, "expected the revocation failure to be logged");
  assert(
    logged.some((line) =>
      line.includes("failed to revoke sessions") && line.includes(CALLER_ID)
    ),
    `revocation failure must be logged with the user id, got ${JSON.stringify(logged)}`,
  );
});

// ---------------------------------------------------------------------------
// R9-21 — fail-closed on every durable write (regression guard)
// ---------------------------------------------------------------------------

Deno.test("R9-21: a rejected gdpr_requests insert 500s and leaves the profile untouched", async () => {
  const { calls, deps } = fakeDeps({
    insertError: { message: "permission denied for table gdpr_requests" },
  });
  const { result: response } = await captureErrors(() =>
    handleGdprDeleteData(request({ confirmDelete: true }), deps)
  );

  assertEquals(response.status, 500);
  const payload = await response.json();
  assertEquals(payload.success, undefined);
  assertStringIncludes(payload.error, "Could not record your deletion request");
  assertEquals(calls.filter((c) => c.kind === "update").length, 0);
  assertEquals(calls.filter((c) => c.kind === "signOut").length, 0);
});

Deno.test("R9-21: a rejected profiles archive 500s and never reports success", async () => {
  const { calls, deps } = fakeDeps({
    updateError: { message: "new row violates row-level security policy" },
  });
  const { result: response } = await captureErrors(() =>
    handleGdprDeleteData(request({ confirmDelete: true }), deps)
  );

  assertEquals(response.status, 500);
  assertEquals((await response.json()).success, undefined);
  assertEquals(calls.filter((c) => c.kind === "signOut").length, 0);
});

Deno.test("R9-21: a failed profile lookup fails closed before any write", async () => {
  const { calls, deps } = fakeDeps({
    profileFetchError: { message: "JWT expired" },
  });
  const { result: response } = await captureErrors(() =>
    handleGdprDeleteData(request({ confirmDelete: true }), deps)
  );

  assertEquals(response.status, 500);
  assertEquals(writes(calls).length, 0);
});

Deno.test("R9-21: the durable insert is never silently swallowed in source", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assert(
    !src.includes(".catch(() => {})"),
    "the durable gdpr_requests insert must not swallow its failure",
  );
  // profiles has no deletion_requested_at / is_active column — writing them
  // made PostgREST reject the whole erasure path.
  assert(!src.includes("deletion_requested_at"), "no such profiles column");
  assert(!src.includes("is_active"), "no such profiles column");
});

Deno.test("R121-13 / INV-TRUTH-003: success claims only effects this handler performs", async () => {
  const { calls, deps } = fakeDeps();
  const response = await handleGdprDeleteData(
    request({ confirmDelete: true }),
    deps,
  );

  assertEquals(response.status, 200);
  const payload = await response.json();
  assertEquals(payload.message, TRUTHFUL_SUCCESS_MESSAGE);
  assert(!payload.message.includes("30 days"));
  assert(!payload.message.includes("will be deleted"));
  assertEquals(calls.filter((c) => c.kind === "insert").length, 1);
  assertEquals(calls.filter((c) => c.kind === "update").length, 1);
});

// ---------------------------------------------------------------------------
// PRESERVATION — the legitimate self-service path still works end to end
// ---------------------------------------------------------------------------

Deno.test("preservation: the live /settings/privacy caller still succeeds", async () => {
  const { calls, deps } = fakeDeps();
  const response = await handleGdprDeleteData(
    request({ confirmDelete: true, reason: "f1167-user-typed-reason" }),
    deps,
  );

  assertEquals(response.status, 200);
  const payload = await response.json();
  assertEquals(payload.success, true);
  assertEquals(payload.message, TRUTHFUL_SUCCESS_MESSAGE);
  assertEquals(
    response.headers.get("Content-Type"),
    "application/json",
  );

  const inserts = calls.filter(
    (c): c is Extract<Call, { kind: "insert" }> => c.kind === "insert",
  );
  assert(inserts.length > 0, "expected a gdpr_requests row");
  assertEquals(inserts.length, 1);
  assertEquals(inserts[0].table, "gdpr_requests");
  assertEquals(inserts[0].row, {
    user_id: CALLER_ID,
    tenant_id: CALLER_TENANT,
    request_type: "delete",
    status: "pending",
    reason: "f1167-user-typed-reason",
  });
});

Deno.test("preservation: an explicit self scope is accepted (case/whitespace tolerant)", async () => {
  for (const scope of ["self", "SELF", " self "]) {
    const { calls, deps } = fakeDeps();
    const response = await handleGdprDeleteData(
      request({ confirmDelete: true, scope }),
      deps,
    );
    assertEquals(response.status, 200);
    assertEquals((await response.json()).success, true);
    assertEquals(calls.filter((c) => c.kind === "insert").length, 1);
  }
});

Deno.test("preservation: a caller that explicitly says tenantWide:false still gets its self-erasure", async () => {
  for (
    const body of [
      { confirmDelete: true, tenantWide: false },
      { confirmDelete: true, tenant_wide: "false" },
      { confirmDelete: true, tenantWide: 0 },
      { confirmDelete: true, tenantWide: null },
      { confirmDelete: true, scope: "self", erasureScope: null },
    ]
  ) {
    const { calls, deps } = fakeDeps();
    const response = await handleGdprDeleteData(request(body), deps);
    assertEquals(
      response.status,
      200,
      `${JSON.stringify(body)} is a self-erasure, not a tenant ask`,
    );
    const payload = await response.json();
    assertEquals(payload.success, true);
    assertEquals(payload.scope, "self");
    assertEquals(calls.filter((c) => c.kind === "insert").length, 1);
  }
});

Deno.test("preservation: ordinary body keys never trip the tenant-wide refusal", async () => {
  // Nothing here is a scope signal: `reason` is user prose (it may even contain
  // the words "tenant wide"), `tenant_id` is ignored in favour of the caller's
  // own profile row, and `confirmDelete` is the confirmation flag.
  const { calls, deps } = fakeDeps();
  const response = await handleGdprDeleteData(
    request({
      confirmDelete: true,
      reason: "tenant wide cleanup was refused so deleting my own account",
      tenant_id: "attacker-supplied-tenant",
      tenantId: "attacker-supplied-tenant",
    }),
    deps,
  );

  assertEquals(response.status, 200);
  assertEquals((await response.json()).success, true);
  const inserts = calls.filter(
    (c): c is Extract<Call, { kind: "insert" }> => c.kind === "insert",
  );
  assertEquals(inserts.length, 1);
  assertEquals(inserts[0].row.tenant_id, CALLER_TENANT);
});

Deno.test("preservation: a pre-tenant first owner still records a tenant-null request", async () => {
  const { calls, deps } = fakeDeps({ profile: { tenant_id: null } });
  const response = await handleGdprDeleteData(
    request({ confirmDelete: true }),
    deps,
  );

  assertEquals(response.status, 200);
  const inserts = calls.filter(
    (c): c is Extract<Call, { kind: "insert" }> => c.kind === "insert",
  );
  assert(inserts.length === 1, "expected exactly one gdpr_requests row");
  assertEquals(inserts[0].row.tenant_id, null);
  assertEquals(inserts[0].row.user_id, CALLER_ID);
});

Deno.test("preservation: an omitted reason is stored as null, not the string 'undefined'", async () => {
  const { calls, deps } = fakeDeps();
  await handleGdprDeleteData(request({ confirmDelete: true }), deps);
  const inserts = calls.filter(
    (c): c is Extract<Call, { kind: "insert" }> => c.kind === "insert",
  );
  assertEquals(inserts.length, 1);
  assertEquals(inserts[0].row.reason, null);
});

Deno.test("preservation: unconfirmed, unauthenticated and preflight requests are unchanged", async () => {
  const unconfirmed = await handleGdprDeleteData(
    request({ confirmDelete: false }),
    fakeDeps().deps,
  );
  assertEquals(unconfirmed.status, 400);
  assertEquals((await unconfirmed.json()).error, "Deletion not confirmed");

  const noAuth = await handleGdprDeleteData(
    request({ confirmDelete: true }, null),
    fakeDeps().deps,
  );
  assertEquals(noAuth.status, 401);
  assertEquals((await noAuth.json()).error, "Missing authorization");

  const rejectedJwt = await handleGdprDeleteData(
    request({ confirmDelete: true }),
    fakeDeps({ user: null, authError: { message: "invalid claim" } }).deps,
  );
  assertEquals(rejectedJwt.status, 401);
  assertEquals((await rejectedJwt.json()).error, "Unauthorized");

  const preflight = await handleGdprDeleteData(
    new Request("https://edge.test/gdpr-delete-data", { method: "OPTIONS" }),
    fakeDeps().deps,
  );
  assertEquals(preflight.status, 200);
  assertEquals(await preflight.text(), "ok");
});

Deno.test("preservation: the tenant scope comes from the caller's own profile row", async () => {
  const { calls, deps } = fakeDeps();
  await handleGdprDeleteData(
    request({ confirmDelete: true, tenant_id: "attacker-supplied-tenant" }),
    deps,
  );

  const selects = calls.filter(
    (c): c is Extract<Call, { kind: "select" }> => c.kind === "select",
  );
  assertEquals(selects.length, 1);
  assertEquals(selects[0].table, "profiles");
  assertEquals(selects[0].id, CALLER_ID);

  const inserts = calls.filter(
    (c): c is Extract<Call, { kind: "insert" }> => c.kind === "insert",
  );
  assertEquals(inserts.length, 1);
  assertEquals(inserts[0].row.tenant_id, CALLER_TENANT);
});
