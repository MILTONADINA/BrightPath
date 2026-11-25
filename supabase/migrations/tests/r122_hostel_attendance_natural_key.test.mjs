import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = join(
  here,
  '..',
  '20260822140000_hostel_attendance_natural_key.sql',
);

const schema = `
  CREATE TABLE public.hostel_attendance (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    student_id uuid NOT NULL,
    date date NOT NULL,
    status text NOT NULL,
    marked_at timestamptz NOT NULL DEFAULT now()
  );
`;
const row = `
  ('10000000-0000-4000-8000-000000000001',
   '20000000-0000-4000-8000-000000000001', '2026-08-22', 'present')
`;

test('migration installs the hostel-attendance natural-key arbiter', async () => {
  const db = new PGlite();
  await db.exec(schema);
  await db.exec(await readFile(migrationPath, 'utf8'));
  await db.exec(`
    INSERT INTO hostel_attendance (tenant_id, student_id, date, status)
    VALUES ${row};
  `);
  await assert.rejects(
    db.exec(`
      INSERT INTO hostel_attendance (tenant_id, student_id, date, status)
      VALUES ${row};
    `),
    /unique|duplicate/i,
  );
  await db.close();
});

test('migration fails closed instead of silently deleting legacy conflicts', async () => {
  const db = new PGlite();
  await db.exec(schema);
  await db.exec(`
    INSERT INTO hostel_attendance (tenant_id, student_id, date, status)
    VALUES ${row}, ${row};
  `);
  await assert.rejects(
    db.exec(await readFile(migrationPath, 'utf8')),
    /contains duplicate/i,
  );
  await db.close();
});

test('service keeps the removed in-place attendance overwrite out of the legacy read path', async () => {
  // US-06.4 / FR-004 (BP-BOARDING-ROLL-CALL-001): the legacy POST /boarding/attendance
  // was removed because its ON CONFLICT DO UPDATE on (tenant_id, student_id, date)
  // silently replaced an earlier mark for the day. The roll call is now the only
  // per-learner mark, so the warden dashboard helper must stay a scoped read: the
  // natural-key arbiter from 20260822140000 still protects the legacy rows, but no
  // service may resurrect the overwriting upsert against it.
  const source = await readFile(
    join(
      here,
      '..',
      '..',
      '..',
      'backend',
      'src',
      'boarding',
      'boarding-warden-dashboard.helper.ts',
    ),
    'utf8',
  );
  assert.match(source, /FROM public\.hostel_attendance/);
  assert.doesNotMatch(source, /ON CONFLICT \(tenant_id, student_id, date\)/);
  assert.doesNotMatch(source, /DO UPDATE SET status = EXCLUDED\.status/);
  assert.doesNotMatch(source, /SELECT id FROM public\.hostel_attendance/);
});
