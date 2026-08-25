// Regression test for the role-gate finding: generate-subscription-invoice-pdf
// runs under the service-role key (RLS bypassed) with NO NestJS RolesGuard.
// resolveCallerTenant authenticates the JWT and scopes to the caller's own
// tenant, but performs NO role check. Without an in-function role gate, ANY
// authenticated tenant member (student/parent/teacher) could read
// subscription_invoices billing data (amount, plan, status, tenant
// name/settings) AND — via the `email` body field — have the full invoice HTML
// mailed to an arbitrary external address (data exfiltration channel).
//
// The fix mirrors BILLING_ROLES in finance-subscriptions.controller.ts
// (ADMIN/FINANCE/PLATFORM_ADMIN) plus owner-billing's OWNER gate, applied
// BEFORE the subscription_invoices lookup.
//
// This file previously re-declared BILLING_ROLES and hasBillingRole locally and
// asserted against ITS OWN copy, so deleting the runtime gate outright left all
// five tests green — it tested nothing. These tests now exercise the REAL
// decision function (authorizeBillingCaller) with injected reads, so they fail
// if the gate is removed, if a role is added to or dropped from the allow-list,
// or if a role-read outage is silently treated as "no roles".
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/generate-subscription-invoice-pdf/role-gate_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  authorizeBillingCaller,
  BILLING_ROLES,
  type BillingAuthDeps,
  type BillingRoleRow,
  hasBillingRole,
} from "./billing-authorization.ts";

// Distinctly tagged fixtures: a wrong-source value cannot coincidentally pass.
const CALLER_ID = "user-billing-A1";
const TENANT_ID = "tenant-A1";

interface GateCall {
  userId: string;
  tenantId: string;
}

function deps(
  overrides: {
    caller?: { userId: string; tenantId: string } | {
      error: string;
      status: number;
    };
    roles?: BillingRoleRow[] | null;
    rolesError?: { message?: string } | null;
    roleCalls?: GateCall[];
  } = {},
): BillingAuthDeps {
  const caller = overrides.caller ??
    { userId: CALLER_ID, tenantId: TENANT_ID };
  return {
    resolveCaller: () => Promise.resolve(caller),
    fetchRoles: (userId: string, tenantId: string) => {
      overrides.roleCalls?.push({ userId, tenantId });
      return Promise.resolve({
        data: overrides.roles === undefined ? [] : overrides.roles,
        error: overrides.rolesError ?? null,
      });
    },
  };
}

// ---------------------------------------------------------------------------
// The allow-list itself.
// ---------------------------------------------------------------------------

Deno.test("role-gate: billing roles are allowed (mirrors BILLING_ROLES)", () => {
  assertEquals(hasBillingRole([{ role: "admin" }]), true);
  assertEquals(hasBillingRole([{ role: "finance" }]), true);
  assertEquals(hasBillingRole([{ role: "platform_admin" }]), true);
  assertEquals(hasBillingRole([{ role: "owner" }]), true);
  assertEquals(hasBillingRole([{ role: "bursar" }]), true);
  assertEquals(hasBillingRole([{ role: "principal" }]), true);
  assertEquals(hasBillingRole([{ role: "school_admin" }]), true);
  assertEquals(hasBillingRole([{ role: "university_bursar" }]), true);
  assertEquals(hasBillingRole([{ role: "finance_officer" }]), true);
  assertEquals(hasBillingRole([{ role: "accountant" }]), true);
});

Deno.test("role-gate: the allow-list is exactly the billing tier", () => {
  // Pins membership in BOTH directions: an added role (e.g. "teacher") and a
  // dropped role (e.g. "finance") each fail this assertion.
  assertEquals([...BILLING_ROLES].sort(), [
    "admin",
    "bursar",
    "finance",
    "owner",
    "platform_admin",
    "principal",
  ]);
});

Deno.test("role-gate: case-insensitive normalization", () => {
  assertEquals(hasBillingRole([{ role: "ADMIN" }]), true);
  assertEquals(hasBillingRole([{ role: "Finance" }]), true);
  assertEquals(hasBillingRole([{ role: "Platform_Admin" }]), true);
  assertEquals(hasBillingRole([{ role: "University_Bursar" }]), true);
});

Deno.test("role-gate: any billing role among several grants access", () => {
  assertEquals(
    hasBillingRole([{ role: "teacher" }, { role: "finance" }]),
    true,
  );
});

Deno.test("role-gate: non-billing tenant members are forbidden", () => {
  assertEquals(hasBillingRole([{ role: "student" }]), false);
  assertEquals(hasBillingRole([{ role: "parent" }]), false);
  assertEquals(hasBillingRole([{ role: "teacher" }]), false);
  assertEquals(hasBillingRole([{ role: "nurse" }]), false);
  assertEquals(
    hasBillingRole([{ role: "student" }, { role: "parent" }]),
    false,
  );
});

Deno.test("role-gate: missing/empty roles fail closed", () => {
  assertEquals(hasBillingRole(null), false);
  assertEquals(hasBillingRole(undefined), false);
  assertEquals(hasBillingRole([]), false);
  assertEquals(hasBillingRole([{ role: null }]), false);
  assertEquals(hasBillingRole([{ role: undefined }]), false);
  assertEquals(hasBillingRole([{}]), false);
  assertEquals(hasBillingRole([{ role: "" }]), false);
});

// ---------------------------------------------------------------------------
// The real decision — this is what the handler actually calls.
// ---------------------------------------------------------------------------

