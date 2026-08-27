// F1222 regression + preservation tests: a REVOKED finance session must not be
// able to dispatch billable payment reminders through the send-payment-reminder
// edge URL.
//
// Pre-fix, index.ts authorized with `supabase.auth.getUser(token)` + profile
// tenant + user_roles only. A finance user who was signed out everywhere (or
// offboarded / de-provisioned / locked out) still held an unexpired Supabase
// access token, and this edge URL bypasses the Nest strategy that checks
// `isSessionRevoked`, so that token kept sending SMS/email/WhatsApp and kept
// writing fee_reminder_logs rows.
//
// These tests exercise the REAL decision function (authorizeReminderCaller) with
// injected reads, so they fail if the gate is removed, reordered after the
// invoice read, or made to treat a read outage as "not revoked".
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/send-payment-reminder/session-revocation_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  allSessionsRevokedToken,
  authorizeReminderCaller,
  isSessionRevokedFromRows,
  type ReminderAuthDeps,
  revocationLookupTokens,
  sessionClaimsFromAccessToken,
  type SessionRow,
} from "./caller-authorization.ts";

// Distinctly tagged fixtures: a wrong-source value cannot coincidentally pass.
const CALLER_ID = "user-fin-A1";
const TENANT_ID = "tenant-A1";
const SESSION_ID = "sess-A1-device";
const OTHER_SESSION_ID = "sess-Z9-other-device";
const TOKEN_ISSUED_AT_SECONDS = 1_800_000_000; // token mint time
const BEFORE_TOKEN_ISO = new Date((TOKEN_ISSUED_AT_SECONDS - 600) * 1000)
  .toISOString();
const AFTER_TOKEN_ISO = new Date((TOKEN_ISSUED_AT_SECONDS + 600) * 1000)
  .toISOString();

