// FR-007 / BP-BLUEPRINT-0037-AC-001: a table lacking RLS, WITH CHECK, a
// required index or a restore path fails migration review with a named reason.
// Run: node --test scripts/fixtures/migration-review/FR-007.migration-review.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  evaluate,
  preexistingPin,
  readMigrationDir,
  replay,
  reviewTable,
  selftest,
} from '../../check-migration-review.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..', '..');
const F14_NAME = '20261110124419_14_domain_persistence.sql';
const F14 = readFileSync(join(ROOT, 'supabase', 'migrations', F14_NAME), 'utf8');
const REVIEW_ALL = { reviewFrom: '0', preexisting: null, ceiling: 0, entries: [] };
const BASELINE = JSON.parse(readFileSync(join(ROOT, 'scripts', 'migration-review-baseline.json'), 'utf8'));

const findingsOf = (sql, name = F14_NAME) =>
  evaluate([{ name, sql }], REVIEW_ALL).findings.map((f) => `${f.table}:${f.reason}`).sort();

function mutate(sql, from, to = '') {
  assert.ok(sql.includes(from), `mutation anchor missing: ${from.slice(0, 60)}`);
  return sql.replace(from, to);
}

test('selftest: every fixture yields exactly its named reasons', () => {
  assert.deepEqual(selftest(), []);
});

test('the feature-14 migration passes review with no finding', () => {
  assert.deepEqual(findingsOf(F14), []);
});

test('mutation: a feature-14 table without ENABLE ROW LEVEL SECURITY fails RLS_DISABLED', () => {
  const sql = mutate(F14, 'ALTER TABLE public.release_labels ENABLE ROW LEVEL SECURITY;');
  assert.deepEqual(findingsOf(sql), ['release_labels:RLS_DISABLED']);
});

test('mutation: a write policy without WITH CHECK fails WITH_CHECK_MISSING', () => {
  const sql = mutate(
    F14,
    'CREATE POLICY enrolment_exits_deny_direct ON public.enrolment_exits\n  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);',
    'CREATE POLICY enrolment_exits_deny_direct ON public.enrolment_exits\n  FOR ALL TO anon, authenticated USING (false);',
  );
  assert.deepEqual(findingsOf(sql), ['enrolment_exits:WITH_CHECK_MISSING']);
});

test('mutation: a dropped policy fails POLICY_MISSING', () => {
  const sql = mutate(
    F14,
    'CREATE POLICY tenant_config_versions_deny_direct ON public.tenant_config_versions\n  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);',
  );
  assert.deepEqual(findingsOf(sql), ['tenant_config_versions:POLICY_MISSING']);
});

test('mutation: a school table without a (tenant_id, organization_id) index fails INDEX_MISSING', () => {
  const sql = mutate(
    F14,
    'CREATE INDEX IF NOT EXISTS idx_membership_end_events_scope_exit\n  ON public.membership_end_events (tenant_id, organization_id, exit_id);',
  );
  assert.deepEqual(findingsOf(sql), ['membership_end_events:INDEX_MISSING']);
});

test('mutation: a tenant-scoped closed-class table without a tenant_id index fails INDEX_MISSING', () => {
  const sql = mutate(F14, 'CREATE INDEX IF NOT EXISTS idx_tenant_provisioning_tenant\n  ON public.tenant_provisioning_intents (tenant_id);');
  assert.deepEqual(findingsOf(sql), ['tenant_provisioning_intents:INDEX_MISSING']);
});

test('mutation: a file without a restore or forward-recovery note fails every table it creates', () => {
  const sql = mutate(F14, '-- Restore path: every table is new and additive.', '-- every table is new and additive.');
  assert.deepEqual(findingsOf(sql), [
    'enrolment_exits:RESTORE_PATH_MISSING',
    'membership_end_events:RESTORE_PATH_MISSING',
    'release_labels:RESTORE_PATH_MISSING',
    'tenant_config_versions:RESTORE_PATH_MISSING',
    'tenant_lifecycle_transitions:RESTORE_PATH_MISSING',
    'tenant_provisioning_intents:RESTORE_PATH_MISSING',
  ]);
});

test('mutation: a tenant-less table that loses its closed-class declaration fails SCOPE_INVALID', () => {
  const sql = mutate(F14, '--   release_labels                CONTROL_PLANE  owner: release tooling; release-tooling write only\n');
  assert.deepEqual(findingsOf(sql), ['release_labels:SCOPE_INVALID']);
});