Deno.test("authorizeBillingCaller: a finance caller is admitted with their own tenant", async () => {
  const result = await authorizeBillingCaller(
    deps({ roles: [{ role: "finance" }] }),
  );
  assertEquals(result, { ok: true, userId: CALLER_ID, tenantId: TENANT_ID });
});

// REGRESSION — every case below PASSED the (non-existent) gate before the fix.
Deno.test("authorizeBillingCaller: a plain tenant member is refused 403", async () => {
  for (const role of ["student", "parent", "teacher", "nurse", "librarian"]) {
    const result = await authorizeBillingCaller(deps({ roles: [{ role }] }));
    assertEquals(
      result,
      { ok: false, error: "Forbidden", status: 403 },
      `${role} must not reach subscription-invoice billing data`,
    );
  }
});

Deno.test("authorizeBillingCaller: a caller with no roles at all is refused 403", async () => {
  assertEquals(await authorizeBillingCaller(deps({ roles: [] })), {
    ok: false,
    error: "Forbidden",
    status: 403,
  });
});

Deno.test("authorizeBillingCaller: a failed user_roles read fails closed (503), never 'no roles'", async () => {
  // Dropping the error and reading `data: null` as "no roles" would turn a
  // transient PostgREST outage into a silent 403 for real finance staff.
  assertEquals(
    await authorizeBillingCaller(
      deps({ roles: null, rolesError: { message: "connection reset" } }),
    ),
    { ok: false, error: "Unable to verify caller roles", status: 503 },
  );
  assertEquals(
    await authorizeBillingCaller(deps({ roles: null })),
    { ok: false, error: "Unable to verify caller roles", status: 503 },
  );
});

Deno.test("authorizeBillingCaller: an unresolved caller short-circuits before the role read", async () => {
  for (
    const caller of [
      { error: "Missing authorization", status: 401 },
      { error: "Invalid or expired token", status: 401 },
      { error: "Account is not active", status: 401 },
      { error: "No tenant for user", status: 403 },
      { error: "Unable to verify account status", status: 503 },
    ]
  ) {
    const roleCalls: GateCall[] = [];
    const result = await authorizeBillingCaller(
      deps({ caller, roles: [{ role: "admin" }], roleCalls }),
    );
    assertEquals(result, {
      ok: false,
      error: caller.error,
      status: caller.status,
    });
    assertEquals(
      roleCalls.length,
      0,
      "no privileged read may happen for an unresolved caller",
    );
  }
});

Deno.test("authorizeBillingCaller: roles are read for the VERIFIED identity, never a body-supplied one", async () => {
  const roleCalls: GateCall[] = [];
  await authorizeBillingCaller(deps({ roles: [{ role: "admin" }], roleCalls }));
  assertEquals(roleCalls, [{ userId: CALLER_ID, tenantId: TENANT_ID }]);
});

// ---------------------------------------------------------------------------
// WIRING — the handler must actually use the gate, before the invoice read.
// ---------------------------------------------------------------------------

const handlerSource = await Deno.readTextFile(
  new URL("./index.ts", import.meta.url),
);

Deno.test("wiring: index.ts gates on authorizeBillingCaller before reading the invoice or emailing it", () => {
  assert(
    handlerSource.includes(
      'import { authorizeBillingCaller } from "./billing-authorization.ts"',
    ),
    "index.ts must import the authorization gate",
  );

  const gateAt = handlerSource.indexOf("await authorizeBillingCaller({");
  const shortCircuitAt = handlerSource.indexOf("if (!authz.ok)", gateAt);
  const invoiceAt = handlerSource.indexOf(
    '.from("subscription_invoices")',
    shortCircuitAt,
  );
  const emailAt = handlerSource.indexOf(
    'supabase.functions.invoke("send-email"',
    invoiceAt,
  );

  assert(gateAt >= 0, "authorizeBillingCaller must be called");
  assert(shortCircuitAt > gateAt, "a failed decision must short-circuit");
  assert(invoiceAt > shortCircuitAt, "invoice read happens after the gate");
  assert(emailAt > invoiceAt, "the email send happens after the gate");
});

Deno.test("wiring: the gate reads the canonical user_roles table for the caller's own tenant", () => {
  assert(
    handlerSource.includes("fetchRoles:"),
    "the role read must be supplied to the gate",
  );
  assert(
    handlerSource.includes('.from("user_roles")'),
    // `profiles` has NO `role` column — selecting profiles.role errors (42703)
    // in PostgREST and would 403 every legitimate caller.
    "roles must come from user_roles, not profiles",
  );
  assert(
    handlerSource.indexOf("fetchRoles:") <
      handlerSource.indexOf('.from("user_roles")'),
    "the user_roles read must be the injected dependency",
  );
  // The old inline copy of the gate must be gone: while it existed, this test
  // file's own re-declaration made the runtime gate untested.
  assertEquals(
    handlerSource.includes("const hasBillingRole = (callerRoles ?? [])"),
    false,
    "the inline role gate was replaced by the shared decision",
  );
});

Deno.test("wiring: tenant-wide invoice reads exclude organization-scoped roles", () => {
  const roleQueryAt = handlerSource.indexOf('.from("user_roles")');
  const scopeAt = handlerSource.indexOf(
    '.is("organization_id", null)',
    roleQueryAt,
  );
  const gateAt = handlerSource.indexOf("return { data, error }", roleQueryAt);

  assert(
    scopeAt > roleQueryAt && scopeAt < gateAt,
    "a school-scoped billing role must be filtered before invoice access",
  );
});
