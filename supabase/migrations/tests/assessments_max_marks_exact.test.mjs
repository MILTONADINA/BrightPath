// Run: node --test supabase/migrations/tests/assessments_max_marks_exact.test.mjs
// Applies the real assessments_max_marks_exact migration to in-process Postgres (PGlite) and
// proves the FR-006 expand: legacy maxima are backfilled exactly, the exact column is required
// and positive, and a legacy non-positive maximum stops the migration instead of being rewritten.
// Each test is named after its spec row id (features/feature-02-academic-structure.md).
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');

const TENANT = '10000000-0000-4000-8000-000000000001';

// Only the columns the migration reads or the constraints it adds are declared here.
const baseSchema = `
  CREATE TABLE public.assessments (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL,
    max_marks integer NOT NULL DEFAULT 100
  );
`;

const migrationFile = async () =>
  (await readdir(migrationsDir)).find((name) =>
    /^\d{14}_assessments_max_marks_exact\.sql$/.test(name),
  );

async function dbWithLegacyRows(rows) {
  const db = new PGlite();
  await db.exec(baseSchema);
  for (const [id, max] of rows) {
    await db.query(
      'INSERT INTO public.assessments (id, tenant_id, max_marks) VALUES ($1, $2, $3)',
      [id, TENANT, max],
    );
  }
  return db;
}

async function applyMigration(db) {
  await db.exec(await readFile(join(migrationsDir, await migrationFile()), 'utf8'));
}

test('FR-006: legacy whole-number maxima are backfilled into max_marks_exact unchanged', async () => {
  const db = await dbWithLegacyRows([
    ['20000000-0000-4000-8000-000000000001', 50],
    ['20000000-0000-4000-8000-000000000002', 100],
  ]);
  await applyMigration(db);
  const { rows } = await db.query(
    'SELECT id, max_marks, max_marks_exact::text AS exact FROM public.assessments ORDER BY max_marks',
  );
  assert.deepEqual(
    rows.map((row) => [row.max_marks, row.exact]),
    [
      [50, '50.0000'],
      [100, '100.0000'],
    ],
  );
  await db.close();
});

test('FR-006: the migration refuses a legacy non-positive maximum instead of rewriting it', async () => {
  const db = await dbWithLegacyRows([['20000000-0000-4000-8000-000000000003', 0]]);
  await assert.rejects(applyMigration(db), /non-positive or NULL max_marks/);
  await db.close();
});

test('FR-006: max_marks_exact is required and must be positive for every new row', async () => {
  const db = await dbWithLegacyRows([]);
  await applyMigration(db);
  await assert.rejects(
    db.query(
      "INSERT INTO public.assessments (id, tenant_id, max_marks) VALUES ('20000000-0000-4000-8000-000000000004', $1, 40)",
      [TENANT],
    ),
    /null value in column "max_marks_exact"/,
  );
  await assert.rejects(
    db.query(
      "INSERT INTO public.assessments (id, tenant_id, max_marks, max_marks_exact) VALUES ('20000000-0000-4000-8000-000000000005', $1, 40, 0)",
      [TENANT],
    ),
    /assessments_max_marks_exact_positive/,
  );
  await db.close();
});
