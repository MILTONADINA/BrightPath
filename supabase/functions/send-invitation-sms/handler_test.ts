// Edge handler tests: authz denial, validation, provider errors, write { error } checks (supabase/AGENTS.md).
// INV-SEC-038 (service-only relay, body validation, checked tracking writes, no wildcard CORS).
// Behavioural tests for send-invitation-sms (the existing
// _shared/send-invitation-sms-update_test.ts only reads its source text).
//
// The REAL entrypoint runs against an in-memory PostgREST / functions.invoke
// double (loadEdgeHandler rewrites only import specifiers; send-auth.ts is the
// real module). Covered:
//   authz denial   - no header 401; anon key or a tenant user JWT 403; the
//                    internal service caller only
//   validation     - idempotency key and phone/message/tenant_id required
//   provider errors- an invoke error, or a non-success send, is a 500 and never
//                    marks the invitation as sent
//   writes         - the tracking SELECT precedes the billable invoke, and the
//                    tracking UPDATE's `{ error }` / missing row is checked
//
// Run:
//   bash scripts/test-edge-functions.sh \
//     supabase/functions/send-invitation-sms/handler_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import { loadEdgeHandler } from "../_shared/testing/load-edge-handler.ts";
import {
  clearCreateClientStub,
  createFakeSupabaseClient,
  type FakeSupabaseClient,
  type PostgrestOp,
  type PostgrestResult,
  setCreateClientStub,
} from "../_shared/testing/fake-supabase-client.ts";

const SERVICE_KEY = "service-role-key-for-tests";
Deno.env.set("SUPABASE_URL", "https://stub.supabase.test");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", SERVICE_KEY);
Deno.env.set("SUPABASE_ANON_KEY", "anon-key-for-tests");

const loaded = await loadEdgeHandler(new URL("./index.ts", import.meta.url), {
  "../_shared/release-contained-serve.ts": new URL(
    "../_shared/testing/serve-capture.ts",
    import.meta.url,
  ).href,
  "https://esm.sh/@supabase/supabase-js@2": new URL(
    "../_shared/testing/fake-supabase-client.ts",
    import.meta.url,
  ).href,
});

const CANONICAL = "https://bright-path-ten.vercel.app";
const TENANT = "tenant-sms-a";
const INVITE = "invite-sms-1";
const PHONE = "+254700000001";

const DATA = {
  phone: PHONE,
  message: "Join BrightPath",
  tenant_id: TENANT,
  invitation_id: INVITE,
};

interface World {
  client: FakeSupabaseClient;
  invokes: Array<{ name: string; options: unknown }>;
}

function world(options: {
  read?: PostgrestResult;
  update?: PostgrestResult;
  sms?: { data: unknown; error: unknown };
}): World {
  const invokes: World["invokes"] = [];
  const client = createFakeSupabaseClient({
    respond: (op: PostgrestOp) =>
      op.verb === "update"
        ? (options.update ?? { data: { id: INVITE } })
        : (options.read ?? { data: { metadata: { keep: "me" } } }),
    invoke: (name, invokeOptions) => {
      invokes.push({ name, options: invokeOptions });
      return Promise.resolve(
        options.sms ??
          { data: { success: true, message_id: "sms-9" }, error: null },
      );
    },
  });
  setCreateClientStub(() => client);
  return { client, invokes };
}

// The stub is process-global: clear it even when an assertion throws.
function stubTest(name: string, fn: () => void | Promise<void>) {
  Deno.test(name, async () => {
    try {
      await fn();
    } finally {
      clearCreateClientStub();
    }
  });
}

async function assertSmsFailure(response: Response) {
  const body = await response.json();
  assertEquals(body.success, false);
  assertEquals(body.error, "Failed to send SMS invitation");
}

function call(
  init: {
    token?: string | null;
    key?: string | null;
    data?: unknown;
    raw?: string;
    origin?: string;
    method?: string;
  } = {},
) {
  const headers: Record<string, string> = {};
  if (init.token !== null) {
    headers.Authorization = `Bearer ${init.token ?? SERVICE_KEY}`;
  }
  if (init.key !== null) headers["x-idempotency-key"] = init.key ?? "key-1";
  if (init.origin) headers.origin = init.origin;
  const method = init.method ?? "POST";
  return loaded.handler(
    new Request("https://stub.supabase.test/send-invitation-sms", {
      method,
      headers,
      body: method === "OPTIONS"
        ? undefined
        : init.raw ?? JSON.stringify({ data: init.data ?? DATA }),
    }),
  );
}

