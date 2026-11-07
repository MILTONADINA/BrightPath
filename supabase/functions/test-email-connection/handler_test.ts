// Edge handler tests: authz denial, validation, provider errors, write { error } checks (supabase/AGENTS.md).
// INV-SEC-038 (platform-admin gate on platform credentials, no provider detail, no wildcard CORS).
// Behavioural tests for test-email-connection (previously untested).
//
// The REAL entrypoint and the REAL _shared/test-connection-auth.ts run against a
// stubbed network, so each assertion observes the shipped decision path:
//   authz denial   - no header / anon key / bad token -> 401, non-admin -> 403,
//                    role-lookup outage -> 503; none may probe a provider with
//                    the platform's keys
//   provider errors- Resend down falls back to SendGrid, both down is a
//                    reported failure, a throwing fetch is not a 500
//   writes         - the function issues no Supabase write, so there is no
//                    `{ error }` to check; a test pins that, and a future
//                    write must add its own checked-error test
//
// Run:
//   bash scripts/test-edge-functions.sh \
//     supabase/functions/test-email-connection/handler_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  ANON_KEY,
  assertPlatformAdminLookup,
  configureSupabaseEnv,
  request,
  startScenario,
  USER_TOKEN,
} from "../_shared/testing/connection-test-harness.ts";
import { json } from "../_shared/testing/supabase-fetch-stub.ts";
import { handleTestEmailConnection } from "./index.ts";

configureSupabaseEnv();
// The exported handler is invoked directly so the behavioural-proof gate can trace
// its response. The rate limiter admits every call; the limiter itself is proven
// in connection-test-guards_test.ts (INV-SEC-041).
const callHandler = (req: Request): Promise<Response> =>
  handleTestEmailConnection(req, () => Promise.resolve(null));

const CANONICAL = "https://bright-path-ten.vercel.app";
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
const ADMIN = { user: { id: "admin-1" }, roleCount: 1 };

function withKeys(keys: { resend?: string; sendgrid?: string }) {
  for (
    const [name, value] of [
      ["RESEND_API_KEY", keys.resend],
      ["SENDGRID_API_KEY", keys.sendgrid],
    ] as const
  ) {
    if (value) Deno.env.set(name, value);
    else Deno.env.delete(name);
  }
}

// withKeys mutates process-global env; restore it so a case cannot leak a
// platform key into the next one (or into another test file's process).
function keyedTest(name: string, fn: () => void | Promise<void>) {
  Deno.test(name, async () => {
    const saved = ["RESEND_API_KEY", "SENDGRID_API_KEY"].map((
      n,
    ) => [n, Deno.env.get(n)] as const);
    try {
      await fn();
    } finally {
      for (const [n, v] of saved) {
        if (v === undefined) Deno.env.delete(n);
        else Deno.env.set(n, v);
      }
    }
  });
}

Deno.test("OPTIONS answers with allowlisted CORS and touches nothing", async () => {
  const scenario = startScenario({});
  try {
    const response = await callHandler(
      request({ origin: "https://evil.example" }, undefined, "OPTIONS"),
    );
    assertEquals(response.status, 200);
    assertEquals(
      response.headers.get("Access-Control-Allow-Origin"),
      CANONICAL,
    );
    await response.body?.cancel();
    assertEquals(scenario.requests.length, 0);
  } finally {
    scenario.restore();
  }
});

keyedTest(
  "no Authorization header -> 401 and no outbound request",
  async () => {
    withKeys({ resend: "re_platform" });
    const scenario = startScenario({});
    try {
      const response = await callHandler(request({}));
      assertEquals(response.status, 401);
      assertEquals(
        (await response.json()).error,
        "Missing authorization header",
      );
      assertEquals(scenario.requests.length, 0);
    } finally {
      scenario.restore();
    }
  },
);

keyedTest("the public anon key is rejected before any Auth call", async () => {
  withKeys({ resend: "re_platform" });
  const scenario = startScenario({ user: { id: "anon" }, roleCount: 1 });
  try {
    const response = await callHandler(request(bearer(ANON_KEY)));
    assertEquals(response.status, 401);
    assertEquals((await response.json()).error, "Invalid or expired token");
    assertEquals(scenario.requests.length, 0);
  } finally {
    scenario.restore();
  }
});

