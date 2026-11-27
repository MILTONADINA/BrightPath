import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const migration = readFileSync(
  join(
    import.meta.dirname,
    '..',
    '20260817012500_user_session_token_uniqueness.sql',
  ),
  'utf8',
);

test('one user cannot retain duplicate rows for the same Supabase session', () => {
  assert.match(
    migration,
    /UNIQUE\s*\(user_id,\s*session_token\)/i,
    'the database must serialize concurrent first-request recording',
  );
  assert.match(migration, /DELETE FROM public\.user_sessions/i);
});

test('historical deduplication preserves a terminal revocation', () => {
  assert.match(
    migration,
    /bool_or\(is_active IS NOT TRUE OR ended_at IS NOT NULL\)/i,
  );
  assert.match(
    migration,
    /CASE WHEN survivors\.has_terminal THEN false ELSE true END/i,
  );
  assert.match(migration, /min\(ended_at\) FILTER/i);
});
