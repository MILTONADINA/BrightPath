// INV-SEC-005: the retained edge log must not carry PII.
//
// The failing invitation path in index.ts used to log
//   `Failed to create invitation for ${school.principal_email}:`, inviteError
// which copied the principal's address into the edge log TWICE over: once
// literally, and once inside the raw PostgREST error, whose `details` on the
// (tenant_id, email) unique violation quotes the conflicting key values —
// `Key (tenant_id, email)=(…, principal@…) already exists.` Edge logs are
// retained and readable by anyone with project access, so a group signup left a
// list of every school principal's email behind it.
//
// This test drives the REAL handler (loadEdgeHandler rewrites only its import
// specifiers) through the exact branch that logs: an invitation insert that
// fails, with a recovery lookup that finds nothing to adopt. It then reads what
// was actually written to the log, rather than what the source appears to say
// (INV-VERIFY-024).
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/onboarding-group/invitation-log-redaction_test.ts
import { assert, assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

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

Deno.env.set("SUPABASE_URL", "https://stub.supabase.test");
Deno.env.set("SUPABASE_ANON_KEY", "anon-key-for-tests");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-key-for-tests");
Deno.env.set("ENCRYPTION_KEY", "invitation-token-test-encryption-key");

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

function filterValue(op: PostgrestOp, column: string): unknown {
  return op.filters.find((filter) => filter.column === column)?.value;
}

/**
 * PostgREST's real duplicate-key answer. `details` quotes the conflicting key
 * values verbatim — this is the payload a handler must never log wholesale.
 */
const DUPLICATE_INVITATION = {
  code: "23505",
  message:
    'duplicate key value violates unique constraint "user_invitations_v2_tenant_id_email_key"',
  details:
    `Key (tenant_id, email)=(${TENANT}, ${PRINCIPAL_EMAIL}) already exists.`,
  hint: null,
};

interface RunResult {
  status: number;
  body: Record<string, unknown>;
  logs: string[];
  schoolId: string;
}

async function runGroupOnboarding(): Promise<RunResult> {
  const schoolId = await deriveSchoolProvisioningId(TENANT, GROUP, {
    name: SCHOOL.name,
    countryCode: SCHOOL.country_code,
    region: SCHOOL.region,
    institutionLevel: SCHOOL.institution_level,
  });

  const respond = (op: PostgrestOp): PostgrestResult => {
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
          id: schoolId,
          tenant_id: TENANT,
          parent_organization_id: GROUP,
          type: "school",
        },
      };
    }
    if (op.table === "user_invitations_v2" && op.verb === "insert") {
      const invitation = op.payload as Record<string, unknown>;
      assertEquals(invitation.organization_id, schoolId);
      assertEquals(
        "school_id" in invitation,
        false,
        "the applied invitation schema no longer has school_id",
      );
      return { error: DUPLICATE_INVITATION };
    }
    if (op.table === "user_invitations_v2" && op.verb === "select") {
      // Recovery finds nothing adoptable for this tenant+email, so the handler
      // takes the branch that logs the failure.
      assertEquals(filterValue(op, "tenant_id"), TENANT);
      assertEquals(
        op.columns,
        "invitation_token, organization_id, status, expires_at",
        "recovery must project only columns present in the applied schema",
      );
      return { data: null };
    }
    throw new Error(`unexpected query: ${op.verb} ${op.table}`);
  };

  setCreateClientStub(() =>
    createFakeSupabaseClient({
      respond,
      getUser: () =>
        Promise.resolve({ data: { user: { id: CALLER } }, error: null }),
      invoke: () =>
        Promise.resolve({ data: { success: true }, error: null }),
    })
  );

  const logs: string[] = [];
  const realError = console.error;
  const realWarn = console.warn;
  const realLog = console.log;
  const record = (...args: unknown[]) => {
    logs.push(args.map((arg) => stringifyLogArg(arg)).join(" "));
  };
  console.error = record;
  console.warn = record;
  console.log = record;
  try {
    const response = await loaded.handler(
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
    );
    return {
      status: response.status,
      body: await response.json(),
      logs,
      schoolId,
    };
  } finally {
    console.error = realError;
    console.warn = realWarn;
    console.log = realLog;
  }
}

function stringifyLogArg(arg: unknown): string {
  if (typeof arg === "string") return arg;
  if (arg instanceof Error) return `${arg.name}: ${arg.message}\n${arg.stack}`;
  try {
    return JSON.stringify(arg) ?? String(arg);
  } catch {
    return String(arg);
  }
}

Deno.test("a failed principal invitation is logged without the principal's email", async () => {
  const run = await runGroupOnboarding();

  assert(run.logs.length > 0, "the failure must still be logged at all");
  const combined = run.logs.join("\n");
  assertEquals(
    combined.includes(PRINCIPAL_EMAIL),
    false,
    `the principal's email reached the log: ${combined}`,
  );
  assertEquals(
    combined.includes("grace.mwangi.principal"),
    false,
    "not even the local part may be retained",
  );
  assertEquals(
    combined.includes(DUPLICATE_INVITATION.details),
    false,
    "the raw PostgREST details quote the conflicting email — never log them",
  );
});

Deno.test("the redacted log still identifies the failure precisely", async () => {
  const run = await runGroupOnboarding();
  const combined = run.logs.join("\n");

  assert(
    combined.includes(run.schoolId),
    `the school under provisioning must be named: ${combined}`,
  );
  assert(
    combined.includes("23505"),
    `the SQLSTATE must survive redaction so a duplicate is still diagnosable: ${combined}`,
  );
});

Deno.test("the caller is still told the invitation did not complete", async () => {
  const run = await runGroupOnboarding();

  assertEquals(run.status, 502);
  const schools = run.body.schools_created as Array<Record<string, unknown>>;
  assertEquals(schools.length, 1);
  assertEquals(schools[0].invitation_created, false);
  assertEquals(schools[0].principal_invited, false);
  assertEquals(
    JSON.stringify(run.body).includes(PRINCIPAL_EMAIL),
    false,
    "and the response body must not echo the address either",
  );
});