keyedTest("an invalid token -> 401 and no provider probe", async () => {
  withKeys({ resend: "re_platform" });
  const scenario = startScenario({ user: null });
  try {
    const response = await callHandler(request(bearer("garbage")));
    assertEquals(response.status, 401);
    assertEquals((await response.json()).error, "Invalid or expired token");
    assertEquals(scenario.providerRequests().length, 0);
  } finally {
    scenario.restore();
  }
});

keyedTest(
  "an authenticated non-admin -> 403 and the platform key is never used",
  async () => {
    withKeys({ resend: "re_platform", sendgrid: "sg_platform" });
    const scenario = startScenario({ user: { id: "student-1" }, roleCount: 0 });
    try {
      const response = await callHandler(request(bearer(USER_TOKEN)));
      assertEquals(response.status, 403);
      assertEquals((await response.json()).error, "Forbidden");
      assertEquals(scenario.providerRequests().length, 0);
      assertPlatformAdminLookup(scenario.requests, "student-1");
    } finally {
      scenario.restore();
    }
  },
);

keyedTest(
  "INV-SEC-039: a role-lookup outage is a 503, not a 403, a 500 or a probe",
  async () => {
    withKeys({ resend: "re_platform" });
    const scenario = startScenario({
      user: { id: "admin-1" },
      roleCount: "error",
    });
    try {
      const response = await callHandler(request(bearer(USER_TOKEN)));
      assertEquals(response.status, 503);
      assertEquals(
        (await response.json()).error,
        "Authorization check unavailable; please retry",
      );
      assertEquals(scenario.providerRequests().length, 0);
    } finally {
      scenario.restore();
    }
  },
);

keyedTest(
  "an unexpected handler failure is a 500, not a 503, and probes nothing",
  async () => {
    withKeys({ resend: "re_platform" });
    const scenario = startScenario(ADMIN);
    const savedUrl = Deno.env.get("SUPABASE_URL");
    // createClient throws on a missing URL: a failure that is NOT a role-lookup
    // outage, so it must take the generic 500 branch.
    Deno.env.delete("SUPABASE_URL");
    try {
      const response = await callHandler(request(bearer(USER_TOKEN)));
      assertEquals(response.status, 500);
      assertEquals((await response.json()).error, "Connection test failed");
      assertEquals(scenario.providerRequests().length, 0);
    } finally {
      if (savedUrl !== undefined) Deno.env.set("SUPABASE_URL", savedUrl);
      scenario.restore();
    }
  },
);

keyedTest(
  "admin with no provider configured -> configured:false, no probe",
  async () => {
    withKeys({});
    const scenario = startScenario(ADMIN);
    try {
      const response = await callHandler(request(bearer(USER_TOKEN)));
      assertEquals(response.status, 200);
      const body = await response.json();
      assertEquals(body.success, false);
      assertEquals(body.configured, false);
      assertEquals(body.message, "No email provider configured");
      assertEquals(scenario.providerRequests().length, 0);
    } finally {
      scenario.restore();
    }
  },
);

keyedTest(
  "admin with Resend up -> provider resend, bearer is the platform key",
  async () => {
    withKeys({ resend: "re_platform" });
    const scenario = startScenario({
      ...ADMIN,
      provider: () => json({ data: [] }),
    });
    try {
      const response = await callHandler(request(bearer(USER_TOKEN)));
      assertEquals(response.status, 200);
      const body = await response.json();
      assertEquals(body.success, true);
      assertEquals(body.provider, "resend");
      assertEquals(body.message, "Email connection successful");
      const [probe] = scenario.providerRequests();
      assertEquals(probe.url, "https://api.resend.com/domains");
      assertEquals(probe.headers.get("Authorization"), "Bearer re_platform");
      assertPlatformAdminLookup(scenario.requests, "admin-1");
    } finally {
      scenario.restore();
    }
  },
);