function base64Url(value: unknown): string {
  return btoa(JSON.stringify(value))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/** A structurally real Supabase access token (signature is never checked here). */
function accessToken(
  payload: Record<string, unknown> = {
    sub: CALLER_ID,
    session_id: SESSION_ID,
    iat: TOKEN_ISSUED_AT_SECONDS,
  },
): string {
  return [
    base64Url({ alg: "HS256", typ: "JWT" }),
    base64Url(payload),
    "signature-verified-by-getUser",
  ].join(".");
}

interface Calls {
  profile: number;
  sessions: number;
  roles: number;
  sessionTokens: string[][];
}

function makeDeps(overrides: {
  token?: string;
  user?: { id: string } | null;
  userError?: unknown;
  profile?: { tenant_id?: string | null; status?: unknown } | null;
  profileError?: { message?: string } | null;
  sessions?: SessionRow[] | null;
  sessionsError?: { message?: string } | null;
  roles?: Array<{ role?: unknown; organization_id?: unknown }> | null;
  rolesError?: { message?: string } | null;
} = {}): { deps: ReminderAuthDeps; calls: Calls } {
  const calls: Calls = {
    profile: 0,
    sessions: 0,
    roles: 0,
    sessionTokens: [],
  };
  const deps: ReminderAuthDeps = {
    token: overrides.token ?? accessToken(),
    getUser: () =>
      Promise.resolve({
        data: {
          user: overrides.user === undefined
            ? { id: CALLER_ID }
            : overrides.user,
        },
        error: overrides.userError ?? null,
      }),
    fetchProfile: () => {
      calls.profile += 1;
      return Promise.resolve({
        data: overrides.profile === undefined
          ? { tenant_id: TENANT_ID, status: "active" }
          : overrides.profile,
        error: overrides.profileError ?? null,
      });
    },
    fetchSessions: (_userId: string, sessionTokens: string[]) => {
      calls.sessions += 1;
      calls.sessionTokens.push(sessionTokens);
      return Promise.resolve({
        data: overrides.sessions === undefined ? [] : overrides.sessions,
        error: overrides.sessionsError ?? null,
      });
    },
    fetchRoles: () => {
      calls.roles += 1;
      return Promise.resolve({
        data: overrides.roles === undefined
          ? [{ role: "finance" }]
          : overrides.roles,
        error: overrides.rolesError ?? null,
      });
    },
  };
  return { deps, calls };
}

// ---------------------------------------------------------------------------
// REGRESSION — these all PASSED authorization before the fix.
// ---------------------------------------------------------------------------

Deno.test("F1222 regression: an explicitly revoked device session is refused", async () => {
  const rows: SessionRow[] = [
    { session_token: SESSION_ID, is_active: false, ended_at: AFTER_TOKEN_ISO },
  ];
  assert(rows.length > 0, "fixture must contain the revoked session row");
  const { deps, calls } = makeDeps({ sessions: rows });

  const result = await authorizeReminderCaller(deps);

  assertEquals(result.ok, false);
  assertEquals(result.ok === false && result.status, 401);
  assertEquals(
    result.ok === false && result.error,
    "This session has been signed out. Please sign in again.",
  );
  // The gate must precede every later privileged step.
  assertEquals(
    calls.roles,
    0,
    "roles must not be read after a revoked session",
  );
});

Deno.test("F1222 regression: an ended session row revokes even while is_active is still true", async () => {
  const rows: SessionRow[] = [
    { session_token: SESSION_ID, is_active: true, ended_at: AFTER_TOKEN_ISO },
  ];
  assert(rows.length > 0);
  const { deps } = makeDeps({ sessions: rows });

  const result = await authorizeReminderCaller(deps);

  assertEquals(result.ok === false && result.status, 401);
});

Deno.test("F1222 regression: a logout-all cutoff revokes an untracked session", async () => {
  for (
    const sentinel of [
      allSessionsRevokedToken(null),
      allSessionsRevokedToken(TENANT_ID),
    ]
  ) {
    const rows: SessionRow[] = [
      { session_token: sentinel, is_active: false, ended_at: AFTER_TOKEN_ISO },
    ];
    assert(rows.length > 0, `fixture missing for sentinel ${sentinel}`);
    const { deps, calls } = makeDeps({ sessions: rows });

    const result = await authorizeReminderCaller(deps);

    assertEquals(
      result.ok === false && result.status,
      401,
      `sentinel ${sentinel} must revoke a token minted before the cutoff`,
    );
    assertEquals(calls.roles, 0);
  }
});

Deno.test("F1222 regression: a failed user_sessions read fails closed (503), never 'not revoked'", async () => {
  const { deps, calls } = makeDeps({
    sessions: null,
    sessionsError: { message: "statement timeout" },
  });

  const result = await authorizeReminderCaller(deps);

  assertEquals(result.ok, false);
  assertEquals(result.ok === false && result.status, 503);
  assertEquals(
    result.ok === false && result.error,
    "Unable to verify session state",
  );
  assertEquals(
    calls.roles,
    0,
    "no send path may run on an unverifiable session",
  );
});

Deno.test("F1222 regression: the revocation read asks for the exact session AND both cutoffs", async () => {
  const { deps, calls } = makeDeps();

  await authorizeReminderCaller(deps);

  assertEquals(calls.sessions, 1);
  assert(calls.sessionTokens.length > 0, "fetchSessions must be called");
  const requested = calls.sessionTokens[0];
  assert(requested.length > 0, "the lookup token list must not be empty");
  assert(requested.includes(SESSION_ID), "the caller's own session_id");
  assert(requested.includes(allSessionsRevokedToken(null)));
  assert(requested.includes(allSessionsRevokedToken(TENANT_ID)));
});

Deno.test("F1222 regression: a disabled profile status is refused before any send", async () => {
  const { deps, calls } = makeDeps({
    profile: { tenant_id: TENANT_ID, status: "suspended" },
  });

  const result = await authorizeReminderCaller(deps);

  assertEquals(result.ok === false && result.status, 401);
  assertEquals(result.ok === false && result.error, "Account is not active");
  assertEquals(calls.sessions, 0);
  assertEquals(calls.roles, 0);
});

Deno.test("F1222 regression: a failed profiles/user_roles read is an outage, not a verdict", async () => {
  const profileOutage = await authorizeReminderCaller(
    makeDeps({ profile: null, profileError: { message: "57014" } }).deps,
  );
  assertEquals(profileOutage.ok === false && profileOutage.status, 503);
  assertEquals(
    profileOutage.ok === false && profileOutage.error,
    "Unable to verify account status",
  );

  const rolesOutage = await authorizeReminderCaller(
    makeDeps({ roles: null, rolesError: { message: "57014" } }).deps,
  );
  assertEquals(rolesOutage.ok === false && rolesOutage.status, 503);
  assertEquals(
    rolesOutage.ok === false && rolesOutage.error,
    "Unable to verify caller roles",
  );
});

// ---------------------------------------------------------------------------
// PRESERVATION — the legitimate finance caller must still get through.
// ---------------------------------------------------------------------------

Deno.test("preservation: an authorized finance caller with NO tracked session row succeeds", async () => {
  const { deps, calls } = makeDeps({ sessions: [] });

  const result = await authorizeReminderCaller(deps);

  assertEquals(result.ok, true);
  assertEquals(result.ok === true && result.userId, CALLER_ID);
  assertEquals(result.ok === true && result.tenantId, TENANT_ID);
  assertEquals(calls.roles, 1, "the role gate still runs for allowed callers");
});

Deno.test("preservation: a LIVE tracked session row still succeeds", async () => {
  const rows: SessionRow[] = [
    { session_token: SESSION_ID, is_active: true, ended_at: null },
  ];
  assert(rows.length > 0);
  const { deps } = makeDeps({ sessions: rows });

  const result = await authorizeReminderCaller(deps);

  assertEquals(result.ok, true);
  assertEquals(result.ok === true && result.tenantId, TENANT_ID);
});

Deno.test("preservation: re-login after logout-all is not trapped by the old cutoff", async () => {
  const rows: SessionRow[] = [
    {
      session_token: allSessionsRevokedToken(TENANT_ID),
      is_active: false,
      // Cutoff is OLDER than this token -> the token was minted by a new sign-in.
      ended_at: BEFORE_TOKEN_ISO,
    },
  ];
  assert(rows.length > 0);
  const { deps } = makeDeps({ sessions: rows });

  const result = await authorizeReminderCaller(deps);

  assertEquals(result.ok, true, "a token minted after the cutoff stays valid");
});

Deno.test("preservation: another device's revocation does not revoke this session", async () => {
  const rows: SessionRow[] = [
    {
      session_token: OTHER_SESSION_ID,
      is_active: false,
      ended_at: AFTER_TOKEN_ISO,
    },
  ];
  assert(rows.length > 0);
  const { deps } = makeDeps({ sessions: rows });

  const result = await authorizeReminderCaller(deps);

  assertEquals(result.ok, true, "signing out one device must not kill another");
  assertEquals(
    isSessionRevokedFromRows(rows, {
      sessionId: SESSION_ID,
      issuedAtSeconds: TOKEN_ISSUED_AT_SECONDS,
    }, TENANT_ID),
    false,
  );
});

Deno.test("preservation: another tenant's logout-all cutoff does not revoke this session", () => {
  const rows: SessionRow[] = [
    {
      session_token: allSessionsRevokedToken("tenant-OTHER-B2"),
      is_active: false,
      ended_at: AFTER_TOKEN_ISO,
    },
  ];
  assert(rows.length > 0);

  assertEquals(
    isSessionRevokedFromRows(rows, {
      sessionId: SESSION_ID,
      issuedAtSeconds: TOKEN_ISSUED_AT_SECONDS,
    }, TENANT_ID),
    false,
  );
});

Deno.test("preservation: the existing tenant/role verdicts are unchanged", async () => {
  const noTenant = await authorizeReminderCaller(
    makeDeps({ profile: { tenant_id: null, status: "active" } }).deps,
  );
  assertEquals(noTenant.ok === false && noTenant.status, 403);
  assertEquals(
    noTenant.ok === false && noTenant.error,
    "User has no tenant association",
  );

  const nonFinance = await authorizeReminderCaller(
    makeDeps({ roles: [{ role: "teacher" }, { role: "parent" }] }).deps,
  );
  assertEquals(nonFinance.ok === false && nonFinance.status, 403);
  assertEquals(nonFinance.ok === false && nonFinance.error, "Forbidden");

  const emptyRoles = await authorizeReminderCaller(
    makeDeps({ roles: [] }).deps,
  );
  assertEquals(emptyRoles.ok === false && emptyRoles.status, 403);

  for (const role of ["admin", "FINANCE", "Bursar"]) {
    const allowed = await authorizeReminderCaller(
      makeDeps({ roles: [{ role }] }).deps,
    );
    assertEquals(allowed.ok, true, `${role} must remain authorized`);
  }

  const badToken = await authorizeReminderCaller(
    makeDeps({ user: null, userError: { message: "bad jwt" } }).deps,
  );
  assertEquals(badToken.ok === false && badToken.status, 401);
  assertEquals(badToken.ok === false && badToken.error, "Unauthorized");
});

// ---------------------------------------------------------------------------
// Claim parsing / lookup-token helpers.
// ---------------------------------------------------------------------------

Deno.test("session claims are read from the verified access token", () => {
  assertEquals(sessionClaimsFromAccessToken(accessToken()), {
    sessionId: SESSION_ID,
    issuedAtSeconds: TOKEN_ISSUED_AT_SECONDS,
  });
  assertEquals(
    sessionClaimsFromAccessToken(accessToken({ sub: CALLER_ID })),
    { sessionId: null, issuedAtSeconds: null },
  );
  assertEquals(sessionClaimsFromAccessToken("not-a-jwt"), {
    sessionId: null,
    issuedAtSeconds: null,
  });
  assertEquals(sessionClaimsFromAccessToken("aaa.!!!not-base64!!!.bbb"), {
    sessionId: null,
    issuedAtSeconds: null,
  });
});

Deno.test("a token carrying no session_id and no iat stays no-opinion (Nest parity)", () => {
  const rows: SessionRow[] = [
    { session_token: SESSION_ID, is_active: false, ended_at: AFTER_TOKEN_ISO },
  ];
  assert(rows.length > 0);
  assertEquals(
    isSessionRevokedFromRows(rows, {
      sessionId: null,
      issuedAtSeconds: null,
    }, TENANT_ID),
    false,
  );
});

Deno.test("an unparseable ended_at tombstone fails closed", () => {
  const rows: SessionRow[] = [
    {
      session_token: allSessionsRevokedToken(TENANT_ID),
      is_active: false,
      ended_at: "not-a-timestamp",
    },
  ];
  assert(rows.length > 0);
  assertEquals(
    isSessionRevokedFromRows(rows, {
      sessionId: SESSION_ID,
      issuedAtSeconds: TOKEN_ISSUED_AT_SECONDS,
    }, TENANT_ID),
    true,
  );
});

Deno.test("revocationLookupTokens degrades safely without a session_id claim", () => {
  const withSession = revocationLookupTokens(SESSION_ID, TENANT_ID);
  assertEquals(withSession, [
    SESSION_ID,
    allSessionsRevokedToken(null),
    allSessionsRevokedToken(TENANT_ID),
  ]);
  const withoutSession = revocationLookupTokens(null, TENANT_ID);
  assert(withoutSession.length > 0);
  assertEquals(withoutSession.includes(SESSION_ID), false);
});

// ---------------------------------------------------------------------------
// WIRING — the handler must actually use the gate, before any send.
// ---------------------------------------------------------------------------

const handlerSource = await Deno.readTextFile(
  new URL("./index.ts", import.meta.url),
);

Deno.test("wiring: index.ts gates on authorizeReminderCaller before reading the invoice or invoking a provider", () => {
  assert(
    handlerSource.includes("authorizeReminderCaller,") &&
      handlerSource.includes('from "./caller-authorization.ts"'),
    "index.ts must import the authorization gate",
  );

  const gateAt = handlerSource.indexOf("await dependencies.authorizeCaller({");
  const shortCircuitAt = handlerSource.indexOf("if (!authz.ok)", gateAt);
  // The invoice read and the fee_reminder_logs write live in
  // reminder-dispatch.ts (so their own tests can exercise the real code); the
  // handler reaches them through these calls.
  const invoiceAt = handlerSource.indexOf(
    "await fetchReminderInvoice(",
    shortCircuitAt,
  );
  const invokeAt = handlerSource.indexOf(
    "supabase.functions.invoke(",
    invoiceAt,
  );
  const logAt = handlerSource.indexOf("await writeReminderLog(", invokeAt);

  assert(
    gateAt >= 0,
    "the injected authorizeReminderCaller gate must be called",
  );
  assert(shortCircuitAt > gateAt, "a failed decision must short-circuit");
  assert(invoiceAt > shortCircuitAt, "invoice read happens after the gate");
  assert(invokeAt > invoiceAt, "provider send happens after the gate");
  assert(logAt > invokeAt, "the delivery log is written after the send");
});

Deno.test("wiring: index.ts reads the canonical user_sessions revocation state", () => {
  const sessionReadAt = handlerSource.search(
    /\.from\(["']user_sessions["']\)/,
  );
  assert(sessionReadAt >= 0, "the handler must query user_sessions");
  assert(
    /\.select\(["']session_token, is_active, ended_at["']\)/.test(
      handlerSource,
    ),
    "the revocation columns must be selected",
  );
  assert(
    handlerSource.indexOf("fetchSessions:") < sessionReadAt,
    "the session read must be supplied to the gate",
  );
  // The pre-fix handler resolved the caller with a role-less profile read and no
  // session check; both must be gone.
  assertEquals(
    handlerSource.includes("const hasFinanceRole = (callerRoles ?? [])"),
    false,
    "the inline role gate was replaced by the shared decision",
  );
});
