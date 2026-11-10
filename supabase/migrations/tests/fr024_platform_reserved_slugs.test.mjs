import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// feature-36 O-36-3 / FR-024: the reserved-slug catalogue is closed-class
// PLATFORM_CATALOGUE data. Proven in-process against a fresh PGlite.
const here = dirname(fileURLToPath(import.meta.url));
const migration = join(
  here,
  '..',
  '20261110123604_platform_reserved_slugs.sql',
);

test('FR-024 platform_reserved_slugs is RLS-enabled, seeded and format-checked', async () => {
  const db = new PGlite();
  await db.exec(`CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;`);
  const sql = await readFile(migration, 'utf8');
  await db.exec(sql);

  const rls = await db.query(
    `SELECT relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relname = 'platform_reserved_slugs'`,
  );
  assert.equal(rls.rows[0].relrowsecurity, true);

  const seeded = await db.query(
    `SELECT slug FROM public.platform_reserved_slugs ORDER BY slug`,
  );
  assert.deepEqual(
    seeded.rows.map((row) => row.slug),
    [
      'admin',
      'api',
      'app',
      'auth',
      'billing',
      'mail',
      'platform',
      'status',
      'support',
      'www',
    ],
  );

  await assert.rejects(
    db.query(
      `INSERT INTO public.platform_reserved_slugs (slug) VALUES ('Bad_Slug')`,
    ),
  );
  await assert.rejects(
    db.query(
      `INSERT INTO public.platform_reserved_slugs (slug, catalogue_class)
       VALUES ('ok-word', 'TENANT')`,
    ),
  );
  await db.close();
});

test('FR-024 re-applying the reserved-slug migration keeps the seeded set', async () => {
  const db = new PGlite();
  await db.exec(`CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;`);
  const sql = await readFile(migration, 'utf8');
  await db.exec(sql);
  await db.exec(sql);

  const count = await db.query(
    `SELECT count(*)::int AS n FROM public.platform_reserved_slugs`,
  );
  assert.equal(count.rows[0].n, 10);
  await db.close();
});
