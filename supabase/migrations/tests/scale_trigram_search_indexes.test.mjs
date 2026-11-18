import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';

// SCALE-3 (INV-SCALE-002): applies 20261118150000_scale_trigram_search_indexes.sql
// to in-process PGlite over synthetic growing tables and proves the V1
// case-insensitive lookups (recovery/invitation `email ILIKE`, assessment
// `name ILIKE %term%`) are served by an index rather than a full scan.
const here = dirname(fileURLToPath(import.meta.url));
const migration = join(here, '..', '20261118150000_scale_trigram_search_indexes.sql');
const ROWS = 20000;

const db = new PGlite({ extensions: { pg_trgm } });
after(() => db.close());

async function plan(sql) {
  const r = await db.query(`EXPLAIN ${sql}`);
  return r.rows.map((x) => x['QUERY PLAN']).join('\n');
}

test('SCALE-3-trgm: setup', async () => {
  await db.exec(`
    CREATE SCHEMA IF NOT EXISTS extensions;
    CREATE TABLE public.users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email varchar(255) NOT NULL UNIQUE,
      status text NOT NULL DEFAULT 'active', deleted_at timestamptz, tenant_id uuid);
    CREATE TABLE public.assessments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL,
      name varchar(255) NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
    INSERT INTO public.users (email) SELECT 'staff' || g || '@school' || (g % 40) || '.example' FROM generate_series(1, ${ROWS}) g;
    INSERT INTO public.assessments (tenant_id, name) SELECT md5('t' || (g % 50))::uuid, 'Term ' || (g % 3) || ' quiz ' || g FROM generate_series(1, ${ROWS}) g;
  `);
  await db.exec(await readFile(migration, 'utf8'));
  await db.exec('ANALYZE');
});

test('SCALE-3-trgm: recovery mailbox ILIKE uses the email trigram index, not a scan', async () => {
  const p = await plan(
    `SELECT id FROM public.users WHERE email ILIKE 'staff777@school17.example' AND deleted_at IS NULL AND status = 'active' LIMIT 1`,
  );
  assert.match(p, /idx_users_email_trgm/, p);
  assert.doesNotMatch(p, /Seq Scan on users/, p);
});

test('SCALE-3-trgm: assessment infix search uses the name trigram index, not a scan', async () => {
  const p = await plan(`SELECT id FROM public.assessments WHERE name ILIKE '%quiz 1234%'`);
  assert.match(p, /idx_assessments_name_trgm/, p);
  assert.doesNotMatch(p, /Seq Scan on assessments/, p);
});
