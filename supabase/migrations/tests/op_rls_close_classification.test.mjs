import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// op-rls (2026-11-18). Applies 20261118160000_op_rls_close_classification.sql
// and the rewritten 20261110124440_40_ux_evidence_records.sql to in-process
// PGlite and proves: tenant tables that had no policy now deny anon and
// authenticated; transition_records school SELECT also requires the caller's
// tenant; every closed-class table has RLS and no anon/authenticated/PUBLIC
// privilege; ux_evidence_records creates no custom role.
const here = dirname(fileURLToPath(import.meta.url));
const migration = join(here, '..', '20261118160000_op_rls_close_classification.sql');
const uxMigration = join(here, '..', '20261110124440_40_ux_evidence_records.sql');

const CLASSED = ["audit_integrity_leases", "auth_abuse_budgets", "auth_ceremonies", "auth_ceremony_effects", "auth_ceremony_events", "auth_mfa_elevations", "bff_ceremony_attempts", "bff_ceremony_failures", "bff_ceremony_links", "commercial_offers", "control_plane_audit_facts", "country_profile_catalogue_events", "country_profile_versions", "diagnostics_profiles", "entitlement_operation_maps", "exchange_connections", "exchange_schema_versions", "institution_schema_variants", "job_retention_policies", "job_schedule_policies", "job_schedule_runs", "lms_measurement_evidence", "locale_admissions", "manifest_transitions", "mfa_factor_bindings", "operation_evidence_links", "operational_signal_drops", "operational_signal_events", "performance_budgets", "platform_audit_log", "platform_grant_revocations", "privacy_incident_access_grants", "privacy_incident_events", "privacy_incidents", "profile_cells", "provider_operation_contracts", "release_activations", "release_labels", "release_manifests", "release_profile_operation_admission", "release_receipts", "signal_inventories", "ux_evidence_records", "webhook_event_types", "webhook_retention_policies"];
const TENANT_TABLES = ["institution_message_consents", "institution_outcome_approvals", "institution_source_claims", "institution_thank_you_messages", "organizations_type_backup_20261117"];
const T1 = '10000000-0000-0000-0000-0000000000a1';
const T2 = '10000000-0000-0000-0000-0000000000a2';
const ORG = '20000000-0000-0000-0000-0000000000b1';

const open = [];
after(async () => { for (const db of open) await db.close(); });

