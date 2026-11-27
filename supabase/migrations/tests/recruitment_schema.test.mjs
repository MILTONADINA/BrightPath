// Run: node --test supabase/migrations/tests/recruitment_schema.test.mjs
// Applies the real BPA-RECRUITMENT migrations (feature 32) to in-process Postgres
// (PGlite) and proves the database-level guarantees behind FR-003, FR-006, FR-008,
// FR-011, FR-013 and FR-018: a published policy version is immutable, application
// versions and appeals are append-only, an application has at most one live offer,
// a re-offer supersedes only its own withdrawn version, a check needs a legal
// basis, and every table has row level security enabled.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');

const MIGRATIONS = [
  '20261110124203_recruitment_requisitions.sql',
  '20261110124228_recruitment_offers_conversion.sql',
  '20261110124244_recruitment_applications.sql',
  '20261110124258_recruitment_decisions.sql',
  '20261110124302_recruitment_offer_deliveries.sql',
  '20261110124307_recruitment_assessments.sql',
  '20261110124318_recruitment_policy_publish.sql',
  '20261110124323_recruitment_application_versions.sql',
  '20261110124329_recruitment_checks_appeals.sql',
  '20261110124333_recruitment_offers_application.sql',
];

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '70000000-0000-4000-8000-000000000001';
const OTHER_SCHOOL = '70000000-0000-4000-8000-000000000002';
const USER = '40000000-0000-4000-8000-000000000001';

const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE FUNCTION public.get_user_tenant_id() RETURNS uuid LANGUAGE sql AS $$ SELECT NULL::uuid $$;
  CREATE FUNCTION public.is_platform_admin() RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
  INSERT INTO public.tenants (id) VALUES ('${TENANT}');
  INSERT INTO public.organizations (id, tenant_id) VALUES ('${SCHOOL}', '${TENANT}'), ('${OTHER_SCHOOL}', '${TENANT}');
