import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BP-TENANT-SLUG-CLAIM-001 / FR-024 (CTO round 2026-11-10): the country and
// route-segment reserved words are seeded into PLATFORM_CATALOGUE data. Proven
// in-process against a fresh PGlite that applies both migrations in order.
const here = dirname(fileURLToPath(import.meta.url));
const migrations = [
  '20261110123604_platform_reserved_slugs.sql',
  '20261110124221_platform_reserved_slug_seed.sql',
].map((name) => join(here, '..', name));

async function migrated() {
  const db = new PGlite();
  await db.exec(`CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;`);
  for (const path of migrations) {
    await db.exec(await readFile(path, 'utf8'));
  }
  return db;
}

async function hasSlug(db, slug) {
  const r = await db.query(
    `SELECT 1 FROM public.platform_reserved_slugs WHERE slug = $1`,
    [slug],
  );
  return r.rows.length === 1;
}

test('BP-TENANT-SLUG-CLAIM-001 seeds every ISO 3166-1 alpha-2 code, lower-case', async () => {
  const db = await migrated();
  // Spot-check across regions, including codes that are also AU countries and
  // the Western Sahara code that the AU short name does not cover.
  for (const code of ['ke', 'ng', 'za', 'eg', 'eh', 'ss', 'us', 'zw', 'aq']) {
    assert.equal(await hasSlug(db, code), true, `${code} must be reserved`);
  }
  // Exceptionally reserved or deprecated codes are not seeded.
  for (const code of ['eu', 'uk', 'xk', 'zz', 'hv']) {
    assert.equal(await hasSlug(db, code), false, `${code} must not be seeded`);
  }
  await db.close();
});

test('BP-TENANT-SLUG-CLAIM-001 seeds the AU member short names, slugified', async () => {
  const db = await migrated();
  for (const slug of [
    'kenya',
    'cabo-verde',
    'eswatini',
    'cote-d-ivoire',
    'sao-tome-and-principe',
    'democratic-republic-of-the-congo',
    'south-sudan',
  ]) {
    assert.equal(await hasSlug(db, slug), true, `${slug} must be reserved`);
  }
  await db.close();
});

test('BP-TENANT-SLUG-CLAIM-001 seeds the top-level route segments the portal and backend serve', async () => {
  const db = await migrated();
  for (const slug of ['students', 'staff', 'platform-admin', 'finance']) {
    assert.equal(await hasSlug(db, slug), true, `${slug} must be reserved`);
  }
  await db.close();
});

test('BP-TENANT-SLUG-CLAIM-001 every seeded word is a valid catalogue slug and the seed is idempotent', async () => {
  const db = await migrated();
  const invalid = await db.query(
    `SELECT slug FROM public.platform_reserved_slugs
     WHERE slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' OR char_length(slug) NOT BETWEEN 2 AND 63`,
  );
  assert.deepEqual(invalid.rows, []);

  const before = await db.query(
    `SELECT count(*)::int AS n FROM public.platform_reserved_slugs`,
  );
  // Re-apply the seed migration: no duplicate rows, no changed count.
  await db.exec(await readFile(migrations[1], 'utf8'));
  const after = await db.query(
    `SELECT count(*)::int AS n FROM public.platform_reserved_slugs`,
  );
  assert.equal(after.rows[0].n, before.rows[0].n);
  assert.equal(before.rows[0].n, 10 + 420);
  await db.close();
});