async function setup() {
  const db = new PGlite();
  open.push(db);
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA app_private;
    CREATE TABLE caller (tenant_id uuid, member boolean);
    INSERT INTO caller VALUES ('${T1}', true);
    GRANT SELECT ON caller TO authenticated;
    CREATE FUNCTION public.get_user_tenant_id() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT tenant_id FROM caller $$;
    CREATE FUNCTION app_private.is_active_org_member(uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT member FROM caller $$;
    GRANT USAGE ON SCHEMA app_private TO authenticated;
    CREATE TABLE public.transition_records (id serial PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid NOT NULL);
    ALTER TABLE public.transition_records ENABLE ROW LEVEL SECURITY;
    CREATE POLICY transition_records_tenant_scope ON public.transition_records AS RESTRICTIVE FOR SELECT TO authenticated
      USING (tenant_id = (SELECT public.get_user_tenant_id()));
    CREATE POLICY transition_records_school_select ON public.transition_records FOR SELECT TO authenticated
      USING (app_private.is_active_org_member(organization_id));
    GRANT SELECT ON public.transition_records TO authenticated;
    INSERT INTO public.transition_records (tenant_id, organization_id) VALUES ('${T1}', '${ORG}'), ('${T2}', '${ORG}');
  `);
  for (const t of [...CLASSED, ...TENANT_TABLES]) {
    await db.exec(`CREATE TABLE public.${t} (id int); INSERT INTO public.${t} VALUES (1);
      GRANT ALL ON public.${t} TO anon, authenticated, PUBLIC;`);
  }
  // As in the replayed chain, the tenant tables already have RLS enabled (but had no policy).
  for (const t of TENANT_TABLES) await db.exec(`ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY`);
  await db.exec(await readFile(migration, 'utf8'));
  return db;
}

async function asRole(db, role, sql) {
  await db.exec(`SET ROLE ${role}`);
  try { return await db.query(sql); } finally { await db.exec('RESET ROLE'); }
}

test('op-rls: tenant tables without a policy now deny anon and authenticated', async () => {
  const db = await setup();
  for (const t of TENANT_TABLES) {
    await db.exec(`GRANT SELECT ON public.${t} TO authenticated`); // even a stray grant returns no row
    const { rows } = await asRole(db, 'authenticated', `SELECT * FROM public.${t}`);
    assert.equal(rows.length, 0, t);
    const pol = await db.query(`SELECT qual, with_check FROM pg_policies WHERE tablename = $1 AND policyname = $2`, [t, `${t}_deny_direct`]);
    assert.deepEqual(pol.rows, [{ qual: 'false', with_check: 'false' }], t);
  }
});

// Isolated to 20261118160000: in the full chain 20261118190000 supersedes this
// policy with transition_records_deny_direct and revokes the browser grant
// (INV-AUTHZ-028); see op_migchk_browser_grant_close.test.mjs.
test('op-rls: transition_records school SELECT requires the caller tenant too', async () => {
  const db = await setup();
  const { rows } = await asRole(db, 'authenticated', 'SELECT tenant_id FROM public.transition_records');
  assert.deepEqual(rows.map((r) => r.tenant_id), [T1]);
  const pol = await db.query(`SELECT qual FROM pg_policies WHERE policyname = 'transition_records_school_select'`);
  assert.match(pol.rows[0].qual, /get_user_tenant_id/);
});

test('op-rls: closed-class tables keep RLS and grant nothing to PUBLIC, anon or authenticated', async () => {
  const db = await setup();
  for (const t of CLASSED) {
    const rls = await db.query(`SELECT relrowsecurity FROM pg_class WHERE oid = $1::regclass`, [`public.${t}`]);
    assert.equal(rls.rows[0].relrowsecurity, true, t);
    const g = await db.query(`SELECT grantee FROM information_schema.role_table_grants
      WHERE table_schema = 'public' AND table_name = $1 AND grantee IN ('PUBLIC', 'anon', 'authenticated')`, [t]);
    assert.equal(g.rows.length, 0, t);
    await assert.rejects(asRole(db, 'anon', `SELECT * FROM public.${t}`), /permission denied/, t);
  }
});

test('op-rls: ux_evidence_records keeps its pinned NOLOGIN writer with exactly INSERT; service_role reads only', async () => {
  const db = new PGlite();
  open.push(db);
  await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;');
  await db.exec(await readFile(uxMigration, 'utf8'));
  await db.exec(await readFile(join(here, '..', '20261118160003_ux_evidence_service_role_read_only.sql'), 'utf8'));
  const role = await db.query(`SELECT rolcanlogin, rolbypassrls, rolsuper, rolcreaterole, rolcreatedb
    FROM pg_roles WHERE rolname = 'bp_release_evidence_writer'`);
  assert.deepEqual(role.rows, [{ rolcanlogin: false, rolbypassrls: false, rolsuper: false, rolcreaterole: false, rolcreatedb: false }]);
  const tableGrants = await db.query(`SELECT privilege_type FROM information_schema.role_table_grants
    WHERE grantee = 'bp_release_evidence_writer'`);
  assert.deepEqual(tableGrants.rows, []); // no table-wide privilege at all
  const colGrants = await db.query(`SELECT DISTINCT table_name, privilege_type FROM information_schema.column_privileges
    WHERE grantee = 'bp_release_evidence_writer'`);
  assert.deepEqual(colGrants.rows, [{ table_name: 'ux_evidence_records', privilege_type: 'INSERT' }]);
  const svc = await db.query(`SELECT privilege_type FROM information_schema.role_table_grants
    WHERE grantee = 'service_role' AND table_name = 'ux_evidence_records'`);
  assert.deepEqual(svc.rows, [{ privilege_type: 'SELECT' }]);
});

test('op-rls: commercial_offers.eligible_tenant_id becomes tenant_id with its FK, NOT NULL and leading index', async () => {
  const db = new PGlite();
  open.push(db);
  await db.exec(`
    CREATE TABLE public.tenants (id uuid PRIMARY KEY);
    CREATE TABLE public.commercial_offers (id uuid PRIMARY KEY,
      eligible_tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT, state varchar(16) NOT NULL);
    CREATE INDEX idx_commercial_offers_tenant_state ON public.commercial_offers (eligible_tenant_id, state);
    INSERT INTO public.tenants VALUES ('${T1}');
    INSERT INTO public.commercial_offers VALUES ('${ORG}', '${T1}', 'draft');
  `);
  await db.exec(await readFile(join(here, '..', '20261118160001_commercial_offers_tenant_id.sql'), 'utf8'));
  const col = await db.query(`SELECT is_nullable FROM information_schema.columns
    WHERE table_name = 'commercial_offers' AND column_name = 'tenant_id'`);
  assert.deepEqual(col.rows, [{ is_nullable: 'NO' }]);
  const idx = await db.query(`SELECT indexdef FROM pg_indexes WHERE indexname = 'idx_commercial_offers_tenant_state'`);
  assert.match(idx.rows[0].indexdef, /\(tenant_id, state\)/);
  await assert.rejects(db.exec(`INSERT INTO public.commercial_offers VALUES ('${T2}', '${T2}', 'draft')`), /foreign key/);
  const { rows } = await db.query('SELECT tenant_id FROM public.commercial_offers');
  assert.deepEqual(rows, [{ tenant_id: T1 }]);
});

test('op-rls: platform_audit_log refuses any school_id', async () => {
  const db = new PGlite();
  open.push(db);
  await db.exec('CREATE TABLE public.platform_audit_log (id serial PRIMARY KEY, school_id uuid);');
  await db.exec(await readFile(join(here, '..', '20261118160002_platform_audit_log_no_school.sql'), 'utf8'));
  await db.exec('INSERT INTO public.platform_audit_log (school_id) VALUES (NULL)');
  await assert.rejects(db.exec(`INSERT INTO public.platform_audit_log (school_id) VALUES ('${ORG}')`), /platform_audit_log_no_school/);
});
