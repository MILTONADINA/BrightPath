import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  NEW_MIGRATION_CUTOFF,
  newMigrationViolations,
  writeGrantViolations,
} from './check-migration-write-grants.mjs';

// INV-AUTHZ-003 — mutation-proof tests for the write-grant gate.

describe('INV-AUTHZ-003 write-grant gate', () => {
  test('flags a table write privilege granted to authenticated', () => {
    assert.equal(writeGrantViolations('GRANT INSERT ON public.t TO authenticated;', 'm.sql').length, 1);
  });

  test('flags every write privilege keyword and quoted grantee spelling', () => {
    const sql = 'grant update, delete on public.t to "authenticated";';
    assert.equal(writeGrantViolations(sql, 'm.sql').length, 1);
  });

  test('flags ALL and anon in one statement', () => {
    assert.equal(writeGrantViolations('GRANT ALL ON TABLE public.t TO authenticated, anon;', 'm.sql').length, 1);
  });

  test('flags a column-scoped UPDATE to authenticated', () => {
    assert.equal(writeGrantViolations('GRANT UPDATE (col_a) ON public.t TO authenticated;', 'm.sql').length, 1);
  });

  test('flags a default-privilege write grant to authenticated', () => {
    const sql = 'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT INSERT ON TABLES TO authenticated;';
    assert.equal(writeGrantViolations(sql, 'm.sql').length, 1);
  });

  test('admits read-only grants, service_role writes, function and schema grants', () => {
    for (const sql of [
      'GRANT SELECT ON public.t TO authenticated;',
      'GRANT SELECT, INSERT ON public.t TO service_role;',
      'GRANT EXECUTE ON FUNCTION public.f() TO authenticated;',
      'GRANT USAGE ON SCHEMA public TO authenticated;',
      'REVOKE INSERT ON public.t FROM authenticated;',
      '-- GRANT INSERT ON public.t TO authenticated;',
    ]) {
      assert.deepEqual(writeGrantViolations(sql, 'm.sql'), [], sql);
    }
  });

  test('checks only migrations newer than the cutoff', () => {
    const grant = 'GRANT INSERT ON public.t TO authenticated;';
    const violations = newMigrationViolations([
      { name: NEW_MIGRATION_CUTOFF, text: grant },
      { name: '20261109000000_probe.sql', text: grant },
    ]);
    assert.equal(violations.length, 1);
    assert.match(violations[0], /^20261109000000_probe\.sql:/);
  });

  test('the live migration set grants no write privilege to a signed-out role after the cutoff', () => {
    const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'supabase', 'migrations');
    const files = readdirSync(dir)
      .filter((name) => name.endsWith('.sql'))
      .map((name) => ({ name, text: readFileSync(join(dir, name), 'utf8') }));
    assert.deepEqual(newMigrationViolations(files), []);
  });
});