stubTest("OPTIONS answers with allowlisted CORS and no effects", async () => {
  const w = world({});
  const response = await call({
    method: "OPTIONS",
    origin: `${CANONICAL}.evil.example`,
  });
  assertEquals(response.status, 200);
  assertEquals(response.headers.get("Access-Control-Allow-Origin"), CANONICAL);
  await response.body?.cancel();
  assertEquals(w.client.calls.length + w.invokes.length, 0);
});

stubTest("no Authorization header -> 401, no effects", async () => {
  const w = world({});
  const response = await call({ token: null });
  assertEquals(response.status, 401);
  assertEquals((await response.json()).error, "Missing authorization header");
  assertEquals(w.client.calls.length + w.invokes.length, 0);
});

for (
  const [label, token] of [
    ["the anon key", "anon-key-for-tests"],
    ["a tenant user JWT", "some-tenant-user-jwt"],
  ] as const
) {
  stubTest(`${label} -> 403 and no read, invoke or write`, async () => {
    const w = world({});
    const response = await call({ token });
    assertEquals(response.status, 403);
    assertEquals(
      (await response.json()).error,
      "Messaging relay requires an internal service caller",
    );
    assertEquals(w.client.calls.length + w.invokes.length, 0);
  });
}

stubTest("missing X-Idempotency-Key -> 400, no effects", async () => {
  const w = world({});
  for (const key of [null, "   "]) {
    const response = await call({ key });
    assertEquals(response.status, 400);
    assertEquals(
      (await response.json()).error,
      "X-Idempotency-Key is required",
    );
  }
  assertEquals(w.client.calls.length + w.invokes.length, 0);
});

stubTest("missing phone / message / tenant_id -> 400, no effects", async () => {
  const w = world({});
  for (const field of ["phone", "message", "tenant_id"]) {
    const response = await call({ data: { ...DATA, [field]: "" } });
    assertEquals(response.status, 400, field);
    assertEquals(
      (await response.json()).error,
      "Missing required fields: phone, message, tenant_id",
      field,
    );
  }
  assertEquals(w.client.calls.length + w.invokes.length, 0);
});

stubTest("a failed tracking read stops before the billable send", async () => {
  const w = world({ read: { error: { message: "db down" } } });
  const response = await call();
  assertEquals(response.status, 500);
  await assertSmsFailure(response);
  assertEquals(w.invokes.length, 0);
});

stubTest(
  "a tracking read error is fatal even when a row is also returned",
  async () => {
    const w = world({
      read: { data: { metadata: {} }, error: { message: "partial failure" } },
    });
    const response = await call();
    assertEquals(response.status, 500);
    await assertSmsFailure(response);
    assertEquals(w.invokes.length, 0);
  },
);

stubTest(
  "a missing tracking row (cross-tenant id) stops before the send",
  async () => {
    const w = world({ read: { data: null } });
    const response = await call();
    assertEquals(response.status, 500);
    await assertSmsFailure(response);
    assertEquals(w.invokes.length, 0);
    assertEquals(w.client.calls.filter((o) => o.verb === "update").length, 0);
  },
);

stubTest(
  "a send-sms invoke error is a 500 and never marks the invitation sent",
  async () => {
    const w = world({
      sms: { data: null, error: { message: "provider 502" } },
    });
    const response = await call();
    assertEquals(response.status, 500);
    await assertSmsFailure(response);
    assertEquals(w.invokes.length, 1);
    assertEquals(w.client.calls.filter((o) => o.verb === "update").length, 0);
  },
);

stubTest(
  "a non-success provider result is a 500 and writes no tracking",
  async () => {
    const w = world({ sms: { data: { success: false }, error: null } });
    const response = await call();
    assertEquals(response.status, 500);
    const notSent = await response.json();
    assertEquals(notSent.success, false);
    assertEquals(notSent.data.sent, false);
    assertEquals(
      notSent.message,
      "SMS invitation not sent",
      "a failed send must not claim the invitation was sent",
    );
    assertEquals(w.client.calls.filter((o) => o.verb === "update").length, 0);
  },
);

