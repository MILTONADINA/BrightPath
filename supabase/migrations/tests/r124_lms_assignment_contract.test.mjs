import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../../../', import.meta.url);

test('assignment type and term have one migration-backed Prisma contract', async () => {
  const [migration, schema] = await Promise.all([
    readFile(
      new URL(
        'supabase/migrations/20260825131500_add_lms_assignment_type_term.sql',
        root,
      ),
      'utf8',
    ),
    readFile(new URL('backend/prisma/schema.prisma', root), 'utf8'),
  ]);

  assert.match(migration, /ADD COLUMN IF NOT EXISTS assignment_type varchar\(100\)/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS term_id uuid/);
  assert.match(
    migration,
    /FOREIGN KEY \(term_id\) REFERENCES public\.terms\(id\) ON DELETE RESTRICT/,
  );
  assert.match(migration, /idx_lms_assignments_term_id/);
  assert.match(schema, /assignment_type\s+String\?\s+@db\.VarChar\(100\)/);
  assert.match(schema, /term_id\s+String\?\s+@db\.Uuid/);
  assert.match(
    schema,
    /terms\s+terms\?\s+@relation\(fields: \[term_id\], references: \[id\], onDelete: Restrict/,
  );
});
