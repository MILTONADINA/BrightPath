// Regression tests for R9-23 / R9-24: the privileged send-* edge functions
// (send-sms, send-email) MUST verify the caller's JWT instead of merely
// checking that an Authorization header is present. The shared control point is
// `authorizeSendCaller`. These cases assert it FAILS CLOSED:
//   - missing Authorization header            -> 401
//   - the public anon key (a structurally     -> 401  (must NOT pass as a user)
//     valid JWT embedded in every client)
//   - an invalid/expired user JWT             -> 401
//   - a valid user with no tenant             -> 403
//   - a valid user with a tenant              -> { kind: "user", userId, tenantId }
//   - the trusted service-role token          -> { kind: "service" }
//
// Before the fix the functions accepted ANY non-empty Authorization header, so
// any anon-key holder could send billable SMS/email to arbitrary recipients
// (toll-fraud / SMS-bomb / sender-spoofed phishing). It also covers the
// per-caller sliding-window rate limit.
//
// Run: deno test --allow-env supabase/functions/_shared/send-auth_test.ts
import {
  assert,
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  _resetRateLimit,
  authorizeSendCaller,
  checkRateLimit,
} from "./send-auth.ts";

const SERVICE_KEY = "service-stub-key";
const ANON_KEY = "anon-stub-key";

type Scenario = {
  /** null => getUser() returns no user (invalid/expired token). */
  user: { id: string } | null;
  /** the profile row returned for the user, or null when there is no tenant. */
  profile: { tenant_id: string | null; status?: string | null } | null;
  profileHttpStatus?: number;
};

const realFetch = globalThis.fetch;

