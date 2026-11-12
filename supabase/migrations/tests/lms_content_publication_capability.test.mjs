// Run: node --test supabase/migrations/tests/lms_content_publication_capability.test.mjs
// Feature 66 (BPB-LMS-CONTENT): SQL-level proof of FR-004/FR-005/FR-008/FR-009. The
// anchor, source and type CHECKs, the class-school composite key, the append-only
// publication versions, the legacy backfill and RLS are proved against a real
// PostgreSQL engine (in-process), not mocked.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const MIGRATION = join(here, '..', '20261110124334_lms_content_publication_capability.sql');

const T = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '70000000-0000-4000-8000-000000000001';
const OTHER_SCHOOL = '70000000-0000-4000-8000-000000000002';
const CLASS = '80000000-0000-4000-8000-000000000001';
const OTHER_CLASS = '80000000-0000-4000-8000-000000000002';
const SUBJECT = '81000000-0000-4000-8000-000000000001';
const COURSE = '82000000-0000-4000-8000-000000000001';
const USER = 'b0000000-0000-4000-8000-000000000001';
const FILE_ID = '3f2b8c1e-9d4a-4b7e-8c2f-1a2b3c4d5e6f';

const BASE = `
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    CONSTRAINT idx_organizations_tenant_org_identity UNIQUE (tenant_id, id));
  CREATE TABLE public.classes (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid NOT NULL);
  CREATE TABLE public.course_materials (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid NOT NULL,
    course_id uuid, subject_id uuid,
    class_id uuid REFERENCES public.classes(id),
    material_type varchar(50) NOT NULL, title varchar(500) NOT NULL,
    description text, file_url text, external_url text,
    uploaded_by uuid NOT NULL, visibility varchar(50) DEFAULT 'students_only');
  INSERT INTO public.tenants VALUES ('${T}');
  INSERT INTO public.organizations VALUES ('${SCHOOL}', '${T}'), ('${OTHER_SCHOOL}', '${T}');
  INSERT INTO public.classes VALUES ('${CLASS}', '${T}', '${SCHOOL}'), ('${OTHER_CLASS}', '${T}', '${OTHER_SCHOOL}');
`;

const open = new Set();

async function db({ legacy = '' } = {}) {
  const pg = new PGlite();
  open.add(pg);
  await pg.exec(BASE);
  if (legacy) await pg.exec(legacy);
  await pg.exec(await readFile(MIGRATION, 'utf8'));
  return pg;
}

after(async () => {
  for (const pg of open) await pg.close();
});

const reject = async (promise) => {
  try {
    await promise;
  } catch (error) {
    return String(error.message);
  }
  return null;
};

function insertMaterial(pg, o = {}) {
  const v = {
    org: SCHOOL, type: 'link', kind: 'external', course: null, klass: null, subject: null,
    file: null, ext: 'https://learn.example.org/a', ...o,
  };
  return pg.query(
    `INSERT INTO public.course_materials
       (tenant_id, organization_id, course_id, class_id, subject_id, material_type, title,
        source_kind, file_url, external_url, uploaded_by)
     VALUES ($1,$2,$3,$4,$5,$6,'t',$7,$8,$9,$10) RETURNING id`,
    [T, v.org, v.course, v.klass, v.subject, v.type, v.kind, v.file, v.ext, USER],
  );
}

test('FR-005: exactly one anchor - none, both, or an incomplete composite is refused by the CHECK', async () => {
  const pg = await db();
  assert.match(await reject(insertMaterial(pg)), /course_materials_anchor_exactly_one_chk/);
  assert.match(
    await reject(insertMaterial(pg, { course: COURSE, klass: CLASS, subject: SUBJECT })),
    /course_materials_anchor_exactly_one_chk/,
  );
  assert.match(
    await reject(insertMaterial(pg, { course: COURSE, subject: SUBJECT })),
    /course_materials_anchor_exactly_one_chk/,
  );
  assert.match(
    await reject(insertMaterial(pg, { klass: CLASS })),
    /course_materials_anchor_exactly_one_chk/,
  );
  assert.match(
    await reject(insertMaterial(pg, { subject: SUBJECT })),
    /course_materials_anchor_exactly_one_chk/,
  );
});

