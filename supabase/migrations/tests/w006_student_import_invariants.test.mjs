import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const migrationName =
  '20260817001000_w006_live_student_profile_uniqueness.sql';

async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE students (
      id text PRIMARY KEY,
      tenant_id text NOT NULL,
      profile_id text,
      deleted_at timestamptz
    );
  `);
  await db.exec(await readFile(join(migrations, migrationName), 'utf8'));
  return db;
}

test('W006 atomically rejects two live students for one tenant profile', async () => {
  const db = await setup();
  try {
    await db.exec(`
      INSERT INTO students VALUES
        ('winner-tag', 'tenant-a', 'profile-shared-tag', NULL);
    `);
    await assert.rejects(
      db.exec(`
        INSERT INTO students VALUES
          ('loser-tag', 'tenant-a', 'profile-shared-tag', NULL);
      `),
      (error) => error.code === '23505',
    );
    const rows = await db.query(`
      SELECT id FROM students
      WHERE tenant_id = 'tenant-a' AND profile_id = 'profile-shared-tag'
        AND deleted_at IS NULL
    `);
    assert.equal(rows.rows.length, 1);
    assert.equal(rows.rows[0].id, 'winner-tag');
  } finally {
    await db.close();
  }
});

test('W006 preserves soft-deleted history, cross-tenant links and null profiles', async () => {
  const db = await setup();
  try {
    await db.exec(`
      INSERT INTO students VALUES
        ('live-a-tag', 'tenant-a', 'profile-tag', NULL),
        ('deleted-a-tag', 'tenant-a', 'profile-tag', now()),
        ('live-b-tag', 'tenant-b', 'profile-tag', NULL),
        ('no-profile-1-tag', 'tenant-a', NULL, NULL),
        ('no-profile-2-tag', 'tenant-a', NULL, NULL);
    `);
    const rows = await db.query('SELECT id FROM students ORDER BY id');
    assert.equal(rows.rows.length, 5);
    assert.deepEqual(
      rows.rows.map((row) => row.id),
      [
        'deleted-a-tag',
        'live-a-tag',
        'live-b-tag',
        'no-profile-1-tag',
        'no-profile-2-tag',
      ],
    );
  } finally {
    await db.close();
  }
});
