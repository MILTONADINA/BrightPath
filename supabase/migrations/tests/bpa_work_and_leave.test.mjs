import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";

/**
 * Feature 43 (BPA-WORK-AND-LEAVE) database guarantees, proved by direct SQL on
 * PGlite (in-process PostgreSQL; the real-PostgreSQL runner is a separate
 * gate). The in-memory Prisma double of the Jest suites deliberately does
 * NOT model these walls (EXCLUDE, CHECK, append-only and ledger triggers, the
 * payroll source guard, the typed-reference rule, RLS), so this suite is the
 * conformance proof that a writer which bypasses the API still hits them.
 */
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = resolve(
  process.env.MIGRATIONS_DIR ?? join(thisDirectory, ".."),
);
const MIGRATION = "20261018050000_bpa_work_and_leave.sql";
const FOLLOW_UP = "20261018050100_bpa_staff_employment_status_no_default.sql";
const SINGLE_CORRECTION = "20261018050200_bpa_time_observation_single_correction.sql";
const INTEGRITY = "20261018050300_bpa_work_and_leave_integrity.sql";
const WALLS = "20261018050400_bpa_work_and_leave_walls.sql";
const SCOPE_FKS = "20261018050500_bpa_work_and_leave_scope_fks.sql";

const T = "aaaaaaaa-0000-0000-0000-000000000001";
const T2 = "bbbbbbbb-0000-0000-0000-000000000002";
const O1 = "a1a1a1a1-0000-0000-0000-000000000001";
const O2 = "a2a2a2a2-0000-0000-0000-000000000002";
const S1 = "51000000-0000-0000-0000-000000000001";
const S2 = "51000000-0000-0000-0000-000000000002";
const U1 = "c1000000-0000-0000-0000-000000000001";
const U2 = "c1000000-0000-0000-0000-000000000002";
const MGR = "a0000000-0000-0000-0000-000000000003";
const R1 = "e1000000-0000-0000-0000-000000000001"; // legacy pending request
const R2 = "e1000000-0000-0000-0000-000000000002"; // legacy approved request

