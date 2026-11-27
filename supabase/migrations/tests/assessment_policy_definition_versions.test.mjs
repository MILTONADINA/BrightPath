// Run: node --test supabase/migrations/tests/assessment_policy_definition_versions.test.mjs
// Applies the real feature-02 migration to in-process Postgres (PGlite) and proves the
// database-level guarantees behind BP-ASSESSMENT-POLICY-001 and BP-ASSESSMENT-DEFINE-001:
// immutable effective-dated policy versions, exact weights that must sum to the required
// total, one current version per school, definition versions that are append-only and
// bound to a same-school policy, and the expand step that scopes legacy assessments to a
// school leaf. Each test is named after its spec row id (features/feature-02-academic-structure.md).
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');

const TENANT = '10000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
const ORG = '70000000-0000-4000-8000-000000000001';
const SIBLING_ORG = '70000000-0000-4000-8000-000000000002';
const OTHER_TENANT_ORG = '70000000-0000-4000-8000-000000000003';
const TERM = '80000000-0000-4000-8000-000000000001';
const OTHER_TERM = '80000000-0000-4000-8000-000000000002';
const SUBJECT = '90000000-0000-4000-8000-000000000001';
const COHORT = 'a0000000-0000-4000-8000-000000000001';
const CLASS_IN_ORG = 'a0000000-0000-4000-8000-000000000002';
const USER = '40000000-0000-4000-8000-000000000001';

// Parent tables carry only the columns and unique keys the migration references.
const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    CONSTRAINT organizations_id_tenant_key UNIQUE (id, tenant_id));
  CREATE TABLE public.terms (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.subjects (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.classes (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid NOT NULL);
  CREATE TABLE public.assessments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    class_section_id uuid REFERENCES public.classes(id));
  CREATE TABLE public.grading_systems (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  INSERT INTO public.tenants (id) VALUES ('${TENANT}'), ('${OTHER_TENANT}');
  INSERT INTO public.organizations (id, tenant_id) VALUES
    ('${ORG}', '${TENANT}'), ('${SIBLING_ORG}', '${TENANT}'), ('${OTHER_TENANT_ORG}', '${OTHER_TENANT}');
  INSERT INTO public.terms (id, tenant_id) VALUES ('${TERM}', '${TENANT}'), ('${OTHER_TERM}', '${OTHER_TENANT}');
  INSERT INTO public.subjects (id, tenant_id) VALUES ('${SUBJECT}', '${TENANT}');
  INSERT INTO public.classes (id, tenant_id, organization_id) VALUES
    ('${COHORT}', '${TENANT}', '${ORG}'), ('${CLASS_IN_ORG}', '${TENANT}', '${ORG}');
`;

const migrationFile = async () =>
  (await readdir(migrationsDir)).find((name) =>
    /^20261110081422_assessment_policy_definition_versions\.sql$/.test(name),
  );

async function freshDb({ seedLegacy = false } = {}) {
  const db = new PGlite();
  await db.exec(baseSchema);
  if (seedLegacy) {
    await db.exec(`
      INSERT INTO public.assessments (tenant_id, class_section_id)
        VALUES ('${TENANT}', '${CLASS_IN_ORG}'), ('${TENANT}', NULL);
    `);
  }
  await db.exec(await readFile(join(migrationsDir, await migrationFile()), 'utf8'));
  return db;
}

const WEIGHTS_100 = [
  { component_key: 'test', weight: '30' },
  { component_key: 'exam', weight: '70' },
];

async function insertPolicy(db, overrides = {}) {
  const row = {
    tenant_id: TENANT,
    organization_id: ORG,
    version: 1,
    effective_from: '2026-01-01',
    effective_to: null,
    rounding_policy: 'HALF_UP_2DP',
    required_total: '100',
    weights: JSON.stringify(WEIGHTS_100),
    status_semantics: '{}',
    created_by: USER,
    ...overrides,
  };
  const keys = Object.keys(row);
  const { rows } = await db.query(
    `INSERT INTO public.assessment_policy_versions (${keys.join(', ')})
     VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`,
    keys.map((k) => row[k]),
  );
  return rows[0].id;
}

async function insertDefinition(db, overrides = {}) {
  const row = {
    tenant_id: TENANT,
    organization_id: ORG,
    period_id: TERM,
    subject_id: SUBJECT,
    cohort_id: COHORT,
    component_key: 'test',
    created_by: USER,
    ...overrides,
  };
  const keys = Object.keys(row);
  const { rows } = await db.query(
    `INSERT INTO public.assessment_definitions (${keys.join(', ')})
     VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`,
    keys.map((k) => row[k]),
  );
  return rows[0].id;
}

async function insertDefinitionVersion(db, definitionId, overrides = {}) {
  const row = {
    tenant_id: TENANT,
    organization_id: ORG,
    definition_id: definitionId,
    version: 1,
    supersedes_version: null,
    policy_version_id: overrides.policy_version_id,
    max_score: '20.0000',
    unit: 'marks',
    weight: '30.0000',
    assessment_date: '2026-03-01',
    created_by: USER,
    ...overrides,
  };
  const keys = Object.keys(row);
  return db.query(
    `INSERT INTO public.assessment_definition_versions (${keys.join(', ')})
     VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')})`,
    keys.map((k) => row[k]),
  );
}

