// Migration DDL contracts moved out of backend/src (INV-VERIFY-010): the
// backend-only receipt mount has no supabase/migrations. Assertions are copied
// verbatim from the backend specs named in each describe block.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { migration } from './repo.mjs';

// was backend/src/organization/organization-sc-003-leaf-type.spec.ts
describe('SC-003 organization leaf type constraint', () => {
  const sql = migration('20261117180000_organization_leaf_type_check.sql');

  it('SC-003 rejects any authorization type other than school or group on write', () => {
    assert.match(
      sql,
      /ADD CONSTRAINT organizations_authorization_type_chk\s+CHECK \(type IN \('school', 'group'\)\) NOT VALID/,
    );
    assert.match(sql, /UPDATE organizations SET type = 'school' WHERE type NOT IN \('school', 'group'\)/);
    assert.match(sql, /UPDATE schools s\s+SET type = o\.type/);
    assert.match(sql, /VALIDATE CONSTRAINT organizations_authorization_type_chk/);
  });
});

// was backend/src/timetable/FR-005.exclude-constraint.spec.ts
describe('FR-005 exclusion constraint is declared in SQL', () => {
  const sql = migration('20261110124353_timetable_versions_tables.sql');

  it('FR-005 EXCLUDE USING gist covers tenant, kind, resource and range while the claim is live', () => {
    const body = sql.slice(sql.indexOf('CREATE TABLE IF NOT EXISTS public.timetable_reservations'));
    for (const s of [
      'CONSTRAINT timetable_reservations_no_overlap EXCLUDE USING gist',
      'tenant_id WITH =',
      'resource_kind WITH =',
      'resource_id WITH =',
      'during WITH &&',
      'WHERE (released_at IS NULL)',
      'ENABLE ROW LEVEL SECURITY',
    ]) assert.ok(body.includes(s), s);
  });
});

// was backend/src/timetable/FR-017.withdraw-never-promotes.spec.ts
function functionBody(sql, name) {
  const start = sql.indexOf(`FUNCTION public.${name}(`);
  assert.ok(start > -1, `${name} present`);
  const end = sql.indexOf('\n$$;', start);
  return sql.slice(start, end);
}

describe('FR-017 withdraw never promotes a version', () => {
  const sql = migration('20261110124354_timetable_versions_functions.sql');

  it('FR-017 the withdraw function inserts a withdrawal fact and no timetable version', () => {
    const body = functionBody(sql, 'timetable_version_withdraw');
    assert.ok(body.includes('INSERT INTO public.timetable_withdrawals'));
    assert.ok(!body.includes('INSERT INTO public.timetable_versions'));
    assert.doesNotMatch(body, /SET\s+state\s*=\s*'published'/);
    assert.doesNotMatch(body, /version_id\s*=\s*v_new/);
  });

  it('FR-017 a due withdrawal clears the publication pointer instead of advancing it', () => {
    const body = functionBody(sql, 'timetable_apply_due_withdrawals');
    assert.ok(body.includes('SET version_id = NULL'));
    assert.ok(!body.includes('INSERT INTO public.timetable_versions'));
  });
});
