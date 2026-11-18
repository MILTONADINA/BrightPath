// Clauses: FR-004 (feature 66, BP-BLUEPRINT-0628-001) and INV-VERIFY-002.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

/**
 * LMS version provenance (FR-004) SQL-level proof against the exact forward
 * migrations 20261118180000..20261118180110:
 *  - every added version_no starts at 1 and the shared trigger advances it by one
 *    per UPDATE (a writer cannot skip, rewind or forget it);
 *  - every added operation_id is NOT NULL with no default after the deterministic
 *    backfill, rejects blank text, and is indexed;
 *  - the content-publication aggregates are proved over the real 20261110124334
 *    migration; the other aggregates over minimal stand-ins carrying only the
 *    columns the provenance migration touches;
 *  - accommodation refs become uuid foreign keys into lms_accommodation_partitions
 *    and a non-pointer legacy value aborts the migration (fail closed).
 */
const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '..');
const files = (await readdir(dir)).filter((f) => /^2026111818\d{4}_.*\.sql$/.test(f)).sort();
const read = (name) => readFile(join(dir, name), 'utf8');
const BUMP = files.find((f) => f.includes('version_bump_fn'));
const ACCOMMODATION = files.find((f) => f.includes('accommodation_refs'));
const BACKFILL_FN = files.find((f) => f.includes('assignment_backfill_operation'));
const PROVENANCE = files.filter((f) => ![BUMP, ACCOMMODATION, BACKFILL_FN].includes(f));

const T = '10000000-0000-4000-8000-000000000001';
const T2 = '10000000-0000-4000-8000-000000000002';
const P = '20000000-0000-4000-8000-000000000001';
const open = new Set();
async function pg(sql) {
  const db = new PGlite();
  open.add(db);
  await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;');
  if (sql) await db.exec(sql);
  return db;
}
after(async () => {
  for (const db of open) await db.close();
});
const reject = async (promise) => {
  try {
    await promise;
  } catch (error) {
    return String(error.message);
  }
  return null;
};

/** Tables a provenance migration alters, with the columns it adds. */
function altered(sql) {
  const tables = new Map();
  for (const m of sql.matchAll(/ALTER TABLE public\.(\w+) ADD COLUMN IF NOT EXISTS (\w+)/g)) {
    tables.set(m[1], [...(tables.get(m[1]) ?? []), m[2]]);
  }
  return tables;
}

test('FR-004: every provenance migration adds a bumped version_no and/or a required, indexed operation_id', async () => {
  assert.equal(PROVENANCE.length, 9);
  const bump = await read(BUMP);
  for (const file of PROVENANCE) {
    const sql = await read(file);
    const tables = altered(sql);
    assert.ok(tables.size > 0, file);
    const stubs = [...tables.keys()]
      .map((t) => `CREATE TABLE public.${t} (id uuid PRIMARY KEY, tenant_id uuid, note text);`)
      .join('\n');
    const db = await pg(stubs);
    for (const t of tables.keys()) {
      await db.query(`INSERT INTO public.${t} (id, tenant_id) VALUES ($1, $2)`, [P, T]);
    }
    await db.exec(bump);
    await db.exec(sql);
    for (const [t, cols] of tables) {
      if (cols.includes('version_no')) {
        const before = await db.query(`SELECT version_no FROM public.${t}`);
        assert.equal(before.rows[0].version_no, 1, `${t} backfill`);
        await db.query(`UPDATE public.${t} SET note = 'a'`);
        await db.query(`UPDATE public.${t} SET note = 'b', version_no = 99`);
        const afterRows = await db.query(`SELECT version_no FROM public.${t}`);
        assert.equal(afterRows.rows[0].version_no, 3, `${t} bump`);
      }
      if (cols.includes('operation_id')) {
        const row = await db.query(`SELECT operation_id FROM public.${t}`);
        assert.equal(row.rows[0].operation_id, 'lms.provenance.backfill', `${t} backfill`);
        const id2 = '20000000-0000-4000-8000-000000000002';
        assert.match(
          (await reject(db.query(`INSERT INTO public.${t} (id, tenant_id) VALUES ($1, $2)`, [id2, T]))) ?? '',
          /null value in column "operation_id"/,
          `${t} requires operation_id`,
        );
        assert.match(
          (await reject(
            db.query(`INSERT INTO public.${t} (id, tenant_id, operation_id) VALUES ($1, $2, ' ')`, [id2, T]),
          )) ?? '',
          /check constraint/,
          `${t} rejects blank operation_id`,
        );
        const idx = await db.query(
          `SELECT 1 FROM pg_indexes WHERE tablename = $1 AND indexdef LIKE '%operation_id%'`,
          [t],
        );
        assert.equal(idx.rows.length, 1, `${t} operation index`);
      }
    }
  }
});