test('FR-005: a course anchor and a class-plus-subject anchor are each accepted', async () => {
  const pg = await db();
  await insertMaterial(pg, { course: COURSE });
  await insertMaterial(pg, { klass: CLASS, subject: SUBJECT });
  const { rows } = await pg.query('SELECT count(*)::int AS n FROM public.course_materials');
  assert.equal(rows[0].n, 2);
});

test('FR-005: a class from another school than the material is refused by the composite key (SC-002)', async () => {
  const pg = await db();
  assert.match(
    await reject(insertMaterial(pg, { org: SCHOOL, klass: OTHER_CLASS, subject: SUBJECT })),
    /course_materials_class_scope_fk/,
  );
});

test('FR-008: exactly one source - neither, both and a mismatched kind are refused', async () => {
  const pg = await db();
  const base = { course: COURSE };
  assert.match(
    await reject(insertMaterial(pg, { ...base, ext: null })),
    /course_materials_source_exactly_one_chk/,
  );
  assert.match(
    await reject(insertMaterial(pg, { ...base, file: FILE_ID })),
    /course_materials_source_exactly_one_chk/,
  );
  assert.match(
    await reject(insertMaterial(pg, { ...base, kind: 'object', file: FILE_ID })),
    /course_materials_source_exactly_one_chk/,
  );
  assert.match(
    await reject(insertMaterial(pg, { ...base, kind: 'external', ext: null, file: FILE_ID })),
    /course_materials_source_exactly_one_chk/,
  );
  assert.match(
    await reject(insertMaterial(pg, { ...base, kind: 'weird' })),
    /course_materials_source_exactly_one_chk/,
  );
});

test('FR-008: the source kind must fit the material type (a link is never an object, an image never a link)', async () => {
  const pg = await db();
  assert.match(
    await reject(
      insertMaterial(pg, { course: COURSE, type: 'link', kind: 'object', file: FILE_ID, ext: null }),
    ),
    /course_materials_type_source_chk/,
  );
  assert.match(
    await reject(insertMaterial(pg, { course: COURSE, type: 'image' })),
    /course_materials_type_source_chk/,
  );
  await insertMaterial(pg, { course: COURSE, type: 'video' });
  await insertMaterial(pg, {
    course: COURSE, type: 'image', kind: 'object', file: FILE_ID, ext: null,
  });
});

test('FR-005: a legacy row (source_kind NULL) is exempt, listed by source_kind IS NULL, and the kind can never be nulled afterwards', async () => {
  const pg = await db({
    legacy: `INSERT INTO public.course_materials
      (tenant_id, organization_id, class_id, material_type, title, uploaded_by, visibility)
      VALUES ('${T}', '${SCHOOL}', '${CLASS}', 'document', 'legacy', '${USER}', 'draft');`,
  });
  const legacy = await pg.query('SELECT id FROM public.course_materials WHERE source_kind IS NULL');
  assert.equal(legacy.rows.length, 1);
  // legacy rows stay updatable (withdrawal must keep working)
  await pg.query(`UPDATE public.course_materials SET title = 'renamed' WHERE id = $1`, [legacy.rows[0].id]);
  const fresh = await insertMaterial(pg, { course: COURSE });
  assert.match(
    await reject(
      pg.query(`UPDATE public.course_materials SET source_kind = NULL WHERE id = $1`, [
        fresh.rows[0].id,
      ]),
    ),
    /lms\.material_source_kind_required/,
  );
});

test('FR-009: the backfill publishes exactly the currently visible materials, so no audience changes silently', async () => {
  const pg = await db({
    legacy: `INSERT INTO public.course_materials
      (id, tenant_id, organization_id, class_id, material_type, title, uploaded_by, visibility) VALUES
      ('a0000000-0000-4000-8000-00000000000a', '${T}', '${SCHOOL}', '${CLASS}', 'document', 'visible', '${USER}', 'students_only'),
      ('a0000000-0000-4000-8000-00000000000b', '${T}', '${SCHOOL}', '${CLASS}', 'document', 'public', '${USER}', 'public'),
      ('a0000000-0000-4000-8000-00000000000c', '${T}', '${SCHOOL}', '${CLASS}', 'document', 'draft', '${USER}', 'draft'),
      ('a0000000-0000-4000-8000-00000000000d', '${T}', '${SCHOOL}', '${CLASS}', 'document', 'private', '${USER}', 'private');`,
  });
  const { rows } = await pg.query(
    `SELECT title, publication_state, publication_version_no FROM public.course_materials ORDER BY title`,
  );
  assert.deepEqual(
    rows.map((r) => [r.title, r.publication_state, r.publication_version_no]),
    [
      ['draft', 'draft', 0],
      ['private', 'draft', 0],
      ['public', 'published', 1],
      ['visible', 'published', 1],
    ],
  );
  const versions = await pg.query(
    `SELECT state, version_no, actor_authority_version FROM public.lms_material_publication_versions`,
  );
  assert.equal(versions.rows.length, 2);
  assert.ok(versions.rows.every((v) => v.state === 'published' && v.version_no === 1));
});

