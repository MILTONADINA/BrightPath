// Run: node --test supabase/migrations/tests/library_custody_append_only.test.mjs
// FR-008 (BP-LIBRARY-CUSTODY-001): applies the real migration to in-process
// Postgres (PGlite) over the custody, return-fact and conflict tables and checks
// that a direct UPDATE or DELETE is refused, an INSERT still works, and a row
// still goes away with its parent through the foreign-key cascade.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');
const migrationName = (await readdir(migrationsDir)).find((name) =>
  name.endsWith('_library_custody_append_only.sql'),
);

const TENANT = '10000000-0000-4000-8000-000000000001';
const COPY = '30000000-0000-4000-8000-000000000001';
const LOAN = '40000000-0000-4000-8000-000000000001';
const ACTOR = '50000000-0000-4000-8000-000000000001';
const INTENT = '60000000-0000-4000-8000-000000000001';

// Column names and constraints from the library migrations (copies, return
// facts, intent conflicts). The tenant foreign key is kept so the cascade path
// is the real one.
const schema = `
  CREATE TABLE public.tenants (id UUID PRIMARY KEY);
  CREATE TABLE public.library_copies (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE
  );
  CREATE TABLE public.library_borrowings (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE
  );
  CREATE TABLE public.library_copy_custody (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    copy_id UUID NOT NULL REFERENCES public.library_copies(id) ON DELETE CASCADE,
    version INTEGER NOT NULL,
    event VARCHAR(20) NOT NULL,
    condition VARCHAR(20) NOT NULL,
    recorded_by UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT library_copy_custody_version_key UNIQUE (copy_id, version)
  );
  CREATE TABLE public.library_return_facts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    borrowing_id UUID NOT NULL REFERENCES public.library_borrowings(id),
    returned_date DATE NOT NULL,
    condition_disputed BOOLEAN NOT NULL DEFAULT false,
    recorded_by UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE TABLE public.library_intent_conflicts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    operation VARCHAR(60) NOT NULL,
    intent_id UUID NOT NULL,
    digest VARCHAR(64) NOT NULL,
    resource_id UUID NOT NULL,
    reason VARCHAR(40) NOT NULL,
    status VARCHAR(12) NOT NULL DEFAULT 'CONFLICTED',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  INSERT INTO public.tenants (id) VALUES ('${TENANT}');
  INSERT INTO public.library_copies (id, tenant_id) VALUES ('${COPY}', '${TENANT}');
  INSERT INTO public.library_borrowings (id, tenant_id) VALUES ('${LOAN}', '${TENANT}');
`;

const rows = {
  library_copy_custody: `INSERT INTO public.library_copy_custody
      (tenant_id, copy_id, version, event, condition, recorded_by)
      VALUES ('${TENANT}', '${COPY}', 2, 'loaned', 'good', '${ACTOR}')`,
  library_return_facts: `INSERT INTO public.library_return_facts
      (tenant_id, borrowing_id, returned_date, recorded_by)
      VALUES ('${TENANT}', '${LOAN}', '2026-11-10', '${ACTOR}')`,
  library_intent_conflicts: `INSERT INTO public.library_intent_conflicts
      (tenant_id, operation, intent_id, digest, resource_id, reason)
      VALUES ('${TENANT}', 'copy.loan', '${INTENT}', 'abc', '${COPY}', 'copy_on_loan')`,
};

const updates = {
  library_copy_custody: `UPDATE public.library_copy_custody SET condition = 'poor'`,
  library_return_facts: `UPDATE public.library_return_facts SET condition_disputed = true`,
  library_intent_conflicts: `UPDATE public.library_intent_conflicts SET reason = 'copy_reserved'`,
};

async function freshDb(t) {
  assert.ok(migrationName, 'the custody append-only migration must exist');
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(schema);
  await db.exec(await readFile(join(migrationsDir, migrationName), 'utf8'));
  return db;
}

for (const table of Object.keys(rows)) {
  test(`FR-008: ${table} accepts an insert but refuses a direct update`, async (t) => {
    const db = await freshDb(t);
    await db.exec(rows[table]);
    await assert.rejects(
      () => db.exec(updates[table]),
      new RegExp(`${table} is append-only`),
    );
    const count = await db.query(`SELECT count(*)::int AS n FROM public.${table}`);
    assert.equal(count.rows[0].n, 1);
  });

  test(`FR-008: ${table} refuses a direct delete and keeps the row`, async (t) => {
    const db = await freshDb(t);
    await db.exec(rows[table]);
    await assert.rejects(
      () => db.exec(`DELETE FROM public.${table}`),
      new RegExp(`${table} is append-only`),
    );
    const count = await db.query(`SELECT count(*)::int AS n FROM public.${table}`);
    assert.equal(count.rows[0].n, 1);
  });
}

test('FR-008: custody rows still go away with their tenant through the foreign-key cascade', async (t) => {
  const db = await freshDb(t);
  for (const sql of Object.values(rows)) await db.exec(sql);
  await db.exec(`DELETE FROM public.tenants WHERE id = '${TENANT}'`);
  for (const table of Object.keys(rows)) {
    const count = await db.query(`SELECT count(*)::int AS n FROM public.${table}`);
    assert.equal(count.rows[0].n, 0, `${table} follows its tenant`);
  }
});

test('FR-008: the same version of one copy cannot be appended twice', async (t) => {
  const db = await freshDb(t);
  await db.exec(rows.library_copy_custody);
  await assert.rejects(
    () => db.exec(rows.library_copy_custody),
    /library_copy_custody_version_key/,
  );
});

test('FR-008: re-applying the migration is a no-op', async (t) => {
  const db = await freshDb(t);
  await db.exec(await readFile(join(migrationsDir, migrationName), 'utf8'));
  await db.exec(rows.library_copy_custody);
  await assert.rejects(
    () => db.exec(updates.library_copy_custody),
    /append-only/,
  );
});