`;

const opened = [];
after(async () => {
  await Promise.all(opened.map((db) => db.close()));
});

async function database() {
  const db = new PGlite();
  opened.push(db);
  await db.exec(baseSchema);
  for (const file of MIGRATIONS) {
    await db.exec(await readFile(join(migrationsDir, file), 'utf8'));
  }
  return db;
}

async function rejects(db, sql, params, pattern) {
  await assert.rejects(() => db.query(sql, params), pattern);
}

async function requisition(db, status = 'published', key = null) {
  const { rows } = await db.query(
    `INSERT INTO public.recruitment_requisitions
       (tenant_id, organization_id, requisition_key, version_no, status, published_at, published_by_user_id)
     VALUES ($1, $2, COALESCE($3, gen_random_uuid()), 1, $4, now(), $5) RETURNING id`,
    [TENANT, SCHOOL, key, status, USER],
  );
  return rows[0].id;
}

async function application(db, requisitionId, organizationId = SCHOOL) {
  const { rows } = await db.query(
    `INSERT INTO public.recruitment_applications
       (tenant_id, organization_id, requisition_id, requisition_revision, submitted_by_user_id)
     VALUES ($1, $2, $3, 1, $4) RETURNING id`,
    [TENANT, organizationId, requisitionId, USER],
  );
  return rows[0].id;
}

async function offer(db, requisitionId, applicationId, versionNo, supersedes, state = 'issued') {
  const { rows } = await db.query(
    `INSERT INTO public.recruitment_offers
       (tenant_id, organization_id, requisition_id, application_id, version_no, supersedes_offer_id,
        compensation_min, compensation_max, currency, start_date, terms_ref, terms_digest, state, issued_by_user_id)
     VALUES ($1, $2, $3, $4, $5, $6, 1200, 1500, 'KES', '2027-01-15', 'terms', $7, $8, $9) RETURNING id`,
    [TENANT, SCHOOL, requisitionId, applicationId, versionNo, supersedes, 'a'.repeat(64), state, USER],
  );
  return rows[0].id;
}

test('FR-008: every recruitment migration applies in order and every table has RLS enabled', async () => {
  const db = await database();
  const { rows } = await db.query(
    `SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname LIKE 'recruitment\\_%'
        AND NOT c.relrowsecurity`,
  );
  assert.deepEqual(rows, []);
});

test('FR-008: a published policy version is immutable and cannot be deleted; a draft can be published once', async () => {
  const db = await database();
  const { rows } = await db.query(
    `INSERT INTO public.recruitment_policy_versions
       (tenant_id, organization_id, version_no, policy_reference, status, required_application_fields)
     VALUES ($1, $2, 1, 'policy', 'draft', '["full_name"]') RETURNING id`,
    [TENANT, SCHOOL],
  );
  const id = rows[0].id;
  await rejects(
    db,
    `UPDATE public.recruitment_policy_versions SET status = 'published' WHERE id = $1`,
    [id],
    /published_attributable|check/i,
  );
  await db.query(
    `UPDATE public.recruitment_policy_versions
        SET status = 'published', approved_by_user_id = $2, approved_at = now() WHERE id = $1`,
    [id, USER],
  );
  await rejects(
    db,
    `UPDATE public.recruitment_policy_versions SET policy_reference = 'changed' WHERE id = $1`,
    [id],
    /immutable/,
  );
  await rejects(
    db,
    `DELETE FROM public.recruitment_policy_versions WHERE id = $1`,
    [id],
    /immutable/,
  );
});

test('FR-013: application versions are append-only and an application is withdrawn only with a date', async () => {
  const db = await database();
  const appId = await application(db, await requisition(db));
  await db.query(
    `INSERT INTO public.recruitment_application_versions
       (tenant_id, organization_id, application_id, version, fields, superseded_by_user_id)
     VALUES ($1, $2, $3, 1, '{"full_name":"A"}', $4)`,
    [TENANT, SCHOOL, appId, USER],
  );
  await rejects(
    db,
    `UPDATE public.recruitment_application_versions SET fields = '{}' WHERE application_id = $1`,
    [appId],
    /append-only/,
  );
  await rejects(
    db,
    `DELETE FROM public.recruitment_application_versions WHERE application_id = $1`,
    [appId],
    /append-only/,
  );
  await rejects(
    db,
    `UPDATE public.recruitment_applications SET status = 'withdrawn' WHERE id = $1`,
    [appId],
    /withdrawn_dated/,
  );
  await db.query(
    `UPDATE public.recruitment_applications SET status = 'withdrawn', withdrawn_at = now() WHERE id = $1`,
    [appId],
  );
});

test('FR-003: one live offer per application; a re-offer supersedes only the withdrawn version of the same application', async () => {
  const db = await database();
  const requisitionId = await requisition(db);
  const appId = await application(db, requisitionId);
  const first = await offer(db, requisitionId, appId, 1, null);
  await rejects(
    db,
    `INSERT INTO public.recruitment_offers
       (tenant_id, organization_id, requisition_id, application_id, version_no, supersedes_offer_id,
        compensation_min, compensation_max, currency, start_date, terms_ref, terms_digest, issued_by_user_id)
     VALUES ($1, $2, $3, $4, 2, $5, 1, 2, 'KES', '2027-01-15', 't', $6, $7)`,
    [TENANT, SCHOOL, requisitionId, appId, first, 'b'.repeat(64), USER],
    /one_live_per_application/,
  );
  await db.query(
    `UPDATE public.recruitment_offers
        SET state = 'withdrawn', decided_at = now(), decided_by_user_id = $2 WHERE id = $1`,
    [first, USER],
  );
  const second = await offer(db, requisitionId, appId, 2, first);
  assert.ok(second);
  await rejects(
    db,
    `UPDATE public.recruitment_offers SET supersedes_offer_id = NULL WHERE id = $1`,
    [second],
    /supersession_linked/,
  );
  const withdrawn = await db.query(`SELECT state FROM public.recruitment_offers WHERE id = $1`, [first]);
  assert.equal(withdrawn.rows[0].state, 'withdrawn');
});

test('FR-003: an offer needs an application (or a legacy reference) and cannot reference another school\'s application', async () => {
  const db = await database();
  const requisitionId = await requisition(db);
  const otherSchoolApp = await application(db, requisitionId, SCHOOL);
  await rejects(
    db,
    `INSERT INTO public.recruitment_offers
       (tenant_id, organization_id, requisition_id, version_no, compensation_min, compensation_max,
        currency, start_date, terms_ref, terms_digest, issued_by_user_id)
     VALUES ($1, $2, $3, 1, 1, 2, 'KES', '2027-01-15', 't', $4, $5)`,
    [TENANT, SCHOOL, requisitionId, 'c'.repeat(64), USER],
    /subject_present/,
  );
  await rejects(
    db,
    `INSERT INTO public.recruitment_offers
       (tenant_id, organization_id, requisition_id, application_id, version_no, compensation_min, compensation_max,
        currency, start_date, terms_ref, terms_digest, issued_by_user_id)
     VALUES ($1, $2, $3, $4, 1, 1, 2, 'KES', '2027-01-15', 't', $5, $6)`,
    [TENANT, OTHER_SCHOOL, requisitionId, otherSchoolApp, 'c'.repeat(64), USER],
    /application_scope|foreign key/i,
  );
});

test('FR-006: a check needs a legal basis and sits in the restricted audience; dispute states are closed', async () => {
  const db = await database();
  const appId = await application(db, await requisition(db));
  const insert = (basis, audience = 'restricted', dispute = 'none') =>
    db.query(
      `INSERT INTO public.recruitment_checks
         (tenant_id, organization_id, application_id, kind, basis, source_ref, verified_source,
          relevance_note, dispute_state, audience, recorded_by_user_id)
       VALUES ($1, $2, $3, 'reference', $4, 'source', true, 'relevant', $5, $6, $7)`,
      [TENANT, SCHOOL, appId, basis, dispute, audience, USER],
    );
  await insert('consent');
  await assert.rejects(() => insert(null), /null value|basis/i);
  await assert.rejects(() => insert('curiosity'), /basis/i);
  await assert.rejects(() => insert('consent', 'everyone'), /audience/i);
  await assert.rejects(() => insert('consent', 'restricted', 'maybe'), /dispute_state/i);
});

test('FR-018: an appeal is append-only and keeps the original decision and evidence', async () => {
  const db = await database();
  const appId = await application(db, await requisition(db));
  const decision = await db.query(
    `INSERT INTO public.recruitment_decisions
       (tenant_id, organization_id, application_id, application_version, requisition_id, criteria_revision,
        evidence_digest, reviewer_user_id, outcome, reasons, intent_id, digest)
     SELECT $1, $2, $3, 1, requisition_id, 1, $4, $5, 'decline', '["reason"]', gen_random_uuid(), $4
       FROM public.recruitment_applications WHERE id = $3 RETURNING id`,
    [TENANT, SCHOOL, appId, 'd'.repeat(64), USER],
  );
  const decisionId = decision.rows[0].id;
  const appeal = await db.query(
    `INSERT INTO public.recruitment_appeals
       (tenant_id, organization_id, application_id, decision_id, kind, statement,
        original_evidence_digest, original_outcome, intent_id, digest, recorded_by_user_id)
     VALUES ($1, $2, $3, $4, 'appeal', 'inaccurate', $5, 'decline', gen_random_uuid(), $5, $6) RETURNING id`,
    [TENANT, SCHOOL, appId, decisionId, 'd'.repeat(64), USER],
  );
  await rejects(
    db,
    `UPDATE public.recruitment_appeals SET statement = 'changed' WHERE id = $1`,
    [appeal.rows[0].id],
    /append-only/,
  );
  await rejects(
    db,
    `DELETE FROM public.recruitment_appeals WHERE id = $1`,
    [appeal.rows[0].id],
    /append-only/,
  );
  const kept = await db.query(`SELECT outcome FROM public.recruitment_decisions WHERE id = $1`, [decisionId]);
  assert.equal(kept.rows[0].outcome, 'decline');
});