const VERSION = (n, extra = {}) => ({
  material: 'a0000000-0000-4000-8000-00000000000a',
  version: n,
  state: 'draft',
  intent: `c0000000-0000-4000-8000-0000000000${String(10 + n).padStart(2, '0')}`,
  ...extra,
});

function insertVersion(pg, v) {
  return pg.query(
    `INSERT INTO public.lms_material_publication_versions
       (tenant_id, organization_id, material_id, version_no, base_version_no, state, actor_id,
        actor_authority_version, audience_rule_version, audience_anchor, reason, intent_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,'sa1:x',1,'{}'::jsonb,'r',$8) RETURNING id`,
    [T, SCHOOL, v.material, v.version, v.version - 1, v.state, USER, v.intent],
  );
}

test('FR-009: publication versions are immutable - UPDATE, DELETE and TRUNCATE are refused', async () => {
  const pg = await db();
  const inserted = await insertVersion(pg, VERSION(1));
  const id = inserted.rows[0].id;
  assert.match(
    await reject(pg.query(`UPDATE public.lms_material_publication_versions SET reason = 'x' WHERE id = $1`, [id])),
    /lms\.append_only/,
  );
  assert.match(
    await reject(pg.query(`DELETE FROM public.lms_material_publication_versions WHERE id = $1`, [id])),
    /lms\.append_only/,
  );
  assert.match(
    await reject(pg.query('TRUNCATE public.lms_material_publication_versions')),
    /lms\.append_only/,
  );
});

test('FR-009: one version number per material and one intent per tenant; states are the four transitions only', async () => {
  const pg = await db();
  await insertVersion(pg, VERSION(1));
  assert.match(
    await reject(insertVersion(pg, VERSION(1, { intent: 'c0000000-0000-4000-8000-0000000000ff' }))),
    /lms_material_publication_versions_version_key/,
  );
  assert.match(
    await reject(insertVersion(pg, VERSION(2, { intent: VERSION(1).intent }))),
    /lms_material_publication_versions_intent_key/,
  );
  assert.match(
    await reject(insertVersion(pg, VERSION(3, { state: 'archived' }))),
    /violates check constraint/,
  );
  for (const [n, state] of [[2, 'reviewed'], [3, 'published'], [4, 'withdrawn']]) {
    await insertVersion(pg, VERSION(n, { state }));
  }
});

test('FR-009: the publication state on a material is one of the four versions', async () => {
  const pg = await db();
  const m = await insertMaterial(pg, { course: COURSE });
  assert.match(
    await reject(pg.query(`UPDATE public.course_materials SET publication_state = 'public' WHERE id = $1`, [m.rows[0].id])),
    /course_materials_publication_state_chk/,
  );
});

const NEW_TABLES = [
  'lms_content_policies', 'lms_capability_profile', 'lms_external_resource_registry',
  'lms_material_publication_versions', 'lms_material_guardian_grants',
  'lms_answer_key_partitions', 'lms_accommodation_partitions',
  'lms_research_partitions', 'lms_moderation_partitions',
];

