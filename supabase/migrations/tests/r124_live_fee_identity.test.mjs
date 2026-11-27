import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migration = await readFile(
  join(here, '..', '20260824180000_unique_live_fee_structure_identity.sql'),
  'utf8',
);
const tenant = '10000000-0000-4000-8000-000000000001';
const year = '20000000-0000-4000-8000-000000000001';

async function database() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE public.fee_structures (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL,
      organization_id uuid,
      academic_year_id uuid NOT NULL,
      grade_level_id uuid,
      name text NOT NULL,
      category text NOT NULL,
      is_active boolean NOT NULL DEFAULT true,
      deleted_at timestamptz
    );
  `);
  return db;
}

function insert(name, extraColumn = '', extraValue = '') {
  const column = extraColumn ? `, ${extraColumn}` : '';
  const value = extraValue ? `, ${extraValue}` : '';
  return `INSERT INTO public.fee_structures
    (tenant_id, academic_year_id, name, category${column})
    VALUES ('${tenant}', '${year}', '${name}', 'Tuition'${value})`;
}

test('R124 arbitrates normalized active fee identities', async () => {
  const db = await database();
  try {
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(insert('Term One'));
    await assert.rejects(
      db.exec(insert('  TERM ONE  ')),
      (error) => error.code === '23505',
    );
    await db.exec(insert('Term One', 'is_active', 'false'));
    await db.exec(
      insert('Term One', 'deleted_at', "'2026-01-01T00:00:00Z'"),
    );
  } finally {
    await db.close();
  }
});

test('R124 refuses to guess between legacy duplicate fee identities', async () => {
  const db = await database();
  try {
    await db.exec(insert('Term One'));
    await db.exec(insert(' term one '));
    await assert.rejects(
      db.exec(migration),
      /duplicate active fee identities block the live fee uniqueness constraint/,
    );
  } finally {
    await db.close();
  }
});
