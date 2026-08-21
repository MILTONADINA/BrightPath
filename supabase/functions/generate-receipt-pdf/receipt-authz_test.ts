// Regression tests for the generate-receipt-pdf authZ gate.
//
// 1. dead-ui HIGH: the gate used to read a NON-EXISTENT `profiles.role` column,
//    so callerRole was always null and EVERY caller (incl.
//    admin/principal/owner/finance/bursar) was treated as non-privileged →
//    privileged finance staff failed the ownership branch and got a 404 for
//    every receipt. Roles now come from the user_roles table (array of {role}).
// 2. F1171 HIGH (report-role receipt bypass): the gate then also passed
//    `anyRolePrivileged(roles)` — the REPORT gate, which admits every role at
//    level <= MAX_INVITER_LEVEL (35): hod (30), exam_officer (35), professor
//    (35), dean (20), department_chair (28), program_coordinator (30),
//    games_master (32), discipline_master (32) … A receipt discloses another
//    family's student name, admission number, amount, reference, date and
//    status, and the canonical backend predicate
//    (backend/src/financial/financial-child-scope.helper.ts
//    FINANCIAL_STAFF_ROLES) deliberately excludes hod/teacher. Receipt
//    privilege is now the finance allowlist ALONE, alias-normalized.
//
// Run: deno test --no-lock --no-check --allow-all \
//   supabase/functions/generate-receipt-pdf/receipt-authz_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  FINANCE_ALLOWLIST,
  isReceiptPrivileged,
  isReceiptPrivilegedForOrganization,
} from "./receipt-authz.ts";
import { normalizeRole } from "../_shared/invitation-roles.ts";

// ---------------------------------------------------------------- preservation

Deno.test("finance/management roles are receipt-privileged (the dead-ui fix)", () => {
  assert(FINANCE_ALLOWLIST.length > 0, "allowlist must not be empty");
  for (const role of FINANCE_ALLOWLIST) {
    assert(
      isReceiptPrivileged([{ role }]),
      `${role} must be able to generate receipts`,
    );
  }
});

Deno.test("finance-role ALIASES still resolve to receipt privilege", () => {
  // Alias spellings that reach user_roles on university / legacy tenants.
  // `university_bursar` is the university CFO title. NOTE (corrected): the
  // SHARED edge normalizer DOES resolve it — ROLE_ALIASES in
  // _shared/invitation-roles.ts carries `university_bursar: "bursar"` and
  // normalizeRole checks aliases before the hierarchy. An earlier comment here
  // claimed the opposite, and that false premise is what justified a private
  // duplicate alias table inside receipt-authz.ts (see the drift tests below).
  const aliases = [
    "university_bursar",
    "finance_officer",
    "accountant",
    "school_owner",
    "school_admin",
    "headmaster",
    "headmistress",
    "head_teacher",
  ];
  assert(aliases.length > 0);
  for (const alias of aliases) {
    assert(
      isReceiptPrivileged([{ role: alias }]),
      `${alias} is a finance role and must keep receipt access`,
    );
  }
});

Deno.test("every backend finance ALIAS keeps receipt privilege (drift guard)", () => {
  const src = Deno.readTextFileSync(
    new URL("../../../backend/src/auth/app-roles.ts", import.meta.url),
  );
  // APP_ROLES member -> canonical role string.
  const appRoles = new Map(
    [...src.matchAll(/^\s{2}([A-Z_]+): '([a-z_]+)',/gm)].map((
      m,
    ) => [m[1], m[2]]),
  );
  assert(appRoles.size > 20, `parsed too few APP_ROLES: ${appRoles.size}`);

  const aliasBlock = src.match(
    /export const ROLE_ALIASES: Record<string, AppRole> = \{([\s\S]*?)\};/,
  );
  assert(aliasBlock, "backend ROLE_ALIASES must be parseable");
  const aliasPairs = [
    ...aliasBlock![1].matchAll(/^\s{2}([a-z_]+): APP_ROLES\.([A-Z_]+),/gm),
  ].map(([, alias, member]) => [alias, appRoles.get(member)!] as const);
  assert(
    aliasPairs.length >= 8,
    `parsed too few aliases: ${aliasPairs.length}`,
  );

  const financeCanonical = new Set(
    FINANCE_ALLOWLIST.map((r) => normalizeRole(r) ?? r),
  );
  const financeAliases = aliasPairs.filter(([, canonical]) =>
    financeCanonical.has(canonical)
  );
  assert(
    financeAliases.length >= 5,
    `expected several finance aliases, got ${JSON.stringify(financeAliases)}`,
  );
  for (const [alias, canonical] of financeAliases) {
    assert(
      isReceiptPrivileged([{ role: alias }]),
      `${alias} resolves to finance role ${canonical} in the backend and must keep receipt access`,
    );
  }
  // Non-finance aliases must NOT be admitted by the alias layer.
  for (const [alias, canonical] of aliasPairs) {
    if (financeCanonical.has(canonical)) continue;
    assertEquals(
      isReceiptPrivileged([{ role: alias }]),
      false,
      `${alias} resolves to ${canonical}, which is not finance staff`,
    );
  }
});

