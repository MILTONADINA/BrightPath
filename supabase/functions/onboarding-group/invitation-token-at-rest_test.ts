// OWNER-INVITE-001 + digest-only token storage for the group-onboarding writer.
//
// The live NestJS acceptance path looks tokens up by keyed digest, so the
// principal invitation written here must persist only that digest and expire
// 72 hours after issue. These tests drive the REAL handler and read the
// queries it actually issued. The digest is computed here with WebCrypto,
// independently of the implementation (HMAC under ENCRYPTION_KEY).
//
// `crypto.randomUUID` is fixed for the duration of each run so the raw token is
// known to the test. The success branch of the handler reads FRONTEND_URL, which
// the least-privilege runner does not grant, so these tests assert the writes
// that happen before the email is sent. The 502 branch is asserted end to end.
//
// Run:
//   bash scripts/test-edge-functions.sh supabase/functions/onboarding-group/invitation-token-at-rest_test.ts
import {
  assert,
  assertEquals,
  assertMatch,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import { loadEdgeHandler } from "../_shared/testing/load-edge-handler.ts";
import {
  createFakeSupabaseClient,
  type PostgrestOp,
  type PostgrestResult,
  setCreateClientStub,
} from "../_shared/testing/fake-supabase-client.ts";
import { deriveSchoolProvisioningId } from "./school-provisioning.ts";

const TENANT = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CALLER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const GROUP = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const PRINCIPAL_EMAIL = "grace.mwangi.principal@kilimani-academy.ac.ke";
const SCHOOL = {
  name: "Kilimani Academy",
  country_code: "KE",
  region: "Nairobi",
  institution_level: "secondary",
  principal_email: PRINCIPAL_EMAIL,
};
const SEVENTY_TWO_HOURS_MS = 72 * 60 * 60 * 1000;
const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

// Two v4-shaped UUIDs; the handler's token is their concatenation without dashes.
const FIXED_UUIDS = [
  "11111111-1111-4111-8111-111111111111",
  "22222222-2222-4222-8222-222222222222",
];
const RAW_TOKEN = FIXED_UUIDS.map((u) => u.replace(/-/g, "")).join("");

Deno.env.set("SUPABASE_URL", "https://stub.supabase.test");
Deno.env.set("SUPABASE_ANON_KEY", "anon-key-for-tests");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-key-for-tests");
const TEST_ENCRYPTION_KEY = "invitation-token-test-encryption-key";
Deno.env.set("ENCRYPTION_KEY", TEST_ENCRYPTION_KEY);
// What migration 20261108130000 writes over every legacy credential.
const ERASED_TOKEN = "erased-invitation-token:00000000-0000-4000-8000-000000000000";

const loaded = await loadEdgeHandler(new URL("./index.ts", import.meta.url), {
  "../_shared/release-contained-serve.ts": new URL(
    "../_shared/testing/serve-capture.ts",
    import.meta.url,
  ).href,
  "npm:@supabase/supabase-js@2.108.1": new URL(
    "../_shared/testing/fake-supabase-client.ts",
    import.meta.url,
  ).href,
});

const SCHOOL_ID = await deriveSchoolProvisioningId(TENANT, GROUP, {
  name: SCHOOL.name,
  countryCode: SCHOOL.country_code,
  region: SCHOOL.region,
  institutionLevel: SCHOOL.institution_level,
});

/** PostgREST's real duplicate-key answer for (tenant_id, email). */
const DUPLICATE_INVITATION = {
  code: "23505",
  message:
    'duplicate key value violates unique constraint "user_invitations_v2_tenant_id_email_key"',
  details:
    `Key (tenant_id, email)=(${TENANT}, ${PRINCIPAL_EMAIL}) already exists.`,
  hint: null,
};

interface Scenario {
  /** Result of the first invitation insert. Default: success. */
  insert?: PostgrestResult;
  /** Row returned by the recovery lookup after a duplicate. */
  existing?: Record<string, unknown> | null;
  /** Result of the retry token rotation (UPDATE). Default: one row updated. */
  rotate?: PostgrestResult;
}

interface RunResult {
  status: number;
  body: Record<string, unknown>;
  ops: PostgrestOp[];
  invocations: number;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** HMAC-SHA256 keyed by ENCRYPTION_KEY over a domain-separated token (OWNER-INVITE-001). */
async function keyedDigest(token: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(TEST_ENCRYPTION_KEY),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`invitation-token:v1\0${token}`),
  );
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Runs the handler with `crypto.randomUUID` fixed to FIXED_UUIDS. */
async function withFixedTokenUuids<T>(run: () => Promise<T>): Promise<T> {
  const realRandomUUID = crypto.randomUUID;
  let calls = 0;
  Object.defineProperty(crypto, "randomUUID", {
    configurable: true,
    writable: true,
    value: () => FIXED_UUIDS[calls++ % FIXED_UUIDS.length],
  });
  try {
    return await run();
  } finally {
    Object.defineProperty(crypto, "randomUUID", {
      configurable: true,
      writable: true,
      value: realRandomUUID,
    });
  }
}

async function runGroupOnboarding(scenario: Scenario): Promise<RunResult> {
  const ops: PostgrestOp[] = [];
  let invocations = 0;

  const respond = (op: PostgrestOp): PostgrestResult => {
    ops.push(op);
    if (op.table === "profiles" && op.verb === "select") {
      return { data: { tenant_id: TENANT, status: "active" } };
    }
    if (op.table === "user_roles") {
      return { data: [{ role: "owner", organization_id: null }] };
    }
    if (op.table === "organizations" && op.verb === "select") {
      return { data: { id: GROUP, tenant_id: TENANT, type: "group" } };
    }
    if (op.table === "organizations" && op.verb === "insert") {
      return {
        data: {
          id: SCHOOL_ID,
          tenant_id: TENANT,
          parent_organization_id: GROUP,
          type: "school",
        },
      };
    }
    if (op.table === "user_invitations_v2" && op.verb === "insert") {
      return scenario.insert ?? { data: null, error: null };
    }
    if (op.table === "user_invitations_v2" && op.verb === "select") {
      return { data: scenario.existing ?? null };
    }
    if (op.table === "user_invitations_v2" && op.verb === "update") {
      return scenario.rotate ?? { data: [{ id: "inv-1" }] };
    }
    if (op.table === "profiles" && op.verb === "update") {
      return { data: null };
    }
    throw new Error(`unexpected query: ${op.verb} ${op.table}`);
  };

  setCreateClientStub(() =>
    createFakeSupabaseClient({
      respond,
      getUser: () =>
        Promise.resolve({ data: { user: { id: CALLER } }, error: null }),
      invoke: () => {
        invocations++;
        return Promise.resolve({ data: { success: true }, error: null });
      },
    })
  );

  const response = await withFixedTokenUuids(() =>
    Promise.resolve(loaded.handler(
      new Request("https://edge.test/onboarding-group", {
        method: "POST",
        headers: {
          "Authorization": "Bearer caller-jwt",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "add-schools",
          organization_id: GROUP,
          schools: [SCHOOL],
        }),
      }),
    ))
  );
  return {
    status: response.status,
    body: await response.json(),
    ops,
    invocations,
  };
}

