import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync(
  'supabase/migrations/20260817021000_w008_hod_authority_and_scoping.sql',
  'utf8',
);

assert.match(
  sql,
  /ALTER TABLE public\.announcements[\s\S]*ADD COLUMN IF NOT EXISTS organization_id uuid[\s\S]*REFERENCES public\.organizations\(id\) ON DELETE RESTRICT/i,
);
assert.match(
  sql,
  /ON public\.announcements \(tenant_id, organization_id, created_at DESC\)/i,
);
assert.doesNotMatch(sql, /UPDATE\s+public\.announcements/i);
assert.doesNotMatch(sql, /organization_id\s+SET\s+NOT\s+NULL/i);

console.log('PASS: announcement organization scope is durable without guessing legacy ownership');