const uuid = (n) => `d0000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
let counter = 100;
const next = () => uuid(++counter);

const NEW_TABLES = [
  "employment_term_versions",
  "employment_notice_acknowledgements",
  "work_schedule_versions",
  "capture_capabilities",
  "time_observations",
  "timesheets",
  "timesheet_versions",
  "leave_policy_versions",
  "leave_request_versions",
  "leave_decisions",
  "leave_balance_ledger",
  "leave_evidence",
  "manual_emergency_leave_records",
  "performance_criteria_versions",
  "performance_assessments",
  "performance_assessment_versions",
  "performance_responses",
  "payroll_cohorts",
  "payroll_time_inputs",
];
const LEGACY_TABLES = ["staff_leave_requests", "staff_leave_balances"];

/** The legacy world the migration expands: baseline tables, permissive policies. */
const LEGACY_SCHEMA = `
  CREATE ROLE anon NOLOGIN;
  CREATE ROLE authenticated NOLOGIN;
  CREATE ROLE service_role NOLOGIN BYPASSRLS;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public
    GRANT ALL ON TABLES TO anon, authenticated, service_role;

  -- the JWT tenant of whichever member is calling (set per test)
  CREATE FUNCTION public.get_user_tenant_id() RETURNS uuid LANGUAGE sql STABLE
    AS $$ SELECT NULLIF(current_setting('app.tenant', true), '')::uuid $$;
  CREATE FUNCTION public.is_platform_admin() RETURNS boolean LANGUAGE sql STABLE
    AS $$ SELECT false $$;

  CREATE TABLE public.tenants (id uuid PRIMARY KEY DEFAULT gen_random_uuid());
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants (id)
  );
  CREATE TABLE public.staff (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants (id),
    organization_id uuid NOT NULL REFERENCES public.organizations (id),
    user_id uuid,
    employment_status varchar(50) NOT NULL DEFAULT 'probation'
  );
  CREATE TABLE public.staff_leave_requests (
    id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    tenant_id uuid NOT NULL,
    staff_id uuid NOT NULL,
    leave_type varchar(50) NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    total_days integer NOT NULL,
    reason text NOT NULL,
    supporting_document_url text,
    status varchar(50) DEFAULT 'pending',
    approved_by uuid,
    approved_at timestamptz,
    rejection_reason text,
    handover_notes text,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE public.staff_leave_balances (
    id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    tenant_id uuid NOT NULL,
    staff_id uuid NOT NULL,
    leave_type varchar(50) NOT NULL,
    year integer NOT NULL,
    total_days integer DEFAULT 0,
    used_days integer DEFAULT 0,
    remaining_days integer DEFAULT 0,
    created_at timestamptz DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamptz DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE public.feature_flags (
    key text PRIMARY KEY,
    name text NOT NULL,
    description text,
    is_enabled boolean NOT NULL DEFAULT false,
    default_enabled boolean NOT NULL DEFAULT false
  );

  -- the tenant-wide, role-less policies of 20260404000002_close_rls_gaps.sql
  ALTER TABLE public.staff_leave_requests ENABLE ROW LEVEL SECURITY;
  CREATE POLICY "staff_leave_requests_select_tenant" ON public.staff_leave_requests
    FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
  CREATE POLICY "staff_leave_requests_insert_tenant" ON public.staff_leave_requests
    FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
  CREATE POLICY "staff_leave_requests_update_tenant" ON public.staff_leave_requests
    FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
  CREATE POLICY "staff_leave_requests_delete_tenant" ON public.staff_leave_requests
    FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
  ALTER TABLE public.staff_leave_balances ENABLE ROW LEVEL SECURITY;
  CREATE POLICY "staff_leave_balances_select_tenant" ON public.staff_leave_balances
    FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
  CREATE POLICY "staff_leave_balances_update_tenant" ON public.staff_leave_balances
    FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

  INSERT INTO public.tenants (id) VALUES ('${T}'), ('${T2}');
  INSERT INTO public.organizations (id, tenant_id) VALUES ('${O1}', '${T}'), ('${O2}', '${T}');
  INSERT INTO public.staff (id, tenant_id, organization_id, user_id) VALUES
    ('${S1}', '${T}', '${O1}', '${U1}'),
    ('${S2}', '${T}', '${O1}', '${U2}');
  INSERT INTO public.staff_leave_requests
    (id, tenant_id, staff_id, leave_type, start_date, end_date, total_days, reason, status, approved_by)
  VALUES
    ('${R1}', '${T}', '${S1}', 'annual', '2026-06-01', '2026-06-03', 3, 'Funeral of my mother', 'pending', NULL),
    ('${R2}', '${T}', '${S1}', 'annual', '2026-05-04', '2026-05-05', 2, 'Errand', 'approved', '${MGR}');
  INSERT INTO public.staff_leave_balances
    (tenant_id, staff_id, leave_type, year, total_days, used_days, remaining_days)
  VALUES
    ('${T}', '${S1}', 'annual', 2026, 21, 14, 7),
    ('${T}', '${S1}', 'annual', 2025, 21, 18, 3),
    ('${T}', '${S2}', 'sick', 2026, 14, 14, 0);
`;

async function migrationSql() {
  return readFile(join(migrationsDirectory, MIGRATION), "utf8");
}

async function legacyDatabase() {
  const database = new PGlite({ extensions: { btree_gist } });
  await database.exec(LEGACY_SCHEMA);
  return database;
}

async function migratedDatabase() {
  const database = await legacyDatabase();
  await database.exec(await migrationSql());
  return database;
}

async function withMigrated(run) {
  const database = await migratedDatabase();
  try {
    await run(database);
  } finally {
    await database.close();
  }
}

/** The statement must be refused with this SQLSTATE (and message, when given). */
async function refused(database, sql, code, message) {
  await assert.rejects(
    () => database.exec(sql),
    (error) => {
      assert.equal(error.code, code, `${error.code}: ${error.message}`);
      if (message) assert.match(error.message, message);
      return true;
    },
  );
}

const scalar = async (database, sql) =>
  Object.values((await database.query(sql)).rows[0])[0];

// ── row factories (only the columns a guard cares about) ──────────────────────

const term = (v, from, to, extra = {}) => {
  const cols = {
    id: next(),
    tenant_id: T,
    organization_id: O1,
    staff_id: S1,
    version: v,
    effective_from: from,
    effective_to: to,
    reason: "Change",
    created_by: MGR,
    intent_id: next(),
    request_digest: "d",
    ...extra,
  };
  return { id: cols.id, sql: insert("employment_term_versions", cols) };
};

function insert(table, cols) {
  const names = Object.keys(cols);
  const values = names.map((n) => literal(cols[n]));
  return `INSERT INTO public.${table} (${names.join(", ")}) VALUES (${values.join(", ")})`;
}

// A head is created with its version 1 in one transaction, as the backend does:
// the deferred head check refuses a head whose named version is missing at commit.
async function createAssessmentWithVersionOne(database, head) {
  const criteria = next();
  await database.exec(
    insert("performance_criteria_versions", {
      id: criteria,
      tenant_id: T,
      organization_id: O1,
      version: 1,
      effective_from: "2026-01-01",
      criteria: '[{"code":"C1","label":"Planning"}]',
      published_by: MGR,
      intent_id: next(),
      request_digest: "d",
    }),
  );
  const headSql = insert("performance_assessments", {
    id: head,
    tenant_id: T,
    organization_id: O1,
    staff_id: S1,
    subject_user_id: U1,
  });
  const versionSql = insert("performance_assessment_versions", {
    tenant_id: T,
    organization_id: O1,
    assessment_id: head,
    staff_id: S1,
    subject_user_id: U1,
    version: 1,
    criteria_version_id: criteria,
    assessor_user_id: MGR,
    purpose: "PERFORMANCE_REVIEW",
    ratings: '{"C1":3}',
    reasons: "Three lesson observations",
    conflict_check: '{"passed":true}',
    intent_id: next(),
    request_digest: "d",
  });
  await database.exec(`BEGIN; ${headSql}; ${versionSql}; COMMIT;`);
  return headSql;
}

function literal(value) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  return `'${String(value).replaceAll("'", "''")}'`;
}

const base = (extra = {}) => ({
  tenant_id: T,
  organization_id: O1,
  staff_id: S1,
  intent_id: next(),
  request_digest: "d",
  ...extra,
});

// ── tests ─────────────────────────────────────────────────────────────────────

test("#BPA-43 legacy rows outside the new contract keep their original head row; only the snapshot is normalised", async () => {
  const database = await legacyDatabase();
  const ODD = "e1000000-0000-0000-0000-0000000000a1";
  const ZERO = "e1000000-0000-0000-0000-0000000000a2";
  const INVERTED = "e1000000-0000-0000-0000-0000000000a3";
  try {
    await database.exec(
      `INSERT INTO public.staff_leave_requests
         (id, tenant_id, staff_id, leave_type, start_date, end_date, total_days, reason, status)
       VALUES
         ('${ODD}', '${T}', '${S1}', 'annual', '2026-08-03', '2026-08-04', 2, 'Odd', 'on_hold'),
         ('${ZERO}', '${T}', '${S1}', 'annual', '2026-09-01', '2026-09-01', 0, 'Zero', 'pending'),
         ('${INVERTED}', '${T}', '${S1}', 'annual', '2026-10-09', '2026-10-05', 4, 'Inverted', 'pending')`,
    );
    await database.exec(await migrationSql());
    // the head rows are never rewritten: status, total_days and dates survive as written
    const heads = (
      await database.query(
        `SELECT id, status, total_days, start_date::text AS s, end_date::text AS e
           FROM public.staff_leave_requests WHERE id IN ('${ODD}', '${ZERO}', '${INVERTED}') ORDER BY id`,
      )
    ).rows;
    assert.deepEqual(
      heads.map((h) => [h.id, h.status, h.total_days, h.s, h.e]),
      [
        [ODD, "on_hold", 2, "2026-08-03", "2026-08-04"],
        [ZERO, "pending", 0, "2026-09-01", "2026-09-01"],
        [INVERTED, "pending", 4, "2026-10-09", "2026-10-05"],
      ],
    );
    // the version snapshot normalises an unknown state to pending and a zero count to 1.00
    const versions = (
      await database.query(
        `SELECT leave_request_id AS id, state, requested_days::text AS requested
           FROM public.leave_request_versions WHERE leave_request_id IN ('${ODD}', '${ZERO}', '${INVERTED}') ORDER BY leave_request_id`,
      )
    ).rows;
    assert.deepEqual(
      versions.map((v) => [v.id, v.state, v.requested]),
      [
        [ODD, "pending", "2.00"],
        [ZERO, "pending", "1.00"],
      ],
    );
  } finally {
    await database.close();
  }
});

test("#BPA-43 applies twice over legacy data: backfills the leaf, request versions and LEGACY openings, flag OFF", async () => {
  const database = await legacyDatabase();
  try {
    const sql = await migrationSql();
    await database.exec(sql);
    const snapshot = async () => ({
      versions: Number(await scalar(database, "SELECT count(*) FROM public.leave_request_versions")),
      ledger: Number(await scalar(database, "SELECT count(*) FROM public.leave_balance_ledger")),
      flags: Number(await scalar(database, "SELECT count(*) FROM public.feature_flags")),
    });
    const first = await snapshot();
    // applying again changes nothing (expand + idempotent backfill)
    await database.exec(sql);
    assert.deepEqual(await snapshot(), first);

    assert.equal(first.versions, 2);
    // the leaf and day count are backfilled onto the legacy head rows
    const heads = (
      await database.query(
        `SELECT id, organization_id, requested_days::text AS requested, decided_days::text AS decided, version
           FROM public.staff_leave_requests ORDER BY id`,
      )
    ).rows;
    assert.deepEqual(
      heads.map((h) => [h.id, h.organization_id, h.requested, h.decided, h.version]),
      [
        [R1, O1, "3.00", null, 1],
        [R2, O1, "2.00", "2.00", 1],
      ],
    );
    // only the LATEST year with days left becomes a LEGACY opening, never entitlement
    const openings = (
      await database.query(
        `SELECT leave_type_ref, entry_type, provenance, days::text AS days, reason
           FROM public.leave_balance_ledger`,
      )
    ).rows;
    assert.equal(openings.length, 1);
    assert.deepEqual(
      [openings[0].entry_type, openings[0].provenance, openings[0].days],
      ["OPENING_LEGACY", "LEGACY", "7.00"],
    );
    assert.match(openings[0].reason, /not confirmed by policy/);
    // the admission flag is registered OFF
    const flag = (
      await database.query(
        "SELECT is_enabled, default_enabled FROM public.feature_flags WHERE key = 'staff.hr.enabled'",
      )
    ).rows[0];
    assert.deepEqual(flag, { is_enabled: false, default_enabled: false });
    // a row written by the legacy create path still gets its leaf and day count
    await database.exec(
      `INSERT INTO public.staff_leave_requests (tenant_id, staff_id, leave_type, start_date, end_date, total_days, reason)
       VALUES ('${T}', '${S2}', 'sick', '2026-07-01', '2026-07-02', 2, 'Flu')`,
    );
    const created = (
      await database.query(
        `SELECT organization_id, requested_days::text AS requested
           FROM public.staff_leave_requests WHERE staff_id = '${S2}'`,
      )
    ).rows[0];
    assert.deepEqual(created, { organization_id: O1, requested: "2.00" });
  } finally {
    await database.close();
  }
});

test("#BPA-43 employment terms: overlap is excluded, a correction supersedes first, history is append-only", async () => {
  await withMigrated(async (database) => {
    const first = term(1, "2026-01-01", "2026-06-30");
    await database.exec(first.sql);
    // direct SQL cannot create an overlapping effective version (EXCLUDE)
    await refused(
      database,
      term(2, "2026-06-01", null).sql,
      "23P01",
      /no_overlap|conflicting key/i,
    );
    // a later, non-overlapping version is fine
    const second = term(2, "2026-07-01", null);
    await database.exec(second.sql);

    // a correction marks the corrected version superseded FIRST (the foreign key
    // is deferred), then inserts the replacement for the same dates
    const corrected = term(3, "2026-01-01", "2026-06-30", {
      corrects_version_id: first.id,
      prior_version_id: first.id,
    });
    await database.exec(`
      BEGIN;
      UPDATE public.employment_term_versions SET superseded_by_id = '${corrected.id}' WHERE id = '${first.id}';
      ${corrected.sql};
      COMMIT;
    `);
    assert.equal(
      Number(
        await scalar(
          database,
          `SELECT count(*) FROM public.employment_term_versions WHERE staff_id = '${S1}' AND superseded_by_id IS NULL`,
        ),
      ),
      2,
    );
    // history can only be closed once or superseded once, never rewritten
    await refused(
      database,
      `UPDATE public.employment_term_versions SET reason = 'rewritten' WHERE id = '${second.id}'`,
      "23000",
      /append-only/,
    );
    await database.exec(
      `UPDATE public.employment_term_versions SET effective_to = '2026-12-31' WHERE id = '${second.id}'`,
    );
    await refused(
      database,
      `UPDATE public.employment_term_versions SET effective_to = '2027-12-31' WHERE id = '${second.id}'`,
      "23000",
    );
    await refused(
      database,
      `DELETE FROM public.employment_term_versions WHERE id = '${second.id}'`,
      "23000",
    );
    // a NEW version is recorded under the employee's current leaf
    await refused(
      database,
      term(9, "2030-01-01", null, { organization_id: O2 }).sql,
      "23514",
      /current leaf/,
    );
  });
});

test("#BPA-43 location and biometric capture cannot be enabled, or recorded, without their approvals", async () => {
  await withMigrated(async (database) => {
    const capability = (channel, extra = {}) =>
      insert("capture_capabilities", {
        id: next(),
        tenant_id: T,
        organization_id: O1,
        channel,
        enabled: true,
        ...extra,
      });
    // default OFF, and ON only with BOTH approval ids (CHECK)
    await database.exec(capability("QR", { enabled: false }));
    for (const channel of ["LOCATION", "BIOMETRIC"]) {
      await refused(database, capability(channel), "23514");
      await refused(
        database,
        capability(channel, { impact_assessment_id: "DPIA-1" }),
        "23514",
      );
      await refused(
        database,
        capability(channel, { impact_assessment_id: "DPIA-1", accessible_alternative_id: "   " }),
        "23514",
      );
    }
    const approved = next();
    await database.exec(
      capability("LOCATION", {
        id: approved,
        impact_assessment_id: "DPIA-1",
        accessible_alternative_id: "ALT-1",
      }),
    );
    await refused(
      database,
      capability("BIOMETRIC", {
        impact_assessment_id: "https://files.example/dpia.pdf",
        accessible_alternative_id: "ALT-1",
      }),
      "23514",
    );

    const observation = (source, capability_id) =>
      insert(
        "time_observations",
        base({
          id: next(),
          source,
          observed_at: "2026-03-09T08:00:00Z",
          uncertainty_seconds: 60,
          state: "ACCEPTED",
          entered_by: MGR,
          capture_capability_id: capability_id,
        }),
      );
    // manual capture needs no capability; monitoring needs an approved one (CHECK + trigger)
    await database.exec(observation("MANUAL", null));
    await refused(database, observation("LOCATION", null), "23514");
    await refused(database, observation("BIOMETRIC", approved), "23514", /monitoring capture/);
    await database.exec(observation("LOCATION", approved));
    // switching the approval off closes the door again for new rows
    await database.exec(
      `UPDATE public.capture_capabilities SET enabled = false WHERE id = '${approved}'`,
    );
    await refused(database, observation("LOCATION", approved), "23514", /monitoring capture/);
    // the closed source enum
    await refused(
      database,
      insert(
        "time_observations",
        base({
          source: "GPS",
          observed_at: "2026-03-09T08:00:00Z",
          uncertainty_seconds: 0,
          state: "ACCEPTED",
          entered_by: MGR,
        }),
      ),
      "23514",
    );
  });
});

test("#BPA-43 observations, decisions, versions and the ledger are append-only", async () => {
  await withMigrated(async (database) => {
    const obs = next();
    await database.exec(
      insert(
        "time_observations",
        base({
          id: obs,
          source: "MANUAL",
          observed_at: "2026-03-09T08:00:00Z",
          uncertainty_seconds: 0,
          state: "ACCEPTED",
          entered_by: MGR,
        }),
      ),
    );
    await refused(
      database,
      `UPDATE public.time_observations SET state = 'DISPUTED' WHERE id = '${obs}'`,
      "23000",
      /append-only/,
    );
    await refused(database, `DELETE FROM public.time_observations WHERE id = '${obs}'`, "23000");
    // a correction is a NEW linked row, not an edit
    await database.exec(
      insert(
        "time_observations",
        base({
          source: "MANUAL",
          observed_at: "2026-03-09T08:05:00Z",
          uncertainty_seconds: 0,
          state: "ACCEPTED",
          entered_by: MGR,
          corrects_id: obs,
        }),
      ),
    );
    // the ledger and the request snapshots cannot be rewritten either
    const entry = (
      await database.query(
        "SELECT id FROM public.leave_balance_ledger WHERE entry_type = 'OPENING_LEGACY' LIMIT 1",
      )
    ).rows[0].id;
    await refused(
      database,
      `UPDATE public.leave_balance_ledger SET days = 99 WHERE id = '${entry}'`,
      "23000",
    );
    await refused(database, `DELETE FROM public.leave_balance_ledger WHERE id = '${entry}'`, "23000");
    await refused(
      database,
      `UPDATE public.leave_request_versions SET state = 'approved' WHERE leave_request_id = '${R1}'`,
      "23000",
    );
  });
});

test("#BPA-43 the leave ledger can never go negative, even for direct SQL", async () => {
  await withMigrated(async (database) => {
    // the debits belong to S2, so they name a request version of S2's own request
    const ownRequest = next();
    const version = next();
    await database.exec(
      insert("staff_leave_requests", {
        id: ownRequest,
        tenant_id: T,
        staff_id: S2,
        organization_id: O1,
        leave_type: "annual",
        start_date: "2026-07-01",
        end_date: "2026-07-03",
        total_days: 3,
        reason: "Rest",
        status: "pending",
        intent_id: next(),
        request_digest: "d",
      }),
    );
    await database.exec(
      insert("leave_request_versions", {
        ...base({ staff_id: S2 }),
        id: version,
        leave_request_id: ownRequest,
        version: 1,
        state: "pending",
        leave_type_ref: "annual",
        start_date: "2026-07-01",
        end_date: "2026-07-03",
        requested_days: 3,
        created_by: U2,
      }),
    );
    const entry = (entry_type, days, extra = {}) =>
      insert("leave_balance_ledger", {
        id: next(),
        tenant_id: T,
        organization_id: O1,
        staff_id: S2,
        leave_type_ref: "annual",
        entry_type,
        days,
        provenance: "MANUAL",
        effective_on: "2026-01-01",
        intent_id: next(),
        created_by: MGR,
        ...extra,
      });
    await database.exec(entry("ACCRUAL", 5));
    await database.exec(entry("DEBIT", -3, { leave_request_version_id: version }));
    // 2.00 left: a 3.00 debit would take the SUM below zero
    await refused(
      database,
      entry("DEBIT", -3, { leave_request_version_id: version }),
      "23514",
      /negative/,
    );
    await database.exec(entry("DEBIT", -2, { leave_request_version_id: version }));
    assert.equal(
      await scalar(
        database,
        `SELECT SUM(days)::text FROM public.leave_balance_ledger WHERE staff_id = '${S2}' AND leave_type_ref = 'annual'`,
      ),
      "0.00",
    );
    // structural rules: a debit is negative and names its request version
    await refused(database, entry("DEBIT", 1, { leave_request_version_id: version }), "23514");
    await refused(database, entry("DEBIT", -1), "23514");
    await refused(database, entry("ACCRUAL", 1, { leave_request_version_id: version }), "23514");
    // one entry per (tenant, staff, intent): a replay cannot post twice
    const intent = next();
    await database.exec(entry("ACCRUAL", 1, { intent_id: intent }));
    await refused(database, entry("ACCRUAL", 1, { intent_id: intent }), "23505");
  });
});

/** A request decided and (optionally) cancelled the way the NestJS pipeline writes it. */
async function decide(database, staff, requestId, decision, days, expectVersion) {
  const snapshot = (
    await database.query(
      `SELECT id FROM public.leave_request_versions WHERE leave_request_id = '${requestId}' AND version = ${expectVersion}`,
    )
  ).rows[0].id;
  const decisionId = next();
  const status = { APPROVED: "approved", PARTIAL: "partially_approved", CANCELLED: "cancelled" }[decision];
  await database.exec(`
    BEGIN;
    UPDATE public.staff_leave_requests SET status = '${status}', version = ${expectVersion + 1} WHERE id = '${requestId}';
    ${insert("leave_decisions", {
      id: decisionId,
      tenant_id: T,
      organization_id: O1,
      leave_request_id: requestId,
      leave_request_version_id: snapshot,
      staff_id: staff,
      decision,
      approved_days: days,
      requested_by_user_id: U1,
      decided_by: decision === "CANCELLED" ? U1 : MGR,
      intent_id: next(),
      request_digest: "d",
    })};
    ${insert("leave_request_versions", {
      id: next(),
      tenant_id: T,
      organization_id: O1,
      leave_request_id: requestId,
      staff_id: staff,
      version: expectVersion + 1,
      state: status,
      leave_type_ref: "annual",
      start_date: "2026-06-01",
      end_date: "2026-06-03",
      requested_days: 3,
      created_by: MGR,
      intent_id: next(),
      request_digest: "d",
    })};
    COMMIT;
  `);
  return decisionId;
}

const COHORT = "ca000000-0000-0000-0000-000000000001";
const cohort = (extra = {}) =>
  insert("payroll_cohorts", {
    id: COHORT,
    tenant_id: T,
    organization_id: O1,
    status: "FROZEN",
    frozen_at: "2026-04-01T00:00:00Z",
    ...extra,
  });

const payroll = (extra) =>
  insert("payroll_time_inputs", {
    id: next(),
    tenant_id: T,
    organization_id: O1,
    staff_id: S1,
    cohort_id: COHORT,
    policy_ref: "CALC-1",
    created_by: MGR,
    intent_id: next(),
    request_digest: "d",
    ...extra,
  });

test("#BPA-43 payroll admits a leave decision only while its request still stands on it (cancel-after-approve is refused)", async () => {
  await withMigrated(async (database) => {
    await database.exec(cohort());
    const leaveInput = (source, extra = {}) =>
      payroll({
        source_kind: "LEAVE",
        source_leave_decision_id: source,
        unit: "DAYS",
        quantity: 3,
        ...extra,
      });
    const approved = await decide(database, S1, R1, "APPROVED", 3, 1);
    await database.exec(leaveInput(approved));

    // approved, then cancelled (and refunded): the earlier decision is superseded
    const cancelled = await decide(database, S1, R1, "CANCELLED", 0, 2);
    await refused(database, leaveInput(approved), "23514", /approved, current source/);
    // a cancellation is not payable time either
    await refused(database, leaveInput(cancelled), "23514");

    // the later-decision clause holds on its own: even if the head were put back
    // exactly where the approval left it, a later decision still supersedes it
    await database.exec(
      `UPDATE public.staff_leave_requests SET status = 'approved', version = 2 WHERE id = '${R1}'`,
    );
    await refused(database, leaveInput(approved), "23514");

    // the source must belong to the employee in the row, in the same tenant
    const other = await decide(database, S1, R2, "PARTIAL", 2, 1);
    // (the guard fires before any foreign key is checked)
    await refused(database, leaveInput(other, { staff_id: S2 }), "23514");
    await database.exec(
      `UPDATE public.staff_leave_requests SET status = 'cancelled' WHERE id = '${R2}'`,
    );
    await refused(database, leaveInput(other, { quantity: 2 }), "23514");
    // exactly one admitted input exists
    assert.equal(
      Number(await scalar(database, "SELECT count(*) FROM public.payroll_time_inputs")),
      1,
    );
  });
});

test("#BPA-43 payroll admits only the approved CURRENT timesheet version, in minutes up to a full period", async () => {
  await withMigrated(async (database) => {
    await database.exec(cohort());
    const sheet = next();
    const headSql = insert("timesheets", {
      id: sheet,
      tenant_id: T,
      organization_id: O1,
      staff_id: S1,
      period_start: "2026-03-02",
      period_end: "2026-03-31",
      current_version: 1,
      created_by: MGR,
      intent_id: next(),
      request_digest: "d",
    });
    const version = (v, state, extra = {}) => {
      const id = next();
      return {
        id,
        sql: insert("timesheet_versions", {
          id,
          tenant_id: T,
          organization_id: O1,
          timesheet_id: sheet,
          staff_id: S1,
          subject_user_id: U1,
          version: v,
          state,
          entries: "[]",
          flags: "{}",
          created_by: MGR,
          intent_id: next(),
          request_digest: "d",
          ...extra,
        }),
      };
    };
    const approval = { approved_by: MGR, approved_at: "2026-04-01T09:00:00Z" };
    const draft = version(1, "DRAFT");
    const approved = version(2, "APPROVED", approval);
    // a head is created with its version 1 in one transaction, as the backend does
    await database.exec(`BEGIN; ${headSql}; ${draft.sql}; COMMIT;`);
    await database.exec(approved.sql);
    const COHORT2 = "ca000000-0000-0000-0000-000000000003";
    await database.exec(cohort({ id: COHORT2 }));
    const timesheetInput = (source, quantity = 10560, cohortId = COHORT) =>
      payroll({
        cohort_id: cohortId,
        source_kind: "TIMESHEET",
        source_timesheet_version_id: source,
        unit: "MINUTES",
        quantity,
      });
    // the head still points at the draft: neither an unapproved nor a stale-ahead version
    await refused(database, timesheetInput(draft.id), "23514");
    await refused(database, timesheetInput(approved.id), "23514");
    await database.exec(`UPDATE public.timesheets SET current_version = 2 WHERE id = '${sheet}'`);
    // a normal month (22 x 480 = 10,560 minutes) and a full 62-day period fit the column
    await database.exec(timesheetInput(approved.id, 10560));
    await database.exec(timesheetInput(approved.id, 89280, COHORT2));
    // a correction moves the head on: the approved version is superseded
    const corrected = version(3, "CORRECTED");
    await database.exec(corrected.sql);
    await database.exec(`UPDATE public.timesheets SET current_version = 3 WHERE id = '${sheet}'`);
    await refused(database, timesheetInput(approved.id), "23514");
    // structural: approver and subject differ, approval is exactly the APPROVED state
    await refused(
      database,
      version(4, "APPROVED", { approved_by: U1, approved_at: "2026-04-02T09:00:00Z" }).sql,
      "23514",
    );
    await refused(database, version(5, "APPROVED").sql, "23514");
    await refused(database, version(6, "DRAFT", approval).sql, "23514");
  });
});

test("#BPA-43 payroll admits an input only into a frozen cohort of the same tenant and leaf", async () => {
  await withMigrated(async (database) => {
    const sheet = next();
    const draftId = next();
    const approvedId = next();
    const version = (id, v, state, extra = {}) =>
      insert("timesheet_versions", {
        id,
        tenant_id: T,
        organization_id: O1,
        timesheet_id: sheet,
        staff_id: S1,
        subject_user_id: U1,
        version: v,
        state,
        entries: "[]",
        flags: "{}",
        created_by: MGR,
        intent_id: next(),
        request_digest: "d",
        ...extra,
      });
    await database.exec(
      `BEGIN; ${insert("timesheets", {
        id: sheet,
        tenant_id: T,
        organization_id: O1,
        staff_id: S1,
        period_start: "2026-03-02",
        period_end: "2026-03-31",
        created_by: MGR,
        intent_id: next(),
        request_digest: "d",
      })}; ${version(draftId, 1, "DRAFT")}; COMMIT;`,
    );
    await database.exec(
      version(approvedId, 2, "APPROVED", {
        approved_by: MGR,
        approved_at: "2026-04-02T09:00:00Z",
      }),
    );
    await database.exec(`UPDATE public.timesheets SET current_version = 2 WHERE id = '${sheet}'`);
    const input = (extra = {}) =>
      payroll({
        source_kind: "TIMESHEET",
        source_timesheet_version_id: approvedId,
        unit: "MINUTES",
        quantity: 480,
        ...extra,
      });
    // a fabricated cohort id, no cohort row at all
    await refused(database, input(), "23514", /frozen cohort/);
    // an OPEN cohort of the right leaf is not frozen
    await database.exec(cohort({ status: "OPEN", frozen_at: null }));
    await refused(database, input(), "23514", /frozen cohort/);
    // a frozen cohort of the sibling leaf is not this leaf's cohort
    const other = "ca000000-0000-0000-0000-000000000002";
    await database.exec(
      cohort({ id: other, organization_id: O2, status: "FROZEN", frozen_at: "2026-04-01T00:00:00Z" }),
    );
    await refused(database, input({ cohort_id: other }), "23514", /frozen cohort/);
    // freezing the cohort admits the input
    await database.exec(
      `UPDATE public.payroll_cohorts SET status = 'FROZEN', frozen_at = now() WHERE id = '${COHORT}'`,
    );
    await database.exec(input());
    // one base input per cohort, staff member and source kind: a second base
    // input is refused (it must be an adjustment, adjusts_id set)
    await refused(database, input(), "23505");
  });
});

test("#BPA-43 the manual rollback drops every wl_ function the migration creates", async () => {
  const sql = await readFile(join(migrationsDirectory, MIGRATION), "utf8");
  const created = new Set(
    [...sql.matchAll(/^CREATE OR REPLACE FUNCTION public\.(wl_\w+)\(/gm)].map((m) => m[1]),
  );
  const rollback = sql.slice(sql.indexOf("DROP FUNCTION IF EXISTS"));
  assert.ok(created.size > 0);
  for (const name of created) {
    assert.ok(rollback.includes(`public.${name}(`), `rollback omits ${name}`);
  }
});

test("#BPA-43 a staff transfer is not blocked by the work-and-leave history of the employee", async () => {
  await withMigrated(async (database) => {
    await database.exec(
      insert("employment_term_versions", {
        id: next(),
        tenant_id: T,
        organization_id: O1,
        staff_id: S1,
        version: 1,
        effective_from: "2026-01-01",
        effective_to: "2026-05-31",
        reason: "Hired",
        created_by: MGR,
        intent_id: next(),
        request_digest: "d",
      }),
    );
    await database.exec(
      `UPDATE public.staff SET organization_id = '${O2}' WHERE id = '${S1}'`,
    );
    assert.equal(
      await scalar(
        database,
        `SELECT organization_id FROM public.employment_term_versions WHERE staff_id = '${S1}'`,
      ),
      O1,
    );
    const term2 = (organization_id, tenant_id = T, staff_id = S1) =>
      insert("employment_term_versions", {
        id: next(),
        tenant_id,
        organization_id,
        staff_id,
        version: 2,
        effective_from: "2026-06-01",
        reason: "Transferred",
        created_by: MGR,
        intent_id: next(),
        request_digest: "d",
      });
    // a new row is recorded under the CURRENT leaf, never the old one
    await refused(database, term2(O1), "23514", /current leaf/);
    // and never against a staff row of another tenant
    await refused(database, term2(O1, T2, S2), "23514", /current leaf/);
    await database.exec(term2(O2));
  });
});

test("#BPA-43 a transfer starts a new term sequence at the new leaf (version 1, no collision)", async () => {
  await withMigrated(async (database) => {
    const term = (organization_id, version, extra = {}) =>
      insert("employment_term_versions", {
        id: next(),
        tenant_id: T,
        organization_id,
        staff_id: S1,
        version,
        effective_from: "2026-01-01",
        reason: "Term",
        created_by: MGR,
        intent_id: next(),
        request_digest: "d",
        ...extra,
      });
    await database.exec(term(O1, 1, { effective_to: "2026-05-31" }));
    await database.exec(`UPDATE public.staff SET organization_id = '${O2}' WHERE id = '${S1}'`);
    // the unique key is (tenant, leaf, staff, version): version 1 at O2 is free
    await database.exec(term(O2, 1, { effective_from: "2026-06-01" }));
    assert.equal(
      await scalar(
        database,
        `SELECT count(*) FROM public.employment_term_versions WHERE staff_id = '${S1}' AND version = 1`,
      ),
      2,
    );
    // within one leaf the sequence is still unique
    await refused(database, term(O2, 1, { effective_from: "2027-01-01" }), "23505");
  });
});

test("#BPA-43 the ledger guard sums per (tenant, leaf, staff, type), the key Prisma balance() uses", async () => {
  await withMigrated(async (database) => {
    const entry = (organization_id, entry_type, days) =>
      insert("leave_balance_ledger", {
        id: next(),
        tenant_id: T,
        organization_id,
        staff_id: S1,
        leave_type_ref: "study",
        entry_type,
        days,
        provenance: "MANUAL",
        effective_on: "2026-01-01",
        intent_id: next(),
        created_by: MGR,
      });
    await database.exec(entry(O1, "ADJUSTMENT", 5));
    await database.exec(`UPDATE public.staff SET organization_id = '${O2}' WHERE id = '${S1}'`);
    // school A's 5.00 is not school B's: B starts from zero and may not spend it
    await refused(database, entry(O2, "ADJUSTMENT", -1), "23514", /negative/);
    await database.exec(entry(O2, "ADJUSTMENT", 2));
    await database.exec(entry(O2, "ADJUSTMENT", -2));
    await refused(database, entry(O2, "ADJUSTMENT", -1), "23514", /negative/);
    // and A's own balance is judged on A's rows only
    await database.exec(entry(O1, "ADJUSTMENT", -5));
    await refused(database, entry(O1, "ADJUSTMENT", -1), "23514", /negative/);
  });
});

test("#BPA-43 client roles are denied every HR table, legacy leave tables included; service_role is not", async () => {
  // before: ANY member of a tenant can read every request (reason included) and
  // approve one through the REST roles
  const before = await legacyDatabase();
  try {
    await before.exec(`SET app.tenant = '${T}'`);
    await before.exec("SET ROLE authenticated");
    const reasons = (await before.query("SELECT reason FROM public.staff_leave_requests")).rows;
    assert.deepEqual(reasons.map((r) => r.reason).sort(), ["Errand", "Funeral of my mother"]);
    await before.exec(`UPDATE public.staff_leave_requests SET status = 'approved' WHERE id = '${R1}'`);
    await before.exec("RESET ROLE");
    assert.equal(
      await scalar(before, `SELECT status FROM public.staff_leave_requests WHERE id = '${R1}'`),
      "approved",
    );
  } finally {
    await before.close();
  }

  await withMigrated(async (database) => {
    for (const table of [...NEW_TABLES, ...LEGACY_TABLES]) {
      const state = (
        await database.query(
          `SELECT c.relrowsecurity AS rls,
                  (SELECT count(*) FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename = '${table}')::int AS policies
             FROM pg_class c WHERE c.oid = 'public.${table}'::regclass`,
        )
      ).rows[0];
      assert.equal(state.rls, true, `${table}: RLS enabled`);
      // exactly one policy: the deny; the legacy tenant-wide ones are gone
      assert.equal(state.policies, 1, `${table}: only the deny policy remains`);
      for (const role of ["anon", "authenticated"]) {
        for (const privilege of ["SELECT", "INSERT", "UPDATE", "DELETE"]) {
          assert.equal(
            await scalar(database, `SELECT has_table_privilege('${role}', 'public.${table}', '${privilege}')`),
            false,
            `${role} ${privilege} on ${table}`,
          );
        }
      }
      assert.equal(
        await scalar(database, `SELECT has_table_privilege('service_role', 'public.${table}', 'SELECT')`),
        true,
        `service_role keeps ${table}`,
      );
    }
    const policy = (
      await database.query(
        `SELECT policyname, qual, with_check FROM pg_policies WHERE tablename = 'staff_leave_requests'`,
      )
    ).rows;
    assert.deepEqual(policy.map((p) => [p.policyname, p.qual, p.with_check]), [
      ["staff_leave_requests_no_client_access", "false", "false"],
    ]);

    // behaviour: a tenant member can neither read the reason nor approve a request
    await database.exec(`SET app.tenant = '${T}'`);
    await database.exec("SET ROLE authenticated");
    await refused(database, "SELECT reason FROM public.staff_leave_requests", "42501");
    await refused(database, "SELECT * FROM public.staff_leave_balances", "42501");
    await refused(
      database,
      `UPDATE public.staff_leave_requests SET status = 'approved', decided_days = 99 WHERE id = '${R1}'`,
      "42501",
    );
    await refused(database, "SELECT * FROM public.leave_evidence", "42501");
    await database.exec("RESET ROLE");
    // the service role (NestJS) still reads them
    await database.exec("SET ROLE service_role");
    assert.equal(Number(await scalar(database, "SELECT count(*) FROM public.staff_leave_requests")), 2);
    await database.exec("RESET ROLE");
  });
});

test("#BPA-43 a typed reference is never a link: schemes, protocol-relative, padded and control values are refused", async () => {
  await withMigrated(async (database) => {
    const accepts = [
      "PAPER-044",
      "HR/2026/044",
      "Formulaire n° 12 #A",
      "Contrat-Éducation_2026.v2",
      "044",
    ];
    const refuses = [
      "https://files.example/cert.pdf",
      "ftp://share/form.pdf",
      "data:text/html,<script>1</script>",
      "javascript:alert(1)",
      "JavaScript:alert(1)",
      "mailto:hr@example.org",
      "tel:+254700000000",
      "//evil.example/form.pdf",
      " javascript:alert(1)",
      "PAPER-044 ",
      "PAPER\u0001044",
      "",
    ];
    for (const value of accepts) {
      assert.equal(
        await scalar(database, `SELECT public.wl_is_reference(${literal(value)})`),
        true,
        value,
      );
    }
    for (const value of refuses) {
      assert.equal(
        await scalar(database, `SELECT public.wl_is_reference(${literal(value)})`),
        false,
        JSON.stringify(value),
      );
    }
    assert.equal(await scalar(database, "SELECT public.wl_is_reference(NULL)"), false);

    const evidence = (ref) =>
      insert("leave_evidence", {
        id: next(),
        tenant_id: T,
        organization_id: O1,
        leave_request_id: R1,
        staff_id: S1,
        category: "BEREAVEMENT",
        evidence_ref: ref,
        recorded_by: U1,
      });
    await refused(database, evidence("data:text/html,<script>1</script>"), "23514");
    await refused(database, evidence("//evil.example/x"), "23514");
    await database.exec(evidence("PAPER-044"));
    // the other typed-reference columns carry the same rule
    await refused(
      database,
      insert("manual_emergency_leave_records", {
        tenant_id: T,
        organization_id: O1,
        staff_id: S1,
        leave_type_ref: "annual",
        start_date: "2026-08-03",
        end_date: "2026-08-04",
        paper_ref: "javascript:alert(1)",
        recorded_by: MGR,
        intent_id: next(),
        request_digest: "d",
      }),
      "23514",
    );
    await refused(database, term(1, "2026-01-01", null, { notice_ref: "data:text/plain,x" }).sql, "23514");
    await refused(database, term(1, "2026-01-01", null, { compensation_ref: "//cdn.example/offer" }).sql, "23514");
    await database.exec(term(1, "2026-01-01", null, { compensation_ref: "COMP-7", notice_ref: "NOTICE-1" }).sql);
  });
});

test("#BPA-43 a schedule is published once with its intent; only its end date may close afterwards", async () => {
  await withMigrated(async (database) => {
    const draft = next();
    const schedule = (id, extra = {}) =>
      insert("work_schedule_versions", {
        id,
        tenant_id: T,
        organization_id: O1,
        staff_id: S1,
        version: 1,
        effective_from: "2026-03-02",
        shifts: "[]",
        created_by: MGR,
        intent_id: next(),
        request_digest: "d",
        ...extra,
      });
    await database.exec(schedule(draft));
    const publish = (extra = {}) => `
      UPDATE public.work_schedule_versions SET
        status = 'PUBLISHED', notice_ref = 'NOTICE-1', notice_recorded_at = now(),
        published_by = '${MGR}', published_at = now()
        ${extra.intent ? `, publish_intent_id = '${extra.intent}', publish_digest = 'p'` : ""}
       WHERE id = '${draft}'`;
    // a published schedule must carry the intent that published it (CHECK)
    await refused(database, publish(), "23514");
    const intent = next();
    await database.exec(publish({ intent }));
    // the retry key is immutable and unique per tenant
    await refused(
      database,
      `UPDATE public.work_schedule_versions SET publish_intent_id = '${next()}' WHERE id = '${draft}'`,
      "23000",
    );
    await refused(
      database,
      `UPDATE public.work_schedule_versions SET shifts = '[{"weekday":1}]' WHERE id = '${draft}'`,
      "23000",
      /append-only/,
    );
    await database.exec(
      `UPDATE public.work_schedule_versions SET effective_to = '2026-12-31' WHERE id = '${draft}'`,
    );
    const second = next();
    await database.exec(
      schedule(second, { staff_id: S2, version: 1, effective_from: "2026-03-02" }),
    );
    await refused(
      database,
      `UPDATE public.work_schedule_versions SET status = 'PUBLISHED', notice_ref = 'N', notice_recorded_at = now(),
         published_by = '${MGR}', published_at = now(), publish_intent_id = '${intent}', publish_digest = 'p'
       WHERE id = '${second}'`,
      "23505",
    );
    // published schedules of one employee may not overlap (EXCLUDE)
    const overlap = next();
    await database.exec(
      schedule(overlap, { version: 2, effective_from: "2026-06-01" }),
    );
    await refused(
      database,
      `UPDATE public.work_schedule_versions SET status = 'PUBLISHED', notice_ref = 'N', notice_recorded_at = now(),
         published_by = '${MGR}', published_at = now(), publish_intent_id = '${next()}', publish_digest = 'p'
       WHERE id = '${overlap}'`,
      "23P01",
    );
  });
});

test("#BPA-43 assessments and ledger entries cannot be tied to pay, discipline or a second self-approval", async () => {
  await withMigrated(async (database) => {
    // no performance table has a foreign key into pay, promotion, discipline or termination
    const foreign = (
      await database.query(`
        SELECT conrelid::regclass::text AS from_table, confrelid::regclass::text AS to_table
          FROM pg_constraint
         WHERE contype = 'f'
           AND conrelid::regclass::text LIKE 'public.performance_%'
      `)
    ).rows;
    for (const fk of foreign) {
      assert.match(
        fk.to_table,
        /^(public\.)?(performance_|tenants|staff|organizations)/,
        `${fk.from_table} -> ${fk.to_table}`,
      );
    }
    const criteria = next();
    await database.exec(
      insert("performance_criteria_versions", {
        id: criteria,
        tenant_id: T,
        organization_id: O1,
        version: 1,
        effective_from: "2026-01-01",
        criteria: '[{"code":"C1","label":"Planning"}]',
        published_by: MGR,
        intent_id: next(),
        request_digest: "d",
      }),
    );
    // health data can never be a permitted source, whatever a criterion lists
    await refused(
      database,
      insert("performance_criteria_versions", {
        tenant_id: T,
        organization_id: O1,
        version: 2,
        effective_from: "2026-02-01",
        criteria: '[{"code":"C1","label":"Planning"}]',
        permitted_sources: "{HEALTH}",
        published_by: MGR,
        intent_id: next(),
        request_digest: "d",
      }),
      "23514",
    );
    const head = next();
    const headSql = insert("performance_assessments", {
      id: head,
      tenant_id: T,
      organization_id: O1,
      staff_id: S1,
      subject_user_id: U1,
    });
    const assessed = (assessor) =>
      insert("performance_assessment_versions", {
        id: next(),
        tenant_id: T,
        organization_id: O1,
        assessment_id: head,
        staff_id: S1,
        subject_user_id: U1,
        version: 1,
        criteria_version_id: criteria,
        assessor_user_id: assessor,
        purpose: "PERFORMANCE_REVIEW",
        ratings: '{"C1":3}',
        reasons: "Three lesson observations",
        conflict_check: '{"passed":true}',
        intent_id: next(),
        request_digest: "d",
      });
    // the assessor is never the subject
    await refused(database, assessed(U1), "23514");
    // a head with no version row is refused at commit; with its version 1 it is accepted
    await refused(database, headSql, "23000");
    await database.exec(`BEGIN; ${headSql}; ${assessed(MGR)}; COMMIT;`);
    await refused(
      database,
      `UPDATE public.performance_assessment_versions SET reasons = 'rewritten' WHERE assessment_id = '${head}'`,
      "23000",
    );
  });
});

test("#BPA-43 no unapproved probation default: after the contract step a writer must state the employment status", async () => {
  await withMigrated(async (database) => {
    const column = () =>
      database
        .query(
          `SELECT column_default, is_nullable FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'staff' AND column_name = 'employment_status'`,
        )
        .then((r) => r.rows[0]);
    // the expand step leaves the legacy default alone (a silent probation)
    assert.match((await column()).column_default, /probation/);
    await database.exec(
      `INSERT INTO public.staff (id, tenant_id, organization_id, user_id)
       VALUES ('${next()}', '${T}', '${O1}', '${next()}')`,
    );
    assert.equal(
      await scalar(
        database,
        `SELECT employment_status FROM public.staff WHERE id NOT IN ('${S1}', '${S2}')`,
      ),
      "probation",
    );

    await database.exec(
      await readFile(join(migrationsDirectory, FOLLOW_UP), "utf8"),
    );
    assert.deepEqual(await column(), { column_default: null, is_nullable: "NO" });
    // an insert that says nothing is refused (NOT NULL); naming a status works
    await refused(
      database,
      `INSERT INTO public.staff (id, tenant_id, organization_id, user_id)
       VALUES ('${next()}', '${T}', '${O1}', '${next()}')`,
      "23502",
    );
    await database.exec(
      `INSERT INTO public.staff (id, tenant_id, organization_id, user_id, employment_status)
       VALUES ('${next()}', '${T}', '${O1}', '${next()}', 'active')`,
    );
    // existing rows keep what they had; applying it twice is harmless
    assert.equal(
      await scalar(database, `SELECT employment_status FROM public.staff WHERE id = '${S1}'`),
      "probation",
    );
    await database.exec(
      await readFile(join(migrationsDirectory, FOLLOW_UP), "utf8"),
    );
  });
});

test("#BPA-43 a child row is pinned to its parent's tenant: no id-only foreign key, and a cross-tenant attach is refused", async () => {
  await withMigrated(async (database) => {
    // every foreign key of a new table is composite, except the one to tenants
    const idOnly = (
      await database.query(`
        SELECT conname FROM pg_constraint
         WHERE contype = 'f'
           AND conrelid::regclass::text = ANY (ARRAY[${NEW_TABLES.map((t) => `'${t}'`).join(", ")}])
           AND confrelid::regclass::text <> 'tenants'
           AND array_length(conkey, 1) < 2
      `)
    ).rows;
    assert.deepEqual(idOnly, []);

    const OT = "a3a3a3a3-0000-0000-0000-000000000003";
    const ST = "51000000-0000-0000-0000-0000000000f1";
    await database.exec(`
      INSERT INTO public.organizations (id, tenant_id) VALUES ('${OT}', '${T2}');
      INSERT INTO public.staff (id, tenant_id, organization_id, user_id, employment_status)
        VALUES ('${ST}', '${T2}', '${OT}', '${next()}', 'active');
    `);
    const head = next();
    await createAssessmentWithVersionOne(database, head);
    const response = (tenant, org, staff) =>
      insert("performance_responses", {
        tenant_id: tenant,
        organization_id: org,
        assessment_id: head,
        assessment_version: 1,
        staff_id: staff,
        kind: "RESPONSE",
        body: "My view",
        created_by: U1,
        intent_id: next(),
        request_digest: "d",
      });
    // another tenant's own (valid) staff row still cannot hang a row on this parent
    await refused(database, response(T2, OT, ST), "23503");
    await database.exec(response(T, O1, S1));

    // the same holds for a leave request of another tenant
    await refused(
      database,
      insert("leave_evidence", {
        tenant_id: T2,
        organization_id: OT,
        leave_request_id: R1,
        staff_id: ST,
        category: "OTHER",
        evidence_ref: "ref-1",
        recorded_by: MGR,
      }),
      "23503",
    );
  });
});

test("#BPA-43 an observation has at most one correction: a competing replacement is refused by the database", async () => {
  await withMigrated(async (database) => {
    const sql = await readFile(join(migrationsDirectory, SINGLE_CORRECTION), "utf8");
    await database.exec(sql);
    const manual = (extra) =>
      insert(
        "time_observations",
        base({
          source: "MANUAL",
          observed_at: "2026-03-09T08:00:00Z",
          uncertainty_seconds: 0,
          state: "ACCEPTED",
          entered_by: MGR,
          ...extra,
        }),
      );
    const original = next();
    await database.exec(manual({ id: original }));
    await database.exec(manual({ corrects_id: original }));
    await refused(database, manual({ corrects_id: original }), "23505");
    // applying it twice is harmless, and plain observations are unaffected
    await database.exec(sql);
    await database.exec(manual({}));
    await database.exec(manual({}));
  });
});

test("#BPA-43 integrity walls: days agree with the decision, one entry per version and type, one payroll source once", async () => {
  await withMigrated(async (database) => {
    const sql = await readFile(join(migrationsDirectory, INTEGRITY), "utf8");
    await database.exec(sql);
    await database.exec(sql); // applying it twice is harmless

    // a grant of zero days, or a rejection that grants days, is refused
    const snapshot = await scalar(
      database,
      `SELECT id FROM public.leave_request_versions WHERE leave_request_id = '${R1}' AND version = 1`,
    );
    const decision = (decision, approved_days, extra = {}) =>
      insert("leave_decisions", {
        id: next(),
        tenant_id: T,
        organization_id: O1,
        leave_request_id: R1,
        leave_request_version_id: snapshot,
        staff_id: S1,
        decision,
        approved_days,
        requested_by_user_id: U1,
        decided_by: MGR,
        intent_id: next(),
        request_digest: "d",
        ...extra,
      });
    await refused(database, decision("APPROVED", 0), "23514");
    await refused(database, decision("PARTIAL", 0), "23514");
    await refused(database, decision("REJECTED", 2), "23514");
    await database.exec(decision("APPROVED", 3));

    // one ledger entry of each type per request version, whatever the intent
    const entry = (entry_type, days) =>
      insert("leave_balance_ledger", {
        id: next(),
        tenant_id: T,
        organization_id: O1,
        staff_id: S1,
        leave_type_ref: "annual",
        entry_type,
        days,
        provenance: "MANUAL",
        effective_on: "2026-01-01",
        intent_id: next(),
        created_by: MGR,
        ...(entry_type === "DEBIT" || entry_type === "REFUND"
          ? { leave_request_version_id: snapshot }
          : {}),
      });
    await database.exec(entry("ACCRUAL", 10));
    await database.exec(entry("ACCRUAL", 10)); // intent-less entries are unaffected
    await database.exec(entry("DEBIT", -1));
    await refused(database, entry("DEBIT", -1), "23505");
    await database.exec(entry("REFUND", 1));
    await refused(database, entry("REFUND", 1), "23505");
  });
});

test("#BPA-43 one payroll source enters payroll once, never into two cohorts", async () => {
  await withMigrated(async (database) => {
    await database.exec(await readFile(join(migrationsDirectory, INTEGRITY), "utf8"));
    const SECOND = "ca000000-0000-0000-0000-000000000002";
    await database.exec(cohort());
    await database.exec(cohort({ id: SECOND }));
    const approved = await decide(database, S1, R1, "APPROVED", 3, 1);
    const leaveInput = (cohort_id) =>
      payroll({
        cohort_id,
        source_kind: "LEAVE",
        source_leave_decision_id: approved,
        unit: "DAYS",
        quantity: 3,
      });
    await database.exec(leaveInput(COHORT));
    await refused(database, leaveInput(SECOND), "23505");
    assert.equal(
      Number(await scalar(database, "SELECT count(*) FROM public.payroll_time_inputs")),
      1,
    );
  });
});

test("#BPA-43 a child is pinned to its parent's leaf and employee, not only its tenant", async () => {
  await withMigrated(async (database) => {
    const request = next();
    await database.exec(
      insert("staff_leave_requests", {
        id: request,
        tenant_id: T,
        staff_id: S1,
        organization_id: O1,
        leave_type: "annual",
        start_date: "2026-07-01",
        end_date: "2026-07-02",
        total_days: 2,
        reason: "Rest",
        status: "pending",
        intent_id: next(),
        request_digest: "d",
      }),
    );
    const version = (extra = {}) =>
      insert("leave_request_versions", {
        ...base(),
        leave_request_id: request,
        version: 1,
        state: "pending",
        leave_type_ref: "annual",
        start_date: "2026-07-01",
        end_date: "2026-07-02",
        requested_days: 2,
        created_by: U1,
        ...extra,
      });
    // same tenant, but another employee / another leaf than the request's
    await refused(database, version({ staff_id: S2 }), "23503");
    await refused(database, version({ organization_id: O2 }), "23503");
    await database.exec(version());
  });
});

test("#BPA-43 a mutable head moves only forward by one onto an existing version, and is never deleted", async () => {
  await withMigrated(async (database) => {
    const sheet = next();
    const sheetHead = (extra = {}) =>
      insert("timesheets", {
        id: sheet,
        tenant_id: T,
        organization_id: O1,
        staff_id: S1,
        period_start: "2026-03-02",
        period_end: "2026-03-31",
        current_version: 1,
        created_by: MGR,
        intent_id: next(),
        request_digest: "d",
        ...extra,
      });
    const sheetVersion = (v) =>
      insert("timesheet_versions", {
        tenant_id: T,
        organization_id: O1,
        timesheet_id: sheet,
        staff_id: S1,
        subject_user_id: U1,
        version: v,
        state: "DRAFT",
        entries: "[]",
        flags: "{}",
        created_by: MGR,
        intent_id: next(),
        request_digest: "d",
      });
    // a new head naming a version that does not exist is refused at commit
    await refused(database, sheetHead({ current_version: 7 }), "23000");
    await refused(database, sheetHead(), "23000");
    await database.exec(`BEGIN; ${sheetHead()}; ${sheetVersion(1)}; COMMIT;`);
    await refused(database, `UPDATE public.timesheets SET current_version = 3 WHERE id = '${sheet}'`, "23000");
    await refused(database, `UPDATE public.timesheets SET current_version = 2 WHERE id = '${sheet}'`, "23000");
    await refused(database, `UPDATE public.timesheets SET staff_id = '${S2}' WHERE id = '${sheet}'`, "23000");
    await refused(database, `DELETE FROM public.timesheets WHERE id = '${sheet}'`, "23000");
    // the version may be written after the head moves, inside one transaction
    await database.exec(
      `BEGIN; UPDATE public.timesheets SET current_version = 2 WHERE id = '${sheet}'; ${sheetVersion(2)}; COMMIT;`,
    );
    assert.equal(await scalar(database, `SELECT current_version FROM public.timesheets WHERE id = '${sheet}'`), 2);

    const head = next();
    await createAssessmentWithVersionOne(database, head);
    // a new head naming a version that does not exist is refused at commit
    await refused(
      database,
      insert("performance_assessments", {
        id: next(),
        tenant_id: T,
        organization_id: O1,
        staff_id: S1,
        subject_user_id: U1,
        current_version: 7,
      }),
      "23000",
    );
    await refused(database, `UPDATE public.performance_assessments SET current_version = 5 WHERE id = '${head}'`, "23000");
    await refused(database, `DELETE FROM public.performance_assessments WHERE id = '${head}'`, "23000");
    await refused(database, `UPDATE public.performance_assessments SET current_version = 2 WHERE id = '${head}'`, "23000");
  });
});

test("#BPA-43 a transfer keys timesheets, schedule versions and their no-overlap on the leaf (ADR-006 AC-008)", async () => {
  await withMigrated(async (database) => {
    // one implicit transaction: the deferred head check needs its version 1
    const sheet = (organization_id) => {
      const id = next();
      return `${insert("timesheets", {
        id,
        tenant_id: T,
        organization_id,
        staff_id: S1,
        period_start: "2026-03-02",
        period_end: "2026-03-31",
        current_version: 1,
        created_by: MGR,
        intent_id: next(),
        request_digest: "d",
      })}; ${insert("timesheet_versions", {
        id: next(),
        tenant_id: T,
        organization_id,
        timesheet_id: id,
        staff_id: S1,
        subject_user_id: U1,
        version: 1,
        state: "DRAFT",
        entries: "[]",
        flags: "{}",
        created_by: MGR,
        intent_id: next(),
        request_digest: "d",
      })}`;
    };
    const schedule = (organization_id, version, extra = {}) =>
      insert("work_schedule_versions", {
        id: next(),
        tenant_id: T,
        organization_id,
        staff_id: S1,
        version,
        status: "PUBLISHED",
        effective_from: "2026-03-02",
        shifts: "[]",
        notice_ref: "NOTICE-1",
        notice_recorded_at: "2026-03-01T00:00:00Z",
        published_by: MGR,
        published_at: "2026-03-01T00:00:00Z",
        publish_intent_id: next(),
        publish_digest: "p",
        created_by: MGR,
        intent_id: next(),
        request_digest: "d",
        ...extra,
      });
    await database.exec(sheet(O1));
    await database.exec(schedule(O1, 1));
    await database.exec(
      `UPDATE public.staff SET organization_id = '${O2}' WHERE id = '${S1}'`,
    );
    // school A's rows never occupy school B's slot: same period, same version
    // number and overlapping dates are all free at the new leaf
    await database.exec(sheet(O2));
    await database.exec(schedule(O2, 1));
    // within the new leaf every one of those keys still holds
    await refused(database, sheet(O2), "23505");
    await refused(database, schedule(O2, 1), "23505");
    await refused(database, schedule(O2, 2), "23P01", /no_overlap|conflicting key/i);
  });
});

const applyWalls = async (database) => {
  await database.exec(await readFile(join(migrationsDirectory, INTEGRITY), "utf8"));
  const sql = await readFile(join(migrationsDirectory, WALLS), "utf8");
  await database.exec(sql);
  await database.exec(sql); // applying it twice is harmless
};

test("#BPA-43 a payroll adjustment names an input of the same employee, cohort and kind, and a source enters once", async () => {
  await withMigrated(async (database) => {
    await applyWalls(database);
    const SECOND = "ca000000-0000-0000-0000-000000000002";
    await database.exec(cohort());
    await database.exec(cohort({ id: SECOND }));
    const first = await decide(database, S1, R1, "APPROVED", 3, 1);
    const second = await decide(database, S1, R2, "APPROVED", 2, 1);
    const leaveInput = (source, quantity, extra = {}) =>
      payroll({
        source_kind: "LEAVE",
        source_leave_decision_id: source,
        unit: "DAYS",
        quantity,
        ...extra,
      });
    const baseId = next();
    await database.exec(leaveInput(first, 3, { id: baseId }));

    // an adjustment in ANOTHER cohort cannot name that input
    await refused(
      database,
      leaveInput(second, 2, { cohort_id: SECOND, adjusts_id: baseId }),
      "23503",
    );
    // an adjustment cannot re-admit the very source the input already holds
    await refused(
      database,
      leaveInput(first, 3, { adjusts_id: baseId }),
      "23505",
    );
    // an unknown input cannot be adjusted
    await refused(database, leaveInput(second, 2, { adjusts_id: next() }), "23503");
    // the same-cohort adjustment from a different, current source is admitted
    await database.exec(leaveInput(second, 2, { adjusts_id: baseId }));
    assert.equal(
      Number(await scalar(database, "SELECT count(*) FROM public.payroll_time_inputs")),
      2,
    );
  });
});

test("#BPA-43 after a transfer a request, its evidence and a non-request ledger entry are refused under the old leaf", async () => {
  await withMigrated(async (database) => {
    await applyWalls(database);
    await database.exec(`UPDATE public.staff SET organization_id = '${O2}' WHERE id = '${S1}'`);
    const request = (organization_id) =>
      insert("staff_leave_requests", {
        id: next(),
        tenant_id: T,
        staff_id: S1,
        organization_id,
        leave_type: "annual",
        start_date: "2026-07-01",
        end_date: "2026-07-02",
        total_days: 2,
        reason: "Rest",
        status: "pending",
        intent_id: next(),
        request_digest: "d",
      });
    await refused(database, request(O1), "23514", /current leaf/);
    await database.exec(request(O2));

    const accrual = (organization_id) =>
      insert("leave_balance_ledger", {
        id: next(),
        tenant_id: T,
        organization_id,
        staff_id: S1,
        leave_type_ref: "annual",
        entry_type: "ACCRUAL",
        days: 5,
        provenance: "MANUAL",
        effective_on: "2026-01-01",
        intent_id: next(),
        created_by: MGR,
      });
    await refused(database, accrual(O1), "23514", /current leaf/);
    await database.exec(accrual(O2));

    // a refund of a debit made before the transfer still lands on the old leaf
    const snapshot = await scalar(
      database,
      `SELECT id FROM public.leave_request_versions WHERE leave_request_id = '${R1}' AND version = 1`,
    );
    await database.exec(
      insert("leave_balance_ledger", {
        id: next(),
        tenant_id: T,
        organization_id: O1,
        staff_id: S1,
        leave_type_ref: "annual",
        entry_type: "REFUND",
        days: 1,
        provenance: "MANUAL",
        leave_request_version_id: snapshot,
        effective_on: "2026-01-01",
        intent_id: next(),
        created_by: MGR,
      }),
    );

    // evidence on a request recorded under the old leaf is not accepted now
    await refused(
      database,
      insert("leave_evidence", {
        id: next(),
        tenant_id: T,
        organization_id: O1,
        leave_request_id: R1,
        staff_id: S1,
        category: "HEALTH",
        evidence_ref: "doc:clinic-1",
        recorded_by: MGR,
      }),
      "23514",
      /current leaf/,
    );
  });
});

test("#BPA-43 a ledger debit carries its request's leave type; a decision's days agree with the days asked", async () => {
  await withMigrated(async (database) => {
    await applyWalls(database);
    const snapshot = await scalar(
      database,
      `SELECT id FROM public.leave_request_versions WHERE leave_request_id = '${R1}' AND version = 1`,
    );
    const entry = (leave_type_ref) =>
      insert("leave_balance_ledger", {
        id: next(),
        tenant_id: T,
        organization_id: O1,
        staff_id: S1,
        leave_type_ref,
        entry_type: "REFUND",
        days: 1,
        provenance: "MANUAL",
        leave_request_version_id: snapshot,
        effective_on: "2026-01-01",
        intent_id: next(),
        created_by: MGR,
      });
    await refused(database, entry("sick"), "23514", /leave type/);
    await database.exec(entry("annual"));

    const decision = (decision, approved_days) =>
      insert("leave_decisions", {
        id: next(),
        tenant_id: T,
        organization_id: O1,
        leave_request_id: R1,
        leave_request_version_id: snapshot,
        staff_id: S1,
        decision,
        approved_days,
        requested_by_user_id: U1,
        decided_by: MGR,
        intent_id: next(),
        request_digest: "d",
      });
    // R1 asked for 3 days: APPROVED grants all, PARTIAL strictly fewer
    await refused(database, decision("APPROVED", 2), "23514", /days requested/);
    await refused(database, decision("PARTIAL", 3), "23514", /days requested/);
    await database.exec(decision("PARTIAL", 2));
  });
});

test("#BPA-43 a payroll cohort changes only by freezing once", async () => {
  await withMigrated(async (database) => {
    await applyWalls(database);
    await database.exec(cohort({ status: "OPEN", frozen_at: null }));
    await refused(
      database,
      `UPDATE public.payroll_cohorts SET organization_id = '${O2}' WHERE id = '${COHORT}'`,
      "23000",
    );
    await database.exec(
      `UPDATE public.payroll_cohorts SET status = 'FROZEN', frozen_at = now() WHERE id = '${COHORT}'`,
    );
    await refused(
      database,
      `UPDATE public.payroll_cohorts SET status = 'OPEN', frozen_at = NULL WHERE id = '${COHORT}'`,
      "23000",
    );
  });
});

test("#BPA-43 the round-44 walls migration documents a rollback for every wl_ function it creates", async () => {
  const sql = await readFile(join(migrationsDirectory, WALLS), "utf8");
  const created = [...sql.matchAll(/^CREATE OR REPLACE FUNCTION public\.(wl_\w+)\(/gm)].map((m) => m[1]);
  assert.ok(created.length > 0);
  for (const name of created) {
    assert.ok(sql.includes(`--   DROP FUNCTION IF EXISTS public.${name}();`), `rollback omits ${name}`);
  }
});

test("#BPA-43 a draft schedule cannot be published once the employee has left its leaf", async () => {
  await withMigrated(async (database) => {
    await applyWalls(database);
    const draft = next();
    await database.exec(
      insert("work_schedule_versions", {
        id: draft,
        tenant_id: T,
        organization_id: O1,
        staff_id: S1,
        version: 1,
        effective_from: "2026-03-02",
        shifts: "[]",
        created_by: MGR,
        intent_id: next(),
        request_digest: "d",
      }),
    );
    const publish = `
      UPDATE public.work_schedule_versions SET
        status = 'PUBLISHED', notice_ref = 'NOTICE-1', notice_recorded_at = now(),
        published_by = '${MGR}', published_at = now(),
        publish_intent_id = '${next()}', publish_digest = 'p'
       WHERE id = '${draft}'`;
    await database.exec(`UPDATE public.staff SET organization_id = '${O2}' WHERE id = '${S1}'`);
    await refused(database, publish, "23514", /current leaf/);
    assert.equal(
      await scalar(database, `SELECT status FROM public.work_schedule_versions WHERE id = '${draft}'`),
      "DRAFT",
    );
    await database.exec(`UPDATE public.staff SET organization_id = '${O1}' WHERE id = '${S1}'`);
    await database.exec(publish);
  });
});

const applyScopeFks = async (database) => {
  await applyWalls(database);
  const sql = await readFile(join(migrationsDirectory, SCOPE_FKS), "utf8");
  await database.exec(sql);
  await database.exec(sql); // applying it twice is harmless
};

test("#BPA-43 a term version names a prior, corrected or superseded version of the same employee and leaf only", async () => {
  await withMigrated(async (database) => {
    await applyScopeFks(database);
    const first = term(1, "2026-01-01", "2026-03-31");
    await database.exec(first.sql);
    // another employee of the same leaf and tenant
    await refused(
      database,
      term(1, "2026-01-01", "2026-03-31", { staff_id: S2, prior_version_id: first.id }).sql,
      "23503",
    );
    await refused(
      database,
      term(1, "2026-01-01", "2026-03-31", { staff_id: S2, corrects_version_id: first.id }).sql,
      "23503",
    );
    // the same employee after a transfer: the new leaf starts its own sequence
    await database.exec(`UPDATE public.staff SET organization_id = '${O2}' WHERE id = '${S1}'`);
    await refused(
      database,
      term(2, "2026-04-01", null, { organization_id: O2, prior_version_id: first.id }).sql,
      "23503",
    );
    await database.exec(term(1, "2026-04-01", null, { organization_id: O2 }).sql);
    await database.exec(`UPDATE public.staff SET organization_id = '${O1}' WHERE id = '${S1}'`);
    // the same employee and leaf is accepted
    await database.exec(term(2, "2026-04-01", null, { prior_version_id: first.id }).sql);
  });
});

test("#BPA-43 a leave decision names a version of its own request, never another request's", async () => {
  await withMigrated(async (database) => {
    await applyScopeFks(database);
    const versionOf = (request) =>
      scalar(
        database,
        `SELECT id FROM public.leave_request_versions WHERE leave_request_id = '${request}' AND version = 1`,
      );
    const decision = (request, version) =>
      insert("leave_decisions", {
        id: next(),
        tenant_id: T,
        organization_id: O1,
        leave_request_id: request,
        leave_request_version_id: version,
        staff_id: S1,
        decision: "REJECTED",
        approved_days: 0,
        requested_by_user_id: U1,
        decided_by: MGR,
        intent_id: next(),
        request_digest: "d",
      });
    const v1 = await versionOf(R1);
    const v2 = await versionOf(R2);
    assert.ok(v1 && v2 && v1 !== v2);
    await refused(database, decision(R2, v1), "23503");
    await database.exec(decision(R1, v1));
  });
});

test("#BPA-43 the round-45 scope-FK migration documents its rollback and keeps one key per reference", async () => {
  const sql = await readFile(join(migrationsDirectory, SCOPE_FKS), "utf8");
  assert.match(sql, /^-- Rollback \(reversible/m);
  const repinned = [...sql.matchAll(/wl_repin_fk\('public\.\w+', '(\w+)'/g)].map((m) => m[1]);
  assert.equal(new Set(repinned).size, repinned.length);
  assert.equal(repinned.length, 9);
});