stubTest(
  "success relays idempotently and merges tenant-scoped tracking metadata",
  async () => {
    const w = world({});
    const response = await call({ key: "idem-77" });
    assertEquals(response.status, 200);
    const body = await response.json();
    assertEquals(body.success, true);
    assertEquals(body.data.message_id, "sms-9");

    const [invoke] = w.invokes;
    assertEquals(invoke.name, "send-sms");
    const options = invoke.options as {
      body: Record<string, unknown>;
      headers: Record<string, string>;
    };
    assertEquals(options.body, {
      phone_number: PHONE,
      message: "Join BrightPath",
      tenant_id: TENANT,
    });
    assertEquals(options.headers["x-idempotency-key"], "idem-77");
    assertEquals(
      options.headers.Authorization,
      `Bearer ${SERVICE_KEY}`,
      "the caller's service credential must be forwarded to send-sms",
    );

    const ops = w.client.calls;
    assertEquals(ops.map((o) => o.verb), ["select", "update"]);
    const update = ops[1];
    const metadata = (update.payload as { metadata: Record<string, unknown> })
      .metadata;
    assertEquals(metadata.keep, "me", "existing metadata must be preserved");
    assertEquals(metadata.sms_sent, true);
    assertEquals(metadata.sms_message_id, "sms-9");
    assertEquals(typeof metadata.sms_sent_at, "string");
    assert(
      Math.abs(Date.parse(metadata.sms_sent_at as string) - Date.now()) <
        60_000,
      "sms_sent_at must be a current ISO timestamp",
    );
    assertEquals(body.message, "SMS invitation sent");
    assertEquals(body.data.tracked, true);
    assertEquals(metadata.sms_simulated, false);
    for (const op of ops) {
      assert(
        op.filters.some((f) =>
          f.column === "tenant_id" && f.value === TENANT && f.op === "eq"
        ),
        `${op.verb} must be tenant-scoped`,
      );
      assert(
        op.filters.some((f) =>
          f.column === "id" && f.value === INVITE && f.op === "eq"
        ),
      );
    }
  },
);

stubTest("a failed tracking update is a 500, not a silent 200", async () => {
  const w = world({ update: { error: { message: "write failed" } } });
  const response = await call();
  assertEquals(response.status, 500);
  await assertSmsFailure(response);
  // The 500 must come from the checked `{ error }` after the update ran.
  assertEquals(w.client.calls.filter((o) => o.verb === "update").length, 1);
});

stubTest("a tracking update that matched no row is a 500", async () => {
  const w = world({ update: { data: null } });
  const response = await call();
  assertEquals(response.status, 500);
  await assertSmsFailure(response);
  assertEquals(w.client.calls.filter((o) => o.verb === "update").length, 1);
});

stubTest(
  "without an invitation_id the SMS is sent and no tracking row is touched",
  async () => {
    const w = world({});
    const response = await call({
      data: { ...DATA, invitation_id: undefined },
    });
    assertEquals(response.status, 200);
    // The caller must be able to tell the send was not tracked.
    assertEquals((await response.json()).data.tracked, false);
    assertEquals(w.invokes.length, 1);
    assertEquals(w.client.calls.length, 0);
  },
);

stubTest(
  "a simulated send reports simulation and still records tracking",
  async () => {
    const w = world({
      sms: {
        data: { success: true, simulation: true, message_id: "sim-1" },
        error: null,
      },
    });
    const response = await call();
    assertEquals(response.status, 200);
    const body = await response.json();
    assertEquals(body.success, true);
    assertEquals(body.data.simulation, true);
    assertEquals(
      body.message,
      "SMS invitation simulated (no API key configured)",
    );
    assertEquals(w.client.calls.filter((o) => o.verb === "update").length, 1);
    // A simulated send must not be indistinguishable from a real one in the
    // persisted tracking metadata.
    const update = w.client.calls.find((o) => o.verb === "update");
    const metadata = (update?.payload as { metadata: Record<string, unknown> })
      .metadata;
    assertEquals(metadata.sms_simulated, true);
  },
);