function invitationWrite(run: RunResult, verb: "insert" | "update") {
  const op = run.ops.find((o) =>
    o.table === "user_invitations_v2" && o.verb === verb
  );
  assert(op, `expected a user_invitations_v2 ${verb}`);
  return op.payload as Record<string, unknown>;
}

Deno.test("principal invitation persists only the keyed digest of the issued token", async () => {
  const run = await runGroupOnboarding({});
  const stored = invitationWrite(run, "insert").invitation_token;

  assertMatch(String(stored), /^[0-9a-f]{64}$/);
  assertEquals(stored, await keyedDigest(RAW_TOKEN));
  assert(
    !JSON.stringify(run.ops).includes(RAW_TOKEN),
    "the raw token must not appear in any query payload",
  );
});

Deno.test("principal invitation expires 72 hours after issue, not 14 days", async () => {
  const before = Date.now();
  const run = await runGroupOnboarding({});
  const after = Date.now();
  const expiresAt = new Date(
    String(invitationWrite(run, "insert").expires_at),
  ).getTime();

  assert(
    expiresAt >= before + SEVENTY_TWO_HOURS_MS &&
      expiresAt <= after + SEVENTY_TWO_HOURS_MS,
    `expires_at must be issue time + 72h, got ${
      new Date(expiresAt).toISOString()
    }`,
  );
  assert(expiresAt < before + FOURTEEN_DAYS_MS, "the 14-day expiry is retired");
});

Deno.test("the retained username suffix carries no raw token material", async () => {
  const run = await runGroupOnboarding({});
  const username = String(invitationWrite(run, "insert").username);

  assert(
    !username.includes(RAW_TOKEN.slice(0, 8)),
    "username must not carry a prefix of the raw token at rest",
  );
});

Deno.test("a retry re-issues: the stored digest is replaced by the digest of the new token", async () => {
  const run = await runGroupOnboarding({
    insert: { error: DUPLICATE_INVITATION },
    existing: {
      invitation_token: "a".repeat(64),
      organization_id: SCHOOL_ID,
      status: "pending",
      expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    },
  });
  const rotated = invitationWrite(run, "update");

  assertEquals(rotated.invitation_token, await keyedDigest(RAW_TOKEN));
  assert(
    rotated.invitation_token !== "a".repeat(64),
    "the previous digest must be replaced so the old link stops matching",
  );
  const expiresAt = new Date(String(rotated.expires_at)).getTime();
  assert(
    Math.abs(expiresAt - (Date.now() + SEVENTY_TWO_HOURS_MS)) < 60_000,
    "a re-issued invitation gets a fresh 72h expiry",
  );
});