test('FR-004: the content-publication aggregates gain provenance over the real 20261110124334 migration', async () => {
  const db = await pg(`
    CREATE TABLE public.tenants (id uuid PRIMARY KEY);
    CREATE TABLE public.organizations (id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id),
      CONSTRAINT idx_organizations_tenant_org_identity UNIQUE (tenant_id, id));
    CREATE TABLE public.classes (id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid NOT NULL);
    CREATE TABLE public.course_materials (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL, organization_id uuid NOT NULL, course_id uuid, subject_id uuid,
      class_id uuid REFERENCES public.classes(id), material_type varchar(50) NOT NULL,
      title varchar(500) NOT NULL, description text, file_url text, external_url text,
      uploaded_by uuid NOT NULL, visibility varchar(50) DEFAULT 'students_only');`);
  await db.exec(await read('20261110124334_lms_content_publication_capability.sql'));
  await db.exec(await read(BUMP));
  const file = PROVENANCE.find((f) => f.includes('content_publication'));
  await db.exec(await read(file));
  for (const t of altered(await read(file)).keys()) {
    const cols = await db.query(
      `SELECT column_name, is_nullable, column_default FROM information_schema.columns
        WHERE table_name = $1 AND column_name IN ('version_no', 'operation_id') ORDER BY 1`,
      [t],
    );
    assert.deepEqual(
      cols.rows.map((r) => [r.column_name, r.is_nullable, r.column_default]),
      [
        ['operation_id', 'NO', null],
        ['version_no', 'NO', '1'],
      ],
      t,
    );
  }
});

const ACCOMMODATION_BASE = `
  CREATE TABLE public.lms_accommodation_partitions (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
  CREATE TABLE public.lms_assignment_policy_versions (id uuid PRIMARY KEY, tenant_id uuid NOT NULL,
    accommodation_rule_ref text NOT NULL CHECK (btrim(accommodation_rule_ref) <> ''));
  CREATE TABLE public.lms_quiz_policy_versions (id uuid PRIMARY KEY, tenant_id uuid NOT NULL,
    accommodation_policy_ref text NOT NULL CHECK (btrim(accommodation_policy_ref) <> ''));
  INSERT INTO public.lms_accommodation_partitions VALUES ('${P}', '${T}');`;

test('FR-004 / feature 71: accommodation refs become uuid pointers into lms_accommodation_partitions', async () => {
  const db = await pg(`${ACCOMMODATION_BASE}
    INSERT INTO public.lms_assignment_policy_versions VALUES ('${P}', '${T}', '${P}');
    INSERT INTO public.lms_quiz_policy_versions VALUES ('${P}', '${T}', '${P}');`);
  await db.exec(await read(ACCOMMODATION));
  for (const [t, c] of [
    ['lms_assignment_policy_versions', 'accommodation_rule_ref'],
    ['lms_quiz_policy_versions', 'accommodation_policy_ref'],
  ]) {
    const type = await db.query(
      `SELECT data_type FROM information_schema.columns WHERE table_name = $1 AND column_name = $2`,
      [t, c],
    );
    assert.equal(type.rows[0].data_type, 'uuid');
    const other = '30000000-0000-4000-8000-000000000009';
    assert.match(
      (await reject(db.query(`INSERT INTO public.${t} VALUES ($1, $2, $1)`, [other, T]))) ?? '',
      /foreign key/,
    );
  }
});

test('FR-004: a free-text or cross-tenant accommodation ref aborts the migration (fail closed)', async () => {
  for (const seed of [
    `INSERT INTO public.lms_assignment_policy_versions VALUES ('${P}', '${T}', 'extra time 25%');`,
    `INSERT INTO public.lms_quiz_policy_versions VALUES ('${P}', '${T2}', '${P}');`,
  ]) {
    const db = await pg(`${ACCOMMODATION_BASE}\n${seed}`);
    assert.match(
      (await reject(db.exec(await read(ACCOMMODATION)))) ?? '',
      /not a same-tenant lms_accommodation_partitions id/,
    );
  }
});

test('FR-004: the re-created journey backfill compiles and names its operation on every receipt', async () => {
  const sql = await read(BACKFILL_FN);
  assert.match(sql, /assignment_version,\n\s+operation_id\)/);
  assert.match(sql, /'lms\.assignment\.journey-backfill'/);
  const db = await pg();
  await db.exec(sql);
  const fn = await db.query(
    `SELECT 1 FROM pg_proc WHERE proname = 'lms_assignment_journey_backfill_batch'`,
  );
  assert.equal(fn.rows.length, 1);
});
