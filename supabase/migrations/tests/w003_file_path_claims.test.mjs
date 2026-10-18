import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const migration = readFileSync(
  join(
    import.meta.dirname,
    '..',
    '20260817011000_file_upload_path_claims.sql',
  ),
  'utf8',
);

test('file paths stay claimed across live and deleted records', () => {
  assert.match(
    migration,
    /UNIQUE\s*\(tenant_id,\s*path\)/i,
    'the invariant must cover every row, not only live rows',
  );
  assert.doesNotMatch(migration, /WHERE\s+deleted_at\s+IS\s+NULL/i);
  assert.match(migration, /first_deleted_at[\s\S]*UPDATE public\.file_records/i);
  assert.match(migration, /DELETE FROM public\.file_records/i);
});

test('confirmation intents are server-owned, expiring, and one-use', () => {
  assert.match(migration, /CREATE TABLE public\.file_upload_intents/i);
  assert.match(migration, /requested_by\s+uuid\s+NOT NULL/i);
  assert.match(migration, /expires_at\s+timestamptz\s+NOT NULL/i);
  assert.match(migration, /consumed_at\s+timestamptz/i);
  assert.match(
    migration,
    /REVOKE ALL ON TABLE public\.file_upload_intents FROM anon, authenticated/i,
  );
});