test('FR-004: every new LMS table has tenant_id, a leaf organization_id, RLS enabled and a policy; the four protected partitions are separate tables', async () => {
  const pg = await db();
  for (const table of NEW_TABLES) {
    const rls = await pg.query(
      `SELECT relrowsecurity FROM pg_class WHERE oid = ('public.' || $1)::regclass`, [table]);
    assert.equal(rls.rows[0].relrowsecurity, true, `${table} RLS`);
    const policies = await pg.query(
      `SELECT count(*)::int AS n FROM pg_policies WHERE schemaname = 'public' AND tablename = $1`, [table]);
    assert.ok(policies.rows[0].n >= 1, `${table} policy`);
    const columns = await pg.query(
      `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1`, [table]);
    const names = columns.rows.map((r) => r.column_name);
    assert.ok(names.includes('tenant_id') && names.includes('organization_id'), `${table} scope`);
  }
  // answer keys, accommodations, research and moderation evidence are never columns of a material
  const material = await pg.query(
    `SELECT column_name FROM information_schema.columns WHERE table_name = 'course_materials'`);
  assert.equal(
    material.rows.some((r) => /answer|accommodation|research|moderation/.test(r.column_name)),
    false,
  );
});

test('FR-004: no default content policy, capability or registry row exists (deny by default, empty registry refuses every link)', async () => {
  const pg = await db();
  for (const table of ['lms_content_policies', 'lms_capability_profile', 'lms_external_resource_registry', 'lms_material_guardian_grants']) {
    const { rows } = await pg.query(`SELECT count(*)::int AS n FROM public.${table}`);
    assert.equal(rows[0].n, 0, table);
  }
  const defaults = await pg.query(
    `SELECT column_default FROM information_schema.columns
      WHERE table_name = 'lms_capability_profile' AND column_name = 'enabled'`);
  assert.equal(defaults.rows[0].column_default, null);
});

test('FR-002 / FR-007: capability, registry and policy values are closed lists with bounds', async () => {
  const pg = await db();
  assert.match(
    await reject(pg.query(
      `INSERT INTO public.lms_capability_profile
         (tenant_id, organization_id, capability, outcome_id, release_profile_version, enabled)
       VALUES ($1,$2,'quiz','OUT','v1',true)`, [T, SCHOOL])),
    /violates check constraint/,
  );
  assert.match(
    await reject(pg.query(
      `INSERT INTO public.lms_external_resource_registry
         (tenant_id, organization_id, host, redirect_policy, age_safety_status,
          accessibility_status, link_status, release_profile_version)
       VALUES ($1,$2,'Learn.Example.Org','none','approved','approved','available','v1')`, [T, SCHOOL])),
    /violates check constraint/,
  );
  assert.match(
    await reject(pg.query(
      `INSERT INTO public.lms_content_policies
         (tenant_id, organization_id, version_no, categories, locales,
          description_min_chars, description_max_chars, review_separation_required, signed_by)
       VALUES ($1,$2,1,'{notes}','{en}',50,10,true,$3)`, [T, SCHOOL, USER])),
    /lms_content_policies_bounds_chk/,
  );
  await pg.query(
    `INSERT INTO public.lms_content_policies
       (tenant_id, organization_id, version_no, categories, locales,
        description_min_chars, description_max_chars, review_separation_required, signed_by)
     VALUES ($1,$2,1,'{notes}','{en}',0,500,true,$3)`, [T, SCHOOL, USER]);
  assert.match(
    await reject(pg.query(`UPDATE public.lms_content_policies SET description_max_chars = 9999`)),
    /lms\.append_only/,
  );
});

test('FR-003: a guardian grant is revoked together with who revoked it, and only one live grant exists per purpose', async () => {
  const pg = await db();
  const insert = () => pg.query(
    `INSERT INTO public.lms_material_guardian_grants
       (tenant_id, organization_id, material_id, student_id, guardian_user_id, purpose,
        projection, release_profile_version, granted_by)
     VALUES ($1,$2,$3,$4,$5,'learning_content','summary','v1',$5) RETURNING id`,
    [T, SCHOOL, 'a0000000-0000-4000-8000-00000000000a', 'd0000000-0000-4000-8000-000000000001', USER]);
  const first = await insert();
  assert.match(await reject(insert()), /lms_material_guardian_grants_live_key/);
  assert.match(
    await reject(pg.query(`UPDATE public.lms_material_guardian_grants SET revoked_at = now() WHERE id = $1`, [first.rows[0].id])),
    /lms_material_guardian_grants_revocation_chk/,
  );
  await pg.query(
    `UPDATE public.lms_material_guardian_grants SET revoked_at = now(), revoked_by = $2 WHERE id = $1`,
    [first.rows[0].id, USER]);
  await insert(); // a fresh grant is possible once the old one is revoked
});