Deno.test("a re-issue compare-and-sets on the digest it read, so a concurrent retry cannot void the emailed link", async () => {
  const previousDigest = "b".repeat(64);
  const run = await runGroupOnboarding({
    insert: { error: DUPLICATE_INVITATION },
    existing: {
      invitation_token: previousDigest,
      organization_id: SCHOOL_ID,
      status: "pending",
      expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    },
  });
  const updateOp = run.ops.find((o) =>
    o.table === "user_invitations_v2" && o.verb === "update"
  );
  const tokenFilter = updateOp?.filters.find((f) =>
    f.column === "invitation_token"
  );
  assertEquals(
    tokenFilter?.value,
    previousDigest,
    "the rotation must match only the digest that was read",
  );
});

Deno.test("an expired pending principal invitation is re-issued with a fresh 72h token, like NestJS resend", async () => {
  const before = Date.now();
  const run = await runGroupOnboarding({
    insert: { error: DUPLICATE_INVITATION },
    existing: {
      invitation_token: "a".repeat(64),
      organization_id: SCHOOL_ID,
      status: "pending",
      expires_at: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    },
  });
  const rotated = invitationWrite(run, "update");

  assertEquals(rotated.invitation_token, await keyedDigest(RAW_TOKEN));
  assert(
    rotated.invitation_token !== "a".repeat(64),
    "the expired digest must be replaced so the old link stops matching",
  );
  const expiresAt = new Date(String(rotated.expires_at)).getTime();
  assert(
    expiresAt >= before + SEVENTY_TWO_HOURS_MS &&
      expiresAt <= Date.now() + SEVENTY_TWO_HOURS_MS,
    "an expired pending invitation gets a fresh 72h expiry",
  );
});

Deno.test("a failed token rotation is reported and no invitation email is sent", async () => {
  const run = await runGroupOnboarding({
    insert: { error: DUPLICATE_INVITATION },
    existing: {
      invitation_token: "a".repeat(64),
      organization_id: SCHOOL_ID,
      status: "pending",
      expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    },
    rotate: { error: { code: "XX000", message: "write failed" } },
  });

  assertEquals(run.invocations, 0, "no email may carry an unpersisted token");
  assertEquals(run.status, 502);
  const schools = run.body.schools_created as Array<Record<string, unknown>>;
  assertEquals(schools[0].invitation_created, false);
  assertEquals(schools[0].principal_invited, false);
});

Deno.test("a principal invitation the migration expired is re-issued, not stranded (SCOPE-1)", async () => {
  const run = await runGroupOnboarding({
    insert: { error: DUPLICATE_INVITATION },
    existing: {
      invitation_token: ERASED_TOKEN,
      organization_id: SCHOOL_ID,
      status: "expired",
      expires_at: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    },
  });
  const rotated = invitationWrite(run, "update");

  assertEquals(rotated.status, "pending");
  assertEquals(rotated.invitation_token, await keyedDigest(RAW_TOKEN));
  const updateOp = run.ops.find((o) =>
    o.table === "user_invitations_v2" && o.verb === "update"
  );
  const statusFilter = updateOp?.filters.find((f) => f.column === "status");
  assert(
    Array.isArray(statusFilter?.value) &&
      statusFilter.value.includes("expired"),
    "the re-issue must match expired rows, not only pending ones",
  );
});

Deno.test("a principal invitation digest is keyed, never an unkeyed SHA-256 of the token (GOV-1)", async () => {
  const run = await runGroupOnboarding({});
  const stored = String(invitationWrite(run, "insert").invitation_token);

  assertEquals(stored, await keyedDigest(RAW_TOKEN));
  assert(
    stored !== await sha256Hex(RAW_TOKEN),
    "an unkeyed SHA-256 digest is offline-checkable against a known token",
  );
});

Deno.test("no principal invitation is written when ENCRYPTION_KEY is unavailable (GOV-1)", async () => {
  Deno.env.delete("ENCRYPTION_KEY");
  try {
    const run = await runGroupOnboarding({});

    assertEquals(run.status, 400);
    assertEquals(
      run.ops.filter((o) =>
        o.table === "user_invitations_v2" && o.verb === "insert"
      ).length,
      0,
      "fail closed: no token may be persisted without the server key",
    );
    assertEquals(run.invocations, 0);
  } finally {
    Deno.env.set("ENCRYPTION_KEY", TEST_ENCRYPTION_KEY);
  }
});
