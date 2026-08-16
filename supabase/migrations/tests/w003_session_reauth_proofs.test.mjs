import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const sql = readFileSync(
  join(import.meta.dirname, '..', '20260817012000_session_bound_reauth_proofs.sql'),
  'utf8',
);

test('step-up freshness is keyed by tenant, actor, and Supabase session', () => {
  assert.match(sql, /PRIMARY KEY \(tenant_id, user_id, session_id\)/i);
  assert.match(sql, /authenticated_at\s+timestamptz\s+NOT NULL/i);
  assert.match(sql, /method\s+text\s+NOT NULL/i);
});

test('clients cannot forge or directly inspect proof rows', () => {
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/i);
  assert.match(
    sql,
    /REVOKE ALL ON TABLE public\.session_reauth_proofs FROM anon, authenticated/i,
  );
});
