import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// INV-CONTRACT-035: the import-outcome producer is idempotent per (tenant, job)
// through this partial unique index. These cases run the real migration SQL
// against a real PostgreSQL engine (pglite), not a mocked Prisma client.
const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = join(
  here,
  '..',
  '20261019230000_audit_logs_import_job_unique.sql',
);

const schema = `
  CREATE TABLE public.audit_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid,
    action varchar(255) NOT NULL,
    resource_type varchar(100) NOT NULL,
    resource_id uuid
  );
`;
const T1 = '20000000-0000-4000-8000-000000000001';
const T2 = '20000000-0000-4000-8000-000000000002';
const JOB = '10000000-0000-4000-8000-000000000001';

const insert = (db, tenant, action, type, resource) =>
  db.query(
    `INSERT INTO audit_logs (tenant_id, action, resource_type, resource_id)
     VALUES ($1, $2, $3, $4)`,
    [tenant, action, type, resource],
  );

async function migrated() {
  const db = new PGlite();
  await db.exec(schema);
  await db.exec(await readFile(migrationPath, 'utf8'));
  return db;
}

test('a second import outcome for the same (tenant, job) violates the index', async () => {
  const db = await migrated();
  await insert(db, T1, 'import_staff', 'import', JOB);
  await assert.rejects(
    insert(db, T1, 'import_staff', 'import', JOB),
    /unique|duplicate/i,
  );
  await db.close();
});

test('the same job id in another tenant is not a conflict', async () => {
  const db = await migrated();
  await insert(db, T1, 'import_staff', 'import', JOB);
  await insert(db, T2, 'import_staff', 'import', JOB);
  await db.close();
});

test('rows outside the import discriminant are unconstrained', async () => {
  const db = await migrated();
  await insert(db, T1, 'client.reported', 'import', JOB);
  await insert(db, T1, 'client.reported', 'import', JOB);
  await insert(db, T1, 'import_staff', 'student', JOB);
  await insert(db, T1, 'import_staff', 'student', JOB);
  await insert(db, T1, 'import_staff', 'import', null);
  await insert(db, T1, 'import_staff', 'import', null);
  await db.close();
});

// `_` is a LIKE wildcard. The index predicate escapes it (`import\_%`), so an
// action such as `importXstaff` is not an import outcome and stays
// unconstrained; an unescaped `import_%` would wrongly constrain it.
test('the index predicate treats the underscore literally, not as a wildcard', async () => {
  const db = await migrated();
  await insert(db, T1, 'importXstaff', 'import', JOB);
  await insert(db, T1, 'importXstaff', 'import', JOB);
  const unescaped = await db.query(
    `SELECT 'importXstaff' LIKE 'import_%' AS wild,
            'importXstaff' LIKE 'import\\_%' AS literal`,
  );
  assert.deepEqual(unescaped.rows[0], { wild: true, literal: false });
  await db.close();
});

test('migration fails loudly on pre-existing duplicates instead of deleting audit rows', async () => {
  const db = new PGlite();
  await db.exec(schema);
  await insert(db, T1, 'import_staff', 'import', JOB);
  await insert(db, T1, 'import_students', 'import', JOB);
  await assert.rejects(
    db.exec(await readFile(migrationPath, 'utf8')),
    /unique|duplicate/i,
  );
  const { rows } = await db.query('SELECT count(*)::int AS n FROM audit_logs');
  assert.equal(rows[0].n, 2);
  await db.close();
});

test('re-running the migration is a no-op', async () => {
  const db = await migrated();
  await db.exec(await readFile(migrationPath, 'utf8'));
  await db.close();
});