// ------------------------------------------------- single-source-of-truth drift

const AUTHZ_SRC_URL = new URL("./receipt-authz.ts", import.meta.url);
const SHARED_ROLES_SPECIFIER = "../_shared/invitation-roles.ts";

/** Source with comments removed, so prose about aliases can't satisfy a check. */
function receiptAuthzCode(): string {
  return Deno.readTextFileSync(AUTHZ_SRC_URL)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
}

Deno.test("receipt-authz declares NO private role-alias table (single source of truth)", () => {
  // REGRESSION (receipt-deadcode): receipt-authz.ts used to carry its own
  //   const RECEIPT_ROLE_ALIASES = { university_bursar: "bursar" };
  // consulted BEFORE the shared normalizer
  //   return RECEIPT_ROLE_ALIASES[lower] ?? normalizeRole(lower);
  // on the false premise that _shared/invitation-roles.ts did not carry that
  // alias. It does (see the next test), so the table was dead — but a private
  // copy that SHADOWS the canonical table is not inert: it would keep granting
  // finance privilege after the canonical table stopped conferring it, i.e. it
  // silently survives a revocation. A second alias table is exactly how the
  // university_bursar drift arose, so the module must own none.
  const code = receiptAuthzCode();
  const aliasEntry =
    /(^|[{,\s])([a-z][a-z0-9_]*)\s*:\s*["'][a-z][a-z0-9_]*["']/;
  const hit = code.match(aliasEntry);
  assert(
    hit === null,
    `receipt-authz.ts declares a local role->role mapping (${
      hit?.[0]?.trim()
    }); normalise via ${SHARED_ROLES_SPECIFIER} instead of a second alias table`,
  );
  assertEquals(
    /Record\s*<\s*string\s*,\s*string\s*>/.test(code),
    false,
    "receipt-authz.ts declares a string->string map; role aliases belong to the shared table only",
  );
  // ...and it must actually delegate to the shared normalizer.
  assert(
    code.includes(SHARED_ROLES_SPECIFIER) && code.includes("normalizeRole"),
    "receipt-authz.ts must import normalizeRole from the shared role table",
  );
});

Deno.test("shared edge normalizer carries every finance alias the receipt gate relies on", () => {
  // The deletion above is only safe while the SHARED table resolves these. This
  // test fails the moment _shared/invitation-roles.ts drops or re-points one of
  // them, instead of the receipt gate silently demoting real finance staff.
  assertEquals(
    normalizeRole("university_bursar"),
    "bursar",
    "shared ROLE_ALIASES must keep university_bursar -> bursar (the disproved premise)",
  );
  const sharedFinanceAliases: Readonly<Record<string, string>> = {
    university_bursar: "bursar",
    finance_officer: "finance",
    accountant: "finance",
    school_admin: "admin",
    school_owner: "owner",
    headmaster: "principal",
    head_teacher: "principal",
  };
  for (const [alias, canonical] of Object.entries(sharedFinanceAliases)) {
    assertEquals(
      normalizeRole(alias),
      canonical,
      `shared normalizer must resolve ${alias} -> ${canonical}`,
    );
    assert(
      isReceiptPrivileged([{ role: alias }]),
      `${alias} must keep receipt access through the shared normalizer alone`,
    );
  }
});

Deno.test("passes when ANY held role is a finance role", () => {
  assert(isReceiptPrivileged([{ role: "teacher" }, { role: "finance" }]));
  assert(isReceiptPrivileged([{ role: "parent" }, { role: "admin" }]));
  assert(isReceiptPrivileged([{ role: "hod" }, { role: "bursar" }]));
  // Casing/padding as stored by older invitation paths.
  assert(isReceiptPrivileged([{ role: " BURSAR " }]));
});

Deno.test("REGRESSION: finance privilege is limited to the role row's school", () => {
  assertEquals(
    isReceiptPrivilegedForOrganization(
      [{ role: "bursar", organization_id: "school-a" }],
      "school-b",
    ),
    false,
  );
  assert(
    isReceiptPrivilegedForOrganization(
      [{ role: "finance", organization_id: "school-b" }],
      "school-b",
    ),
  );
  assert(
    isReceiptPrivilegedForOrganization(
      [{ role: "owner", organization_id: null }],
      "school-b",
    ),
  );
  assertEquals(
    isReceiptPrivilegedForOrganization(
      [
        { role: "bursar", organization_id: "school-a" },
        // A tenant-wide non-finance role cannot lend its scope to the bursar.
        { role: "dean", organization_id: null },
      ],
      "school-b",
    ),
    false,
  );
});

Deno.test("REGRESSION: receipt handler wires organization scope and checked SELECTs", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assert(source.includes('.select("role, organization_id")'));
  assert(source.includes("organization_id\n        )"));
  assert(source.includes("isReceiptPrivilegedForOrganization("));
  assert(source.includes("if (callerRolesError) throw callerRolesError"));
  assert(source.includes("if (paymentError) throw paymentError"));
  // F1152: the guardian proof moved into _shared/guardian-link.ts (the legacy
  // parent_student_links table is no longer written by anything). A failed read
  // must still throw rather than become a false 404 (INV-CONC-003).
  assert(source.includes("const link = await isGuardianLinkedToStudent("));
  assert(source.includes("if (!link.ok) throw link.error"));
  assert(source.includes("if (tenantError || !tenant)"));
});

// ------------------------------------------------------------------ regression

Deno.test("F1171: report-tier roles are NOT receipt-privileged", () => {
  // Every one of these passed the old `anyRolePrivileged(roles)` predicate
  // (hierarchy level <= 35) and could read any family's receipt by payment id.
  const reportTierButNotFinance = [
    "hod",
    "head_of_department", // alias of hod
    "hod_tvet",
    "exam_officer",
    "professor",
    "dean",
    "associate_dean",
    "department_chair",
    "program_coordinator",
    "games_master",
    "discipline_master",
    "industrial_liaison",
    "attachment_coordinator",
    "registrar",
    "director_of_studies",
    "senior_master",
    "deputy_principal",
    "deputy_academics",
    "vice_chancellor",
    "deputy_vice_chancellor",
    "tvet_registrar",
    "tvet_deputy",
    "org_admin",
  ];
  assert(reportTierButNotFinance.length > 0);
  for (const role of reportTierButNotFinance) {
    assertEquals(
      isReceiptPrivileged([{ role }]),
      false,
      `${role} has no finance mandate and must fall through to the ownership branch`,
    );
  }
});

Deno.test("F1171: the edge allowlist matches the canonical backend financial-staff set", () => {
  const backendHelper = Deno.readTextFileSync(
    new URL(
      "../../../backend/src/financial/financial-child-scope.helper.ts",
      import.meta.url,
    ),
  );
  const block = backendHelper.match(
    /const FINANCIAL_STAFF_ROLES = \[([\s\S]*?)\];/,
  );
  assert(block, "backend FINANCIAL_STAFF_ROLES must be parseable");
  const backendRoles = [...block![1].matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
  assert(
    backendRoles.length >= 6,
    `parsed too few backend roles: ${JSON.stringify(backendRoles)}`,
  );

  const canonical = (roles: string[]) =>
    [...new Set(roles.map((r) => normalizeRole(r)))].sort().join(",");
  assertEquals(
    canonical(FINANCE_ALLOWLIST),
    canonical(backendRoles),
    "edge receipt allowlist drifted from backend FINANCIAL_STAFF_ROLES",
  );
  // Every backend financial-staff role keeps edge receipt privilege.
  for (const role of backendRoles) {
    assert(
      isReceiptPrivileged([{ role }]),
      `backend financial staff role ${role} must keep receipt access`,
    );
  }
});

Deno.test("fail-closed for end users / unknown / empty / null roles", () => {
  assertEquals(isReceiptPrivileged([{ role: "student" }]), false);
  assertEquals(
    isReceiptPrivileged([{ role: "parent" }, { role: "nurse" }]),
    false,
  );
  assertEquals(isReceiptPrivileged([{ role: "teacher" }]), false);
  assertEquals(isReceiptPrivileged([{ role: "not_a_role" }]), false);
  assertEquals(isReceiptPrivileged([{ role: null }]), false);
  assertEquals(isReceiptPrivileged([]), false);
  assertEquals(isReceiptPrivileged(null), false);
  assertEquals(isReceiptPrivileged(undefined), false);
});