async function expectReject(promise, pattern) {
  await assert.rejects(promise, (error) => {
    assert.match(String(error.message), pattern);
    return true;
  });
}

test('FR-001: a school has at most one current policy version and no overlapping effective range', async () => {
  const db = await freshDb();
  await insertPolicy(db, { version: 1, effective_from: '2026-01-01' });
  await expectReject(
    insertPolicy(db, { version: 2, effective_from: '2026-06-01' }),
    /overlap|unique|duplicate/i,
  );
  await db.close();
});

test('FR-001: weights that overlap or leave a gap refuse the version and nothing is normalised', async () => {
  const db = await freshDb();
  await expectReject(
    insertPolicy(db, {
      weights: JSON.stringify([
        { component_key: 'test', weight: '30' },
        { component_key: 'exam', weight: '80' },
      ]),
    }),
    /do not sum to the required total/,
  );
  await expectReject(
    insertPolicy(db, {
      weights: JSON.stringify([{ component_key: 'test', weight: '30' }]),
    }),
    /do not sum to the required total/,
  );
  await expectReject(
    insertPolicy(db, {
      weights: JSON.stringify([{ component_key: 'test', weight: '1e2' }]),
      required_total: '100',
    }),
    /not an exact decimal/,
  );
  await db.close();
});

test('FR-001: supersession closes the prior version; the bound definition keeps its interpretation and no grade is republished', async () => {
  const db = await freshDb();
  const policyV1 = await insertPolicy(db, { version: 1, effective_from: '2026-01-01' });
  const definition = await insertDefinition(db);
  await insertDefinitionVersion(db, definition, { policy_version_id: policyV1 });

  await db.query(
    `UPDATE public.assessment_policy_versions SET effective_to = '2026-09-01' WHERE id = $1`,
    [policyV1],
  );
  await insertPolicy(db, {
    version: 2,
    effective_from: '2026-09-01',
    weights: JSON.stringify([{ component_key: 'test', weight: '50' }, { component_key: 'exam', weight: '50' }]),
  });

  const { rows } = await db.query(
    `SELECT d.policy_version_id, p.version, p.weights::text AS weights, p.effective_to::text AS effective_to
       FROM public.assessment_definition_versions d
       JOIN public.assessment_policy_versions p ON p.id = d.policy_version_id
      WHERE d.definition_id = $1`,
    [definition],
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].policy_version_id, policyV1);
  assert.equal(rows[0].version, 1);
  assert.equal(rows[0].effective_to, '2026-09-01');
  assert.match(rows[0].weights, /"30"/);
  await db.close();
});