for (
  const [label, sms] of [
    ["data:null with error:null", { data: null, error: null }],
    ["simulation:true with success:false", {
      data: { success: false, simulation: true },
      error: null,
    }],
    ["data:{} with no success", { data: {}, error: null }],
  ] as const
) {
  stubTest(`${label} is a 500 "not sent" and writes no tracking`, async () => {
    const w = world({ sms });
    const response = await call();
    assertEquals(response.status, 500);
    const body = await response.json();
    assertEquals(body.success, false);
    assertEquals(body.message, "SMS invitation not sent");
    assertEquals(body.data.sent, false);
    assertEquals(w.invokes.length, 1);
    assertEquals(w.client.calls.filter((o) => o.verb === "update").length, 0);
  });
}

// invitation_id is optional, but a supplied-yet-unusable value must be a 400
// before the billable send, never a silent untracked 200.
for (const bad of ["", "   ", 0, false, 7, {}, []]) {
  stubTest(
    `invitation_id ${JSON.stringify(bad)} -> 400, no effects`,
    async () => {
      const w = world({});
      const response = await call({ data: { ...DATA, invitation_id: bad } });
      assertEquals(response.status, 400);
      const body = await response.json();
      assertEquals(body.success, false);
      assertEquals(
        body.error,
        "invitation_id must be a non-empty string when supplied",
      );
      assertEquals(w.client.calls.length + w.invokes.length, 0);
    },
  );
}

stubTest(
  "a null invitation_id is the untracked path (200, tracked:false)",
  async () => {
    const w = world({});
    const response = await call({ data: { ...DATA, invitation_id: null } });
    assertEquals(response.status, 200);
    assertEquals((await response.json()).data.tracked, false);
    assertEquals(w.invokes.length, 1);
    assertEquals(w.client.calls.length, 0);
  },
);

for (const field of ["phone", "message", "tenant_id"]) {
  for (const bad of [5, true, {}, ["x"]]) {
    stubTest(
      `non-string ${field} ${JSON.stringify(bad)} -> 400, no effects`,
      async () => {
        const w = world({});
        const response = await call({ data: { ...DATA, [field]: bad } });
        assertEquals(response.status, 400);
        assertEquals(
          (await response.json()).error,
          "Missing required fields: phone, message, tenant_id",
        );
        assertEquals(w.client.calls.length + w.invokes.length, 0);
      },
    );
  }
}

stubTest(
  "a non-OPTIONS response echoes an allowlisted non-canonical origin",
  async () => {
    const origin = "http://localhost:8080";
    world({});
    for (
      const [status, run] of [
        [401, () => call({ token: null, origin })],
        [200, () => call({ origin })],
        [400, () => call({ key: null, origin })],
      ] as const
    ) {
      const response = await run();
      assertEquals(response.status, status);
      assertEquals(response.headers.get("Access-Control-Allow-Origin"), origin);
      await response.body?.cancel();
    }
  },
);

const BODY_SHAPE_ERROR = "Request body must be { data: {...} }";
const MISSING_FIELDS_ERROR =
  "Missing required fields: phone, message, tenant_id";

// Each malformed body must hit the intended guard. Asserting the exact error
// keeps the shape check (index.ts "typeof data !== object") distinguishable
// from the later missing-fields check, which also answers 400.
for (
  const [label, raw, error] of [
    ["invalid JSON", "{not json", BODY_SHAPE_ERROR],
    ["a JSON null body", "null", BODY_SHAPE_ERROR],
    [
      "a body without a data key",
      JSON.stringify({ other: 1 }),
      BODY_SHAPE_ERROR,
    ],
    ["data: null", JSON.stringify({ data: null }), BODY_SHAPE_ERROR],
    ["a string data", JSON.stringify({ data: "x" }), BODY_SHAPE_ERROR],
    ["a numeric data", JSON.stringify({ data: 5 }), BODY_SHAPE_ERROR],
    ["a boolean data", JSON.stringify({ data: true }), BODY_SHAPE_ERROR],
    ["an empty-array data", JSON.stringify({ data: [] }), MISSING_FIELDS_ERROR],
    ["a JSON string body", JSON.stringify("text"), BODY_SHAPE_ERROR],
    ["a JSON number body", "5", BODY_SHAPE_ERROR],
    ["a JSON array body", JSON.stringify([{ data: DATA }]), BODY_SHAPE_ERROR],
    [
      "an empty-object data",
      JSON.stringify({ data: {} }),
      MISSING_FIELDS_ERROR,
    ],
  ] as const
) {
  stubTest(`${label} -> 400 (${error}) and no effects`, async () => {
    const w = world({});
    const response = await call({ raw });
    assertEquals(response.status, 400);
    const body = await response.json();
    assertEquals(body.success, false);
    assertEquals(body.error, error);
    assertEquals(w.client.calls.length + w.invokes.length, 0);
  });
}