test('mutation: RLS enabled only through a DO/EXECUTE loop fails DYNAMIC_DDL and RLS_DISABLED', () => {
  const sql = mutate(
    F14,
    'ALTER TABLE public.release_labels ENABLE ROW LEVEL SECURITY;',
    "DO $$ BEGIN EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', 'release_labels'); END $$;",
  );
  assert.deepEqual(findingsOf(sql), ['*:DYNAMIC_DDL', 'release_labels:RLS_DISABLED']);
});

test('a later migration disabling RLS on a reviewed table is caught by replay', () => {
  const files = [
    { name: F14_NAME, sql: F14 },
    { name: '20261111000000_15_oops.sql', sql: '-- Restore path: re-enable.\nALTER TABLE public.enrolment_exits DISABLE ROW LEVEL SECURITY;' },
  ];
  const got = evaluate(files, REVIEW_ALL).findings.map((f) => `${f.table}:${f.reason}`);
  assert.deepEqual(got, ['enrolment_exits:RLS_DISABLED']);
});

test('ratchet: tables before reviewFrom are not reviewed, and back-dating a migration breaks the pin', () => {
  const old = { name: '20200101000000_old.sql', sql: 'CREATE TABLE public.legacy_thing (id uuid PRIMARY KEY);' };
  const f14 = { name: F14_NAME, sql: F14 };
  const pin = preexistingPin([old.name], '20261110184417');
  const baseline = { reviewFrom: '20261110184417', preexisting: pin, ceiling: 0, entries: [] };
  assert.deepEqual(evaluate([old, f14], baseline).problems, []);
  const backdated = { name: '20261001000000_sneaky.sql', sql: 'CREATE TABLE public.sneaky (id uuid PRIMARY KEY);' };
  const result = evaluate([old, backdated, f14], baseline);
  assert.equal(result.problems.length, 1);
  assert.match(result.problems[0], /pre-existing migration set changed/);
});

test('ratchet: a baseline entry needs a written why, stays under the ceiling, and fails once stale', () => {
  const noRls = mutate(F14, 'ALTER TABLE public.release_labels ENABLE ROW LEVEL SECURITY;');
  const files = [{ name: F14_NAME, sql: noRls }];
  const entry = { table: 'release_labels', reason: 'RLS_DISABLED', why: 'accepted for a reviewed, time-boxed reason' };
  assert.deepEqual(evaluate(files, { ...REVIEW_ALL, ceiling: 1, entries: [entry] }).problems, []);
  assert.equal(evaluate(files, { ...REVIEW_ALL, ceiling: 0, entries: [entry] }).problems.length, 1);
  assert.ok(evaluate(files, { ...REVIEW_ALL, ceiling: 1, entries: [{ ...entry, why: 'ok' }] }).problems.length >= 1);
  const stale = evaluate([{ name: F14_NAME, sql: F14 }], { ...REVIEW_ALL, ceiling: 1, entries: [entry] });
  assert.deepEqual(stale.problems, ['stale or unjustified baseline entry release_labels:RLS_DISABLED (delete it once fixed; "why" needs 20+ chars)']);
});

test('the committed baseline reviews feature 14 onward and pins the pre-existing set', () => {
  assert.equal(BASELINE.reviewFrom, '20261110184417');
  assert.equal(BASELINE.ceiling, 0);
  assert.deepEqual(BASELINE.entries, []);
  assert.match(BASELINE.preexisting.sha256, /^[0-9a-f]{64}$/);
});

test('the live migration chain passes the committed baseline', () => {
  const files = readMigrationDir(join(ROOT, 'supabase', 'migrations'));
  const result = evaluate(files, BASELINE);
  assert.deepEqual(result.problems, []);
  assert.ok(result.reviewed.includes('release_labels'));
});

test('reviewTable reports every reason for a bare table at once', () => {
  const r = replay([{ name: '20990101000000_bare.sql', sql: 'CREATE TABLE public.bare_audit_log (id uuid, tenant_id uuid, organization_id uuid);' }]);
  const reasons = reviewTable(r.tables.get('bare_audit_log'), r).map((f) => f.reason).sort();
  assert.deepEqual(reasons, ['HISTORY_NOT_APPEND_ONLY', 'INDEX_MISSING', 'POLICY_MISSING', 'RESTORE_PATH_MISSING', 'RLS_DISABLED']);
});