keyedTest(
  "Resend up with SendGrid also configured makes exactly one provider request",
  async () => {
    withKeys({ resend: "re_platform", sendgrid: "sg_platform" });
    const scenario = startScenario({
      ...ADMIN,
      provider: () => json({ data: [] }),
    });
    try {
      const response = await callHandler(request(bearer(USER_TOKEN)));
      assertEquals((await response.json()).provider, "resend");
      const probes = scenario.providerRequests();
      assertEquals(
        probes.length,
        1,
        "SendGrid must not be probed after Resend succeeds",
      );
      assertEquals(probes[0].url, "https://api.resend.com/domains");
    } finally {
      scenario.restore();
    }
  },
);

keyedTest(
  "SendGrid alone -> provider sendgrid and Resend is never probed",
  async () => {
    withKeys({ sendgrid: "sg_platform" });
    const scenario = startScenario({ ...ADMIN, provider: () => json({}) });
    try {
      const response = await callHandler(request(bearer(USER_TOKEN)));
      assertEquals(response.status, 200);
      const body = await response.json();
      assertEquals(body.success, true);
      assertEquals(body.provider, "sendgrid");
      const probes = scenario.providerRequests();
      assertEquals(probes.length, 1);
      assertEquals(probes[0].url, "https://api.sendgrid.com/v3/scopes");
      assertEquals(
        probes[0].headers.get("Authorization"),
        "Bearer sg_platform",
      );
    } finally {
      scenario.restore();
    }
  },
);

keyedTest("Resend throwing falls back to SendGrid", async () => {
  withKeys({ resend: "re_platform", sendgrid: "sg_platform" });
  const scenario = startScenario({
    ...ADMIN,
    provider: (r) => {
      if (r.url.includes("resend")) throw new Error("socket hang up");
      return json({});
    },
  });
  try {
    const response = await callHandler(request(bearer(USER_TOKEN)));
    assertEquals(response.status, 200);
    assertEquals((await response.json()).provider, "sendgrid");
    assertEquals(scenario.providerRequests().length, 2);
  } finally {
    scenario.restore();
  }
});

keyedTest("Resend rejecting falls back to SendGrid", async () => {
  withKeys({ resend: "re_platform", sendgrid: "sg_platform" });
  const scenario = startScenario({
    ...ADMIN,
    provider: (r) =>
      r.url.includes("resend") ? json({ message: "bad key" }, 401) : json({}),
  });
  try {
    const response = await callHandler(request(bearer(USER_TOKEN)));
    const body = await response.json();
    assertEquals(response.status, 200);
    assertEquals(body.provider, "sendgrid");
    const [resend, sendgrid] = scenario.providerRequests();
    assertEquals(resend.url, "https://api.resend.com/domains");
    assertEquals(resend.headers.get("Authorization"), "Bearer re_platform");
    assertEquals(sendgrid.url, "https://api.sendgrid.com/v3/scopes");
    assertEquals(sendgrid.headers.get("Authorization"), "Bearer sg_platform");
    assertEquals(scenario.providerRequests().length, 2);
  } finally {
    scenario.restore();
  }
});

keyedTest(
  "every provider failing is a reported failure that leaks no provider text",
  async () => {
    withKeys({ resend: "re_platform", sendgrid: "sg_platform" });
    const scenario = startScenario({
      ...ADMIN,
      provider: (r) =>
        r.url.includes("resend")
          ? json({ message: "SECRET-DETAIL" }, 500)
          : (() => {
            throw new Error("network down SECRET-DETAIL");
          })(),
    });
    try {
      const response = await callHandler(request(bearer(USER_TOKEN)));
      assertEquals(response.status, 200);
      const text = await response.text();
      const body = JSON.parse(text);
      assertEquals(body.success, false);
      assertEquals(body.configured, true);
      assertEquals(body.message, "Email connection test failed");
      assert(!text.includes("SECRET-DETAIL"));
    } finally {
      scenario.restore();
    }
  },
);

keyedTest("no Supabase write is ever issued", async () => {
  withKeys({ resend: "re_platform" });
  const scenario = startScenario({ ...ADMIN, provider: () => json({}) });
  try {
    await (await callHandler(request(bearer(USER_TOKEN)))).body?.cancel();
    assertEquals(scenario.supabaseWrites().length, 0);
  } finally {
    scenario.restore();
  }
});