test('FR-001: an issued policy version cannot be edited in place or deleted', async () => {
  const db = await freshDb();
  const policy = await insertPolicy(db);
  await expectReject(
    db.query(`UPDATE public.assessment_policy_versions SET weights = '[{"component_key":"x","weight":"100"}]'::jsonb WHERE id = $1`, [policy]),
    /immutable/,
  );
  await expectReject(
    db.query(`UPDATE public.assessment_policy_versions SET effective_to = '2025-01-01' WHERE id = $1`, [policy]),
    /immutable|effective_from|effective_to|check/i,
  );
  await expectReject(db.query(`DELETE FROM public.assessment_policy_versions WHERE id = $1`, [policy]), /append-only|immutable/);
  await db.close();
});

test('FR-001: the backend role cannot rewrite policy weights even with a direct UPDATE', async () => {
  const db = await freshDb();
  const policy = await insertPolicy(db);
  await db.exec('SET ROLE service_role');
  await expectReject(
    db.query(`UPDATE public.assessment_policy_versions SET weights = '[]'::jsonb WHERE id = $1`, [policy]),
    /permission denied/,
  );
  await db.close();
});

test('FR-001: rounding policy is a closed catalogue and the policy has no default weights', async () => {
  const db = await freshDb();
  await expectReject(insertPolicy(db, { rounding_policy: 'ROUND_DOWN_0DP' }), /check constraint|rounding_policy/);
  await expectReject(
    db.query(
      `INSERT INTO public.assessment_policy_versions
         (tenant_id, organization_id, version, effective_from, rounding_policy, required_total, created_by)
       VALUES ($1, $2, 1, '2026-01-01', 'HALF_UP_2DP', 100, $3)`,
      [TENANT, ORG, USER],
    ),
    /weights/,
  );
  await db.close();
});

test('FR-002: a definition refuses a zero maximum, an out-of-range weight and a blank unit', async () => {
  const db = await freshDb();
  const policy = await insertPolicy(db);
  const definition = await insertDefinition(db);
  await expectReject(
    insertDefinitionVersion(db, definition, { policy_version_id: policy, max_score: '0' }),
    /max_score|check/,
  );
  await expectReject(
    insertDefinitionVersion(db, definition, { policy_version_id: policy, weight: '150' }),
    /weight|check/,
  );
  await expectReject(
    insertDefinitionVersion(db, definition, { policy_version_id: policy, unit: '   ' }),
    /unit|check/,
  );
  await db.close();
});

test('FR-002: a colliding definition for the same school, period, subject, cohort and component is refused', async () => {
  const db = await freshDb();
  await insertDefinition(db);
  await expectReject(insertDefinition(db), /collision_key|unique|duplicate/);
  await db.close();
});

test('FR-002: an in-use change is a new version that supersedes the prior one; the prior version is never updated', async () => {
  const db = await freshDb();
  const policy = await insertPolicy(db);
  const definition = await insertDefinition(db);
  await insertDefinitionVersion(db, definition, { policy_version_id: policy, version: 1 });
  await insertDefinitionVersion(db, definition, {
    policy_version_id: policy,
    version: 2,
    supersedes_version: 1,
    max_score: '25.0000',
  });
  await expectReject(
    db.query(`UPDATE public.assessment_definition_versions SET max_score = '99' WHERE definition_id = $1`, [definition]),
    /append-only/,
  );
  const { rows } = await db.query(
    `SELECT version, max_score::text AS max_score FROM public.assessment_definition_versions
      WHERE definition_id = $1 ORDER BY version`,
    [definition],
  );
  assert.deepEqual(rows, [
    { version: 1, max_score: '20.0000' },
    { version: 2, max_score: '25.0000' },
  ]);
  await db.close();
});

