import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const path = new URL(
  '../20260822150000_parental_consent_natural_key.sql',
  import.meta.url,
);
const sql = readFileSync(path, 'utf8');

test('deduplicates the complete parental-consent natural key before uniqueness', () => {
  const partition =
    /PARTITION BY\s+tenant_id,\s*parent_id,\s*student_id,\s*consent_type/i;
  assert.match(sql, partition);
  assert.match(sql, /DELETE FROM public\.parental_consents/i);
  assert.ok(
    sql.indexOf('DELETE FROM public.parental_consents') <
      sql.indexOf('CREATE UNIQUE INDEX'),
  );
});

test('installs the exact non-null parent natural-key arbiter', () => {
  assert.match(
    sql,
    /CREATE UNIQUE INDEX IF NOT EXISTS\s+uq_parental_consents_tenant_parent_student_type/i,
  );
  assert.match(
    sql,
    /\(tenant_id,\s*parent_id,\s*student_id,\s*consent_type\)/i,
  );
  assert.match(sql, /WHERE parent_id IS NOT NULL/i);
});