// INV-SEC-038: no response may answer a wildcard or reflected origin.
stubTest(
  "every response class answers the allowlisted origin, never *",
  async () => {
    const origin = "https://attacker.example";
    const cases: Array<[number, () => Promise<Response>]> = [
      [401, () => call({ token: null, origin })],
      [403, () => call({ token: "some-tenant-user-jwt", origin })],
      [400, () => call({ key: null, origin })],
      [400, () => call({ raw: "{not json", origin })],
      [200, () => {
        world({});
        return call({ origin });
      }],
      [500, () => {
        world({ sms: { data: null, error: { message: "boom" } } });
        return call({ origin });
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
  },
);

stubTest(
  "a stored metadata:null is treated as an empty bag and tracking is persisted",
  async () => {
    const w = world({ read: { data: { metadata: null } } });
    const response = await call();
    assertEquals(response.status, 200);
    await response.body?.cancel();
    const update = w.client.calls.find((o) => o.verb === "update");
    const metadata = (update?.payload as { metadata: Record<string, unknown> })
      .metadata;
    assertEquals(metadata.sms_sent, true);
    assertEquals(metadata.sms_message_id, "sms-9");
    assertEquals(metadata.sms_simulated, false);
  },
);

// Authentication/authorization is decided before the idempotency-key 400.
for (
  const [label, token, status] of [
    ["no Authorization header", null, 401],
    ["the anon key", "anon-key-for-tests", 403],
    ["a tenant user JWT", "some-tenant-user-jwt", 403],
  ] as const
) {
  stubTest(
    `${label} with no idempotency key -> ${status}, not the key 400`,
    async () => {
      const w = world({});
      const response = await call({ token, key: null });
      assertEquals(response.status, status);
      await response.body?.cancel();
      assertEquals(w.client.calls.length + w.invokes.length, 0);
    },
  );
}

// Round-10: only a literal boolean true is a delivered send. A truthy
// non-boolean must not be recorded as sms_sent nor answered with 200.
for (const truthy of ["false", "true", 1, "yes", {}, []]) {
  for (const tracked of [true, false]) {
    stubTest(
      `downstream success ${JSON.stringify(truthy)} (${
        tracked ? "tracked" : "untracked"
      }) -> 500, nothing recorded`,
      async () => {
        const w = world({
          sms: { data: { success: truthy, message_id: "m" }, error: null },
        });
        const response = await call({
          data: tracked ? DATA : { ...DATA, invitation_id: undefined },
        });
        assertEquals(response.status, 500);
        const body = await response.json();
        assertEquals(body.success, false);
        assertEquals(body.message, "SMS invitation not sent");
        assertEquals(body.data.sent, false);
        assertEquals(w.client.calls.filter((o) => o.verb === "update").length, 0);
      },
    );
  }
}

stubTest("padded tenant_id / invitation_id / phone are trimmed before use", async () => {
  const w = world({});
  const response = await call({
    data: {
      ...DATA,
      tenant_id: `  ${TENANT} `,
      invitation_id: ` ${INVITE}\n`,
      phone: ` ${PHONE} `,
    },
  });
  assertEquals(response.status, 200);
  for (const op of w.client.calls) {
    assert(
      op.filters.some((f) =>
        f.column === "tenant_id" && f.value === TENANT && f.op === "eq"
      ),
      `${op.verb} must filter on the trimmed tenant_id`,
    );
    assert(
      op.filters.some((f) =>
        f.column === "id" && f.value === INVITE && f.op === "eq"
      ),
      `${op.verb} must filter on the trimmed invitation_id`,
    );
  }
  const sent = w.invokes[0].options as { body: Record<string, unknown> };
  assertEquals(sent.body.tenant_id, TENANT);
  assertEquals(sent.body.phone_number, PHONE);
});