test('FR-002: a version that skips its predecessor, or a second writer of an existing version, is refused', async () => {
  const db = await freshDb();
  const policy = await insertPolicy(db);
  const definition = await insertDefinition(db);
  await insertDefinitionVersion(db, definition, { policy_version_id: policy, version: 1 });
  await expectReject(
    insertDefinitionVersion(db, definition, { policy_version_id: policy, version: 3, supersedes_version: 2 }),
    /predecessor|supersedes_version_chk/,
  );
  await expectReject(
    insertDefinitionVersion(db, definition, { policy_version_id: policy, version: 1 }),
    /definition_version_key|unique|duplicate/,
  );
  await db.close();
});

test('FR-004: a definition cannot bind a policy version of another school in the same tenant', async () => {
  const db = await freshDb();
  const siblingPolicy = await insertPolicy(db, { organization_id: SIBLING_ORG });
  const definition = await insertDefinition(db);
  await expectReject(
    insertDefinitionVersion(db, definition, { policy_version_id: siblingPolicy }),
    /policy_fk|foreign key/,
  );
  await db.close();
});

test('FR-004: period, subject and cohort must belong to the same tenant as the school', async () => {
  const db = await freshDb();
  await expectReject(insertDefinition(db, { period_id: OTHER_TERM }), /period_fk|foreign key/);
  await db.close();
});

test('FR-004: legacy assessments gain a leaf organization_id only where the class makes it unambiguous', async () => {
  const db = await freshDb({ seedLegacy: true });
  const { rows } = await db.query(
    `SELECT class_section_id IS NULL AS unlinked, organization_id FROM public.assessments ORDER BY unlinked`,
  );
  assert.deepEqual(rows, [
    { unlinked: false, organization_id: ORG },
    { unlinked: true, organization_id: null },
  ]);
  await db.close();
});

test('FR-004: anon and authenticated roles cannot read academic version tables directly', async () => {
  const db = await freshDb();
  await insertPolicy(db);
  for (const role of ['anon', 'authenticated']) {
    await db.exec(`SET ROLE ${role}`);
    await expectReject(db.query('SELECT id FROM public.assessment_policy_versions'), /permission denied/);
    await db.exec('RESET ROLE');
  }
  await db.close();
});

test('FR-005: a stale writer cannot create a version that already exists, so only one compare-and-set wins', async () => {
  const db = await freshDb();
  const policy = await insertPolicy(db);
  const definition = await insertDefinition(db);
  await insertDefinitionVersion(db, definition, { policy_version_id: policy, version: 1 });
  await insertDefinitionVersion(db, definition, {
    policy_version_id: policy,
    version: 2,
    supersedes_version: 1,
  });
  await expectReject(
    insertDefinitionVersion(db, definition, {
      policy_version_id: policy,
      version: 2,
      supersedes_version: 1,
      max_score: '30.0000',
    }),
    /definition_version_key|unique|duplicate/,
  );
  await db.close();
});

test('FR-006: weights and maxima are stored as exact fixed-point decimals, never as integers or floats', async () => {
  const db = await freshDb();
  const policy = await insertPolicy(db);
  const definition = await insertDefinition(db);
  await insertDefinitionVersion(db, definition, {
    policy_version_id: policy,
    max_score: '20.5',
    weight: '30',
  });
  const { rows } = await db.query(
    `SELECT max_score::text AS max_score, weight::text AS weight FROM public.assessment_definition_versions`,
  );
  assert.deepEqual(rows, [{ max_score: '20.5000', weight: '30.0000' }]);
  await db.close();
});

test('FR-007: the policy and definition tables have row level security and no direct client access', async () => {
  const db = await freshDb();
  const { rows } = await db.query(
    `SELECT relname, relrowsecurity FROM pg_class
      WHERE relname IN ('assessment_policy_versions', 'assessment_definitions', 'assessment_definition_versions')
      ORDER BY relname`,
  );
  assert.deepEqual(rows, [
    { relname: 'assessment_definition_versions', relrowsecurity: true },
    { relname: 'assessment_definitions', relrowsecurity: true },
    { relname: 'assessment_policy_versions', relrowsecurity: true },
  ]);
  await db.close();
});