// Gate [73] declarations: scripts/add-migration-review-declarations.mjs adds the
// restore note and scope classes the checker reads as whole comment lines only.
const GEN = await import('../../add-migration-review-declarations.mjs');
const GEN_SQL = [
  '-- header comment',
  'BEGIN;',
  "CREATE FUNCTION public.g() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN",
  '  -- CREATE TABLE public.decoy (id uuid);',
  "  RAISE EXCEPTION 'x;'; END $$;",
  'CREATE TABLE public.gen_catalogue (id uuid PRIMARY KEY);',
  'ALTER TABLE public.gen_catalogue ENABLE ROW LEVEL SECURITY;',
  'CREATE POLICY gen_catalogue_deny ON public.gen_catalogue FOR ALL TO anon USING (false) WITH CHECK (false);',
  'COMMIT;',
  '',
].join('\n');
const GEN_DECL = {
  restore: ['Restore path: additive. Every object in this file is new.', 'Reversal is a new migration that removes the table gen_catalogue.'],
  scope: { gen_catalogue: { class: 'PLATFORM_CATALOGUE', owner: 'platform operations (fixture)' } },
};
const GEN_NAME = '20990101000001_gen_catalogue.sql';

test('declarations generator clears RESTORE_PATH_MISSING and SCOPE_INVALID with comment lines only', () => {
  assert.deepEqual(findingsOf(GEN_SQL, GEN_NAME), ['gen_catalogue:RESTORE_PATH_MISSING', 'gen_catalogue:SCOPE_INVALID']);
  const next = GEN.declareFile(GEN_NAME, GEN_SQL, GEN_DECL);
  assert.deepEqual(findingsOf(next, GEN_NAME), []);
  const added = next.split('\n').filter((l) => !GEN_SQL.split('\n').includes(l));
  assert.ok(added.length >= 4 && added.every((l) => /^--(?: |$)/.test(l)), added.join('\n'));
  assert.equal(GEN.stripGenerated(next), GEN_SQL);
  const lines = next.split('\n');
  assert.ok(lines.indexOf(GEN.BLOCK_BEGIN) < lines.indexOf('BEGIN;'), 'restore block sits above the first statement');
  assert.equal(lines[lines.indexOf('CREATE TABLE public.gen_catalogue (id uuid PRIMARY KEY);') - 1],
    `--   gen_catalogue  PLATFORM_CATALOGUE  owner: platform operations (fixture)${GEN.SCOPE_SUFFIX}`);
});

test('declarations generator is idempotent and ignores text inside a dollar-quoted body', () => {
  const once = GEN.declareFile(GEN_NAME, GEN_SQL, GEN_DECL);
  assert.equal(GEN.declareFile(GEN_NAME, once, GEN_DECL), once);
  assert.throws(() => GEN.declareFile(GEN_NAME, GEN_SQL, { scope: { decoy: { class: 'CONTROL_PLANE', owner: 'x y z' } } }), /expected one top-level CREATE TABLE, found 0/);
});

test('declarations generator refuses a non-comment change, SQL-looking prose and a wrong form', () => {
  assert.throws(() => GEN.verifyCommentOnly(GEN_NAME, GEN_SQL, GEN_SQL.replace('COMMIT;', 'COMMIT; ')), /non-comment|removed or changed/);
  assert.throws(() => GEN.verifyCommentOnly(GEN_NAME, GEN_SQL, GEN_SQL.replace('BEGIN;', 'BEGIN;\nSELECT 1;')), /non-comment/);
  assert.throws(() => GEN.declareFile(GEN_NAME, GEN_SQL, { restore: ['Restore path: run DROP TABLE public.gen_catalogue.'] }), /reads like SQL/);
  assert.throws(() => GEN.declareFile(GEN_NAME, GEN_SQL, { restore: ['Rollback: remove the table.'] }), /must open with/);
  assert.throws(() => GEN.declareFile(GEN_NAME, GEN_SQL, { scope: { gen_catalogue: { class: 'PLATFORM_CONTROL_PLANE', owner: 'x y z' } } }), /unknown scope class/);
  assert.throws(() => GEN.declareFile(GEN_NAME, GEN_SQL, { scope: { gen_catalogue: { class: 'CONTROL_PLANE', owner: 'a; b' } } }), /owner must be one line/);
});

test('the reviewed declarations are present in the migrations (--check)', () => {
  const out = [];
  const { differ, files } = GEN.run({ check: true, log: (l) => out.push(l) });
  assert.deepEqual(differ, [], out.join('\n'));
  assert.ok(files >= 280, `declared files: ${files}`);
});