for (
  const [label, fail] of [
    ["answers non-2xx", () => json({ message: "SECRET-DETAIL" }, 401)],
    ["throws", () => {
      throw new Error("socket hang up SECRET-DETAIL");
    }],
  ] as const
) {
  keyedTest(
    `Resend alone ${label} -> reported failure, SendGrid never probed`,
    async () => {
      withKeys({ resend: "re_platform" });
      const scenario = startScenario({ ...ADMIN, provider: fail });
      try {
        const response = await callHandler(request(bearer(USER_TOKEN)));
        assertEquals(response.status, 200);
        const text = await response.text();
        const body = JSON.parse(text);
        assertEquals(body.success, false);
        assertEquals(body.configured, true);
        assertEquals(body.message, "Email connection test failed");
        assert(!text.includes("SECRET-DETAIL"));
        const probes = scenario.providerRequests();
        assertEquals(
          probes.length,
          1,
          "no SendGrid key means no SendGrid probe",
        );
        assertEquals(probes[0].url, "https://api.resend.com/domains");
      } finally {
        scenario.restore();
      }
    },
  );
}

keyedTest("SendGrid alone failing is a reported failure", async () => {
  withKeys({ sendgrid: "sg_platform" });
  const scenario = startScenario({
    ...ADMIN,
    provider: () => json({ errors: [] }, 403),
  });
  try {
    const response = await callHandler(request(bearer(USER_TOKEN)));
    assertEquals(response.status, 200);
    const body = await response.json();
    assertEquals(body.success, false);
    assertEquals(body.message, "Email connection test failed");
    assertEquals(scenario.providerRequests().length, 1);
  } finally {
    scenario.restore();
  }
});

// INV-SEC-038: every response class answers the allowlisted origin, never *.
keyedTest("every response class answers the allowlisted origin", async () => {
  const origin = "https://attacker.example";
  const hit = async (
    status: number,
    setup: () => { restore: () => void },
    headers: Record<string, string>,
  ) => {
    const scenario = setup();
    try {
      const response = await callHandler(request({ origin, ...headers }));
      assertEquals(response.status, status);
      assertEquals(
        response.headers.get("Access-Control-Allow-Origin"),
        CANONICAL,
      );
      await response.body?.cancel();
    } finally {
      scenario.restore();
    }
  };
  withKeys({ resend: "re_platform" });
  await hit(401, () => startScenario({}), {});
  await hit(
    403,
    () => startScenario({ user: { id: "s" }, roleCount: 0 }),
    bearer(USER_TOKEN),
  );
  await hit(
    503,
    () => startScenario({ user: { id: "a" }, roleCount: "error" }),
    bearer(USER_TOKEN),
  );
  await hit(
    200,
    () => startScenario({ ...ADMIN, provider: () => json({}) }),
    bearer(USER_TOKEN),
  );
  await hit(
    200,
    () => startScenario({ ...ADMIN, provider: () => json({}, 500) }),
    bearer(USER_TOKEN),
  );
  withKeys({});
  await hit(200, () => startScenario(ADMIN), bearer(USER_TOKEN));
});

keyedTest(
  "SendGrid alone throwing is a reported failure with no leaked text",
  async () => {
    withKeys({ sendgrid: "sg_platform" });
    const scenario = startScenario({
      ...ADMIN,
      provider: () => {
        throw new Error("socket hang up SECRET-DETAIL");
      },
    });
    try {
      const response = await callHandler(request(bearer(USER_TOKEN)));
      assertEquals(response.status, 200);
      const text = await response.text();
      const body = JSON.parse(text);
      assertEquals(body.success, false);
      assertEquals(body.configured, true);
      assertEquals(body.message, "Email connection test failed");
      assert(!text.includes("SECRET-DETAIL"));
      assertEquals(scenario.providerRequests().length, 1);
    } finally {
      scenario.restore();
    }
  },
);