function installFetchStub(s: Scenario) {
  globalThis.fetch = ((input: Request | URL | string) => {
    const url = typeof input === "string"
      ? input
      : input instanceof URL
      ? input.toString()
      : input.url;

    if (url.includes("/auth/v1/user")) {
      if (!s.user) {
        return Promise.resolve(
          new Response(JSON.stringify({ msg: "invalid token" }), {
            status: 401,
          }),
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify({ id: s.user.id, aud: "authenticated" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    }

    if (url.includes("/rest/v1/profiles")) {
      const rows = s.profile ? [s.profile] : [];
      return Promise.resolve(
        new Response(JSON.stringify(rows), {
          status: s.profileHttpStatus ?? 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    }

    return Promise.resolve(new Response("{}", { status: 200 }));
  }) as typeof fetch;
}

function restoreFetch() {
  globalThis.fetch = realFetch;
}

function setEnv() {
  Deno.env.set("SUPABASE_URL", "https://stub.supabase.co");
  Deno.env.set("SUPABASE_ANON_KEY", ANON_KEY);
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", SERVICE_KEY);
}

const reqWith = (auth?: string) =>
  new Request("https://fn.local/send", {
    method: "POST",
    headers: auth ? { Authorization: auth } : {},
    body: JSON.stringify({ phone_number: "+254700000000", message: "hi" }),
  });

Deno.test("R9-23/24: missing Authorization header is rejected 401", async () => {
  setEnv();
  installFetchStub({ user: { id: "u1" }, profile: { tenant_id: "t1" } });
  try {
    const res = await authorizeSendCaller(reqWith(undefined));
    assertEquals(res.kind, "error");
    assertEquals((res as { status: number }).status, 401);
  } finally {
    restoreFetch();
  }
});

Deno.test("R9-23/24: the public anon key is rejected 401 (it is NOT a user)", async () => {
  setEnv();
  // The anon key is a structurally valid JWT — the pre-fix code treated it as
  // auth. The gate must reject it before it can send anything.
  installFetchStub({ user: null, profile: null });
  try {
    const res = await authorizeSendCaller(reqWith(`Bearer ${ANON_KEY}`));
    assertEquals(res.kind, "error");
    assertEquals((res as { status: number }).status, 401);
  } finally {
    restoreFetch();
  }
});

Deno.test("R9-23/24: an invalid/expired user JWT is rejected 401", async () => {
  setEnv();
  installFetchStub({ user: null, profile: null });
  try {
    const res = await authorizeSendCaller(reqWith("Bearer garbage-or-expired"));
    assertEquals(res.kind, "error");
    assertEquals((res as { status: number }).status, 401);
  } finally {
    restoreFetch();
  }
});

Deno.test("R9-23/24: a valid user with no tenant is rejected 403", async () => {
  setEnv();
  installFetchStub({ user: { id: "u2" }, profile: { tenant_id: null } });
  try {
    const res = await authorizeSendCaller(reqWith("Bearer valid-user"));
    assertEquals(res.kind, "error");
    assertEquals((res as { status: number }).status, 403);
  } finally {
    restoreFetch();
  }
});

Deno.test("R9-23/24: a valid user resolves the tenant FROM THE IDENTITY", async () => {
  setEnv();
  installFetchStub({
    user: { id: "u3" },
    profile: { tenant_id: "caller-tenant" },
  });
  try {
    const res = await authorizeSendCaller(reqWith("Bearer valid-user"));
    assertEquals(res.kind, "user");
    assertEquals((res as { userId: string }).userId, "u3");
    assertEquals((res as { tenantId: string }).tenantId, "caller-tenant");
  } finally {
    restoreFetch();
  }
});

Deno.test("R9-23/24: the trusted service-role token is accepted as a service caller", async () => {
  setEnv();
  // getUser must NOT even be consulted for the service key; install a stub that
  // would FAIL a user lookup to prove the service branch short-circuits first.
  installFetchStub({ user: null, profile: null });
  try {
    const res = await authorizeSendCaller(reqWith(`Bearer ${SERVICE_KEY}`));
    assertEquals(res.kind, "service");
  } finally {
    restoreFetch();
  }
});

Deno.test("disabled profiles cannot use a still-valid JWT for paid relays", async () => {
  setEnv();
  for (const status of ["suspended", "archived", "disabled"]) {
    installFetchStub({
      user: { id: "revoked-user" },
      profile: { tenant_id: "tenant-1", status },
    });
    try {
      const res = await authorizeSendCaller(reqWith("Bearer still-valid"));
      assertEquals(res.kind, "error");
      assertEquals((res as { status: number }).status, 401);
    } finally {
      restoreFetch();
    }
  }
});

Deno.test("send auth reports profile lookup outages as retryable", async () => {
  setEnv();
  installFetchStub({
    user: { id: "active-user" },
    profile: null,
    profileHttpStatus: 503,
  });
  try {
    const res = await authorizeSendCaller(reqWith("Bearer valid-user"));
    assertEquals(res.kind, "error");
    assertEquals((res as { status: number }).status, 503);
  } finally {
    restoreFetch();
  }
});

// --- Rate limiter --------------------------------------------------------
Deno.test("R9-23/24: rate limiter allows up to the cap then rejects", () => {
  _resetRateLimit();
  const now = 1_000_000;
  // 20 sends in the window are allowed; the 21st is rejected.
  for (let i = 0; i < 20; i++) {
    assert(checkRateLimit("sms:user-a", now), `send ${i} should be allowed`);
  }
  assertFalse(checkRateLimit("sms:user-a", now), "21st send must be rejected");
});

Deno.test("R9-23/24: rate limiter window slides — old hits expire", () => {
  _resetRateLimit();
  const start = 2_000_000;
  for (let i = 0; i < 20; i++) checkRateLimit("sms:user-b", start);
  assertFalse(checkRateLimit("sms:user-b", start), "at cap -> rejected");
  // 61s later the window has slid; the caller is allowed again.
  assert(
    checkRateLimit("sms:user-b", start + 61_000),
    "after the window the caller is allowed again",
  );
});

Deno.test("R9-23/24: rate limiter is keyed per caller", () => {
  _resetRateLimit();
  const now = 3_000_000;
  for (let i = 0; i < 20; i++) checkRateLimit("sms:user-c", now);
  assertFalse(checkRateLimit("sms:user-c", now), "user-c at cap");
  assert(checkRateLimit("sms:user-d", now), "a different caller is unaffected");
});