keyedTest(
  "Resend and SendGrid both answering non-2xx leak no provider text",
  async () => {
    withKeys({ resend: "re_platform", sendgrid: "sg_platform" });
    const scenario = startScenario({
      ...ADMIN,
      provider: (r) =>
        json({ message: `SECRET-DETAIL ${new URL(r.url).host}` }, 503),
    });
    try {
      const response = await callHandler(request(bearer(USER_TOKEN)));
      assertEquals(response.status, 200);
      const text = await response.text();
      assertEquals(JSON.parse(text).success, false);
      assert(!text.includes("SECRET-DETAIL"));
      assertEquals(
        scenario.providerRequests().map((r) => new URL(r.url).host),
        ["api.resend.com", "api.sendgrid.com"],
      );
    } finally {
      scenario.restore();
    }
  },
);

keyedTest(
  "body-supplied keys are ignored: only the platform keys are probed",
  async () => {
    withKeys({ resend: "re_platform" });
    const scenario = startScenario({ ...ADMIN, provider: () => json({}) });
    try {
      const response = await callHandler(
        request(bearer(USER_TOKEN), {
          resend_api_key: "re_attacker",
          RESEND_API_KEY: "re_attacker",
          sendgrid_api_key: "sg_attacker",
        }),
      );
      assertEquals((await response.json()).provider, "resend");
      const probes = scenario.providerRequests();
      assertEquals(probes.length, 1);
      assertEquals(
        probes[0].headers.get("Authorization"),
        "Bearer re_platform",
      );
    } finally {
      scenario.restore();
    }
  },
);

keyedTest(
  "an unparseable request body does not affect the platform probe",
  async () => {
    withKeys({ resend: "re_platform" });
    const scenario = startScenario({ ...ADMIN, provider: () => json({}) });
    try {
      const response = await callHandler(
        request(bearer(USER_TOKEN), "{not json"),
      );
      assertEquals(response.status, 200);
      assertEquals((await response.json()).success, true);
    } finally {
      scenario.restore();
    }
  },
);

keyedTest(
  "a non-admin with keys configured gets 403 and no provider request",
  async () => {
    withKeys({ resend: "re_platform", sendgrid: "sg_platform" });
    const scenario = startScenario({
      user: { id: "user-1" },
      roleCount: 0,
      provider: () => json({}),
    });
    try {
      const response = await callHandler(request(bearer(USER_TOKEN)));
      assertEquals(response.status, 403);
      assertEquals((await response.json()).error, "Forbidden");
      assertEquals(scenario.providerRequests().length, 0);
      assertPlatformAdminLookup(scenario.requests, "user-1");
    } finally {
      scenario.restore();
    }
  },
);

keyedTest("blank-string keys count as not configured", async () => {
  Deno.env.set("RESEND_API_KEY", "");
  Deno.env.set("SENDGRID_API_KEY", "");
  const scenario = startScenario(ADMIN);
  try {
    const response = await callHandler(request(bearer(USER_TOKEN)));
    assertEquals((await response.json()).configured, false);
    assertEquals(scenario.providerRequests().length, 0);
  } finally {
    scenario.restore();
  }
});

keyedTest(
  "a non-OPTIONS response echoes an allowlisted non-canonical origin",
  async () => {
    const origin = "http://localhost:8080";
    withKeys({ resend: "re_platform" });
    for (
      const [status, setup, headers] of [
        [401, {}, {}],
        [403, { user: { id: "u" }, roleCount: 0 }, bearer(USER_TOKEN)],
        [200, { ...ADMIN, provider: () => json({}) }, bearer(USER_TOKEN)],
      ] as const
    ) {
      const scenario = startScenario(setup);
      try {
        const response = await callHandler(request({ origin, ...headers }));
        assertEquals(response.status, status);
        assertEquals(
          response.headers.get("Access-Control-Allow-Origin"),
          origin,
        );
        await response.body?.cancel();
      } finally {
        scenario.restore();
      }
    }
  },
);

keyedTest(
  "INV-SEC-039: a null role count is a 503 through the handler, not a 403, a 500 or a probe",
  async () => {
    withKeys({ resend: "re_platform" });
    const scenario = startScenario({
      user: { id: "admin-1" },
      roleCount: "null",
    });
    try {
      const response = await callHandler(request(bearer(USER_TOKEN)));
      assertEquals(response.status, 503);
      assertEquals(
        (await response.json()).error,
        "Authorization check unavailable; please retry",
      );
      assertEquals(scenario.providerRequests().length, 0);
    } finally {
      scenario.restore();
    }
  },
);
