// FR-007 / BP-BLUEPRINT-0037-AC-001: a table lacking RLS, WITH CHECK, a
// required index or a restore path fails migration review with a named reason.
// Run: node --test scripts/fixtures/migration-review/FR-007.migration-review.test.mjs
import { mkdtempSync } from '../../test-temp-root.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  SELFTEST_POPULATION_DIGEST,
  classifyPopulation,
  contentSha256,
  dynamicDdlSelftest,
  dynamicVerdict,
  evaluate,
  identityExposure,
  nonConformingMigrationNames,
  reviewedDynamicBlockSelftest,
  reviewedDynamicBlocksPin,
  verifyPopulationSource,
  populationDigest,
  populationOf,
  populationSelftest,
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

// The chain guards feature 14's history tables against TRUNCATE in a later file
// (gate [73] verifier part 5); the feature-14 reviews below read both files.
const GUARDS_NAME = '20261127020000_gate73_history_no_truncate_guards.sql';
const GUARDS = { name: GUARDS_NAME, sql: readFileSync(join(ROOT, 'supabase', 'migrations', GUARDS_NAME), 'utf8') };
const findingsOf = (sql, name = F14_NAME) =>
  evaluate([{ name, sql }, GUARDS], REVIEW_ALL).findings.map((f) => `${f.table}:${f.reason}`).sort();

function mutate(sql, from, to = '') {
  assert.ok(sql.includes(from), `mutation anchor missing: ${from.slice(0, 60)}`);
  return sql.replace(from, to);
}

test('selftest: every fixture yields exactly its named reasons', () => {
  assert.deepEqual(selftest(), []);
});

test('the feature-14 migration (with the chain\'s later TRUNCATE guards) passes review with no finding', () => {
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
    GUARDS,
  ];
  const got = evaluate(files, REVIEW_ALL).findings.map((f) => `${f.table}:${f.reason}`);
  assert.deepEqual(got.sort(), ['enrolment_exits:RLS_DISABLED', 'enrolment_exits:RLS_WEAKENED']);
});

test('panel finding 9: a reviewed migration disabling RLS on a PRE-EXISTING table is RLS_WEAKENED', () => {
  const old = { name: '20200101000000_old.sql', sql: 'CREATE TABLE public.legacy_open (id uuid PRIMARY KEY);\nALTER TABLE public.legacy_open ENABLE ROW LEVEL SECURITY;' };
  const later = { name: '20261111000000_15_oops.sql', sql: '-- Restore path: re-enable.\nALTER TABLE public.legacy_open DISABLE ROW LEVEL SECURITY;' };
  const baseline = { preexisting: populationOf([old]), ceiling: 0, entries: [], historyDebtCeiling: 0 };
  const got = evaluate([old, later], baseline).findings.map((f) => `${f.file}:${f.table}:${f.reason}`);
  assert.deepEqual(got, [`${later.name}:legacy_open:RLS_WEAKENED`]);
});

const OLD = { name: '20200101000000_old.sql', sql: 'CREATE TABLE public.legacy_thing (id uuid PRIMARY KEY);' };
const OLD_BASELINE = { preexisting: populationOf([OLD]), ceiling: 0, entries: [], historyDebtCeiling: 0 };
const sneakyProblems = (result) => result.problems.filter((p) => / sneaky: /.test(p));

test('ratchet: pinned pre-existing files are not reviewed, and a back-dated migration is reviewed', () => {
  const f14 = { name: F14_NAME, sql: F14 };
  const clean = evaluate([OLD, f14, GUARDS], OLD_BASELINE);
  assert.deepEqual(clean.problems, []);
  assert.ok(!clean.reviewed.includes('legacy_thing'));
  assert.ok(clean.reviewed.includes('release_labels'));
  const backdated = { name: '20261001000000_sneaky.sql', sql: 'CREATE TABLE public.sneaky (id uuid PRIMARY KEY);' };
  const result = evaluate([OLD, backdated, f14, GUARDS], OLD_BASELINE);
  assert.ok(result.reviewed.includes('sneaky'));
  assert.equal(result.problems.length, sneakyProblems(result).length);
  assert.ok(sneakyProblems(result).length >= 1);
});

test('population (a): a new migration dated before every existing file is reviewed', () => {
  const backdated = { name: '19990101000000_sneaky.sql', sql: 'CREATE TABLE public.sneaky (id uuid PRIMARY KEY);' };
  const result = evaluate([backdated, OLD], OLD_BASELINE);
  assert.ok(result.reviewed.includes('sneaky'));
  assert.ok(!result.reviewed.includes('legacy_thing'));
  assert.deepEqual(result.findings.filter((f) => f.table === 'sneaky').map((f) => f.reason).sort(),
    ['POLICY_MISSING', 'RESTORE_PATH_MISSING', 'RLS_DISABLED', 'SCOPE_INVALID']);
});

test('population (b): a renamed pre-existing file is reviewed unless its new name is listed', () => {
  const renamed = { ...OLD, name: '20200101000001_old_renamed.sql' };
  const result = evaluate([renamed], OLD_BASELINE);
  assert.ok(result.reviewed.includes('legacy_thing'));
  assert.ok(result.problems.includes(
    `pre-existing migration ${OLD.name} is missing (renamed or deleted); a file under a new name is reviewed`));
  const listed = evaluate([renamed], { ...OLD_BASELINE, preexisting: populationOf([renamed]) });
  assert.deepEqual(listed.problems, []);
  assert.ok(!listed.reviewed.includes('legacy_thing'));
});

test('population (c): a one-byte change to a pre-existing file fails the pin and the file is reviewed', () => {
  const changed = { ...OLD, sql: `${OLD.sql} ` };
  const result = evaluate([changed], OLD_BASELINE);
  assert.ok(result.reviewed.includes('legacy_thing'));
  assert.equal(result.problems.filter((p) => p.startsWith(`pre-existing migration ${OLD.name} changed content`)).length, 1);
  assert.deepEqual(classifyPopulation([changed], OLD_BASELINE.preexisting).preexistingFiles, new Set());
});

test('population (d): the population digest is stable, order-independent and binds content', () => {
  const two = [{ name: '20200101000002_b.sql', sha256: 'b'.repeat(64) }, { name: '20200101000001_a.sql', sha256: 'a'.repeat(64) }];
  assert.equal(populationDigest(two), SELFTEST_POPULATION_DIGEST);
  assert.equal(SELFTEST_POPULATION_DIGEST, 'a3c5df8cebeecba5879073ee7dee1a0c82fb4c56d90a892f77f167c40c0236e3');
  assert.equal(populationDigest([...two].reverse()), SELFTEST_POPULATION_DIGEST);
  assert.notEqual(populationDigest([two[0], { ...two[1], sha256: 'c'.repeat(64) }]), SELFTEST_POPULATION_DIGEST);
  assert.equal(populationOf([OLD]).sha256, populationOf([OLD]).sha256);
  assert.equal(populationDigest(BASELINE.preexisting.files), BASELINE.preexisting.sha256);
  assert.deepEqual(populationSelftest(), []);
});

test('population: a list edited without its digest, a malformed pair or a timestamp cutoff fails', () => {
  const pin = OLD_BASELINE.preexisting;
  const edited = evaluate([OLD], { ...OLD_BASELINE, preexisting: { ...pin, files: [{ ...pin.files[0], sha256: 'f'.repeat(64) }] } });
  assert.ok(edited.reviewed.includes('legacy_thing'));
  assert.match(edited.problems.join('\n'), /pre-existing population list does not match its pin/);
  const malformed = evaluate([OLD], { ...OLD_BASELINE, preexisting: { ...pin, files: [{ name: OLD.name }] } });
  assert.ok(malformed.reviewed.includes('legacy_thing'));
  assert.match(malformed.problems.join('\n'), /malformed or duplicate pair/);
  const cutoff = evaluate([OLD], { ...OLD_BASELINE, reviewFrom: '20261110184417' });
  assert.match(cutoff.problems.join('\n'), /baseline\.reviewFrom is retired/);
});

test('ratchet: a baseline entry needs a written why, stays under the ceiling, and fails once stale', () => {
  const noRls = mutate(F14, 'ALTER TABLE public.release_labels ENABLE ROW LEVEL SECURITY;');
  const files = [{ name: F14_NAME, sql: noRls }, GUARDS];
  const entry = { table: 'release_labels', reason: 'RLS_DISABLED', why: 'accepted for a reviewed, time-boxed reason' };
  assert.deepEqual(evaluate(files, { ...REVIEW_ALL, ceiling: 1, entries: [entry] }).problems, []);
  assert.equal(evaluate(files, { ...REVIEW_ALL, ceiling: 0, entries: [entry] }).problems.length, 1);
  assert.ok(evaluate(files, { ...REVIEW_ALL, ceiling: 1, entries: [{ ...entry, why: 'ok' }] }).problems.length >= 1);
  const stale = evaluate([{ name: F14_NAME, sql: F14 }, GUARDS], { ...REVIEW_ALL, ceiling: 1, entries: [entry] });
  assert.deepEqual(stale.problems, ['stale or unjustified baseline entry release_labels:RLS_DISABLED (delete it once fixed; "why" needs 20+ chars)']);
});

test('the committed baseline pins the 264 pre-existing files of 68076acae8 by name and content, with no cutoff', () => {
  assert.equal(Object.hasOwn(BASELINE, 'reviewFrom'), false);
  assert.equal(BASELINE.ceiling, 0);
  assert.deepEqual(BASELINE.entries, []);
  assert.match(BASELINE.preexisting.sha256, /^[0-9a-f]{64}$/);
  assert.equal(BASELINE.preexisting.source, '68076acae8');
  assert.equal(BASELINE.preexisting.count, 264);
  assert.equal(BASELINE.preexisting.files.length, 264);
  assert.ok(!BASELINE.preexisting.files.some((p) => p.name === F14_NAME || p.name.includes('_14_domain_persistence')));
  assert.equal(BASELINE.historyDebtCeiling, 43);
});

// The live chain does not pass yet: gate [73] reports the full finding list of the 411
// reviewed files (parts 2 and 3 of the gate-[73] work). This test proves the population
// pin holds on the live chain and that every reported problem is a reviewed finding.
test('the live migration chain matches the committed population; every problem is a reviewed finding', () => {
  const files = readMigrationDir(join(ROOT, 'supabase', 'migrations'));
  // The gate evaluates with the pinned STATE registry, as main() does.
  const historyRegistry = JSON.parse(readFileSync(join(ROOT, 'scripts', 'migration-review-registry.json'), 'utf8'));
  const result = evaluate(files, BASELINE, { historyRegistry });
  assert.equal(result.stateTables.size, 17);
  assert.equal(result.preexistingFiles.size, 264);
  assert.deepEqual(classifyPopulation(files, BASELINE.preexisting).problems, []);
  assert.equal(result.problems.length, result.findings.length - result.accepted.length);
  assert.ok(result.debt.length <= BASELINE.historyDebtCeiling);
  assert.ok(result.reviewed.includes('release_labels'));
  assert.ok(result.reviewed.includes('enrolment_exits'));
});

test('reviewTable reports every reason for a bare table at once', () => {
  const r = replay([{ name: '20990101000000_bare.sql', sql: 'CREATE TABLE public.bare_audit_log (id uuid, tenant_id uuid, organization_id uuid);' }]);
  const reasons = reviewTable(r.tables.get('bare_audit_log'), r).map((f) => f.reason).sort();
  assert.deepEqual(reasons, ['HISTORY_NOT_APPEND_ONLY', 'INDEX_MISSING', 'POLICY_MISSING', 'RESTORE_PATH_MISSING', 'RLS_DISABLED']);
});

// Gate [73] part 6, decision 1: replay() applies ALTER TABLE ... RENAME COLUMN (and DROP COLUMN).
test('replay: the live commercial_offers is tenant-scoped after its RENAME COLUMN eligible_tenant_id TO tenant_id', () => {
  const r = replay(readMigrationDir(join(ROOT, 'supabase', 'migrations')));
  const t = r.tables.get('commercial_offers');
  assert.ok(t.columns.has('tenant_id') && !t.columns.has('eligible_tenant_id'), [...t.columns].join(','));
  assert.ok(t.indexes.some((idx) => idx[0] === 'tenant_id'), JSON.stringify(t.indexes));
  assert.deepEqual(reviewTable(t, { ...r, stateTables: new Set() }).filter((f) => f.reason === 'SCOPE_INVALID'), []);
});

test('replay: a rename to the scope column clears SCOPE_INVALID; a rename or drop away from it creates one', () => {
  const create = '-- Restore path: additive.\nCREATE TABLE public.ren (id uuid PRIMARY KEY, eligible_tenant_id uuid);\n' +
    'CREATE INDEX idx_ren ON public.ren (eligible_tenant_id);\nALTER TABLE public.ren ENABLE ROW LEVEL SECURITY;\n' +
    'CREATE POLICY ren_deny ON public.ren FOR ALL TO anon USING (false) WITH CHECK (false);\n';
  assert.deepEqual(findingsOf(create, '20990101000000_ren.sql'), ['ren:SCOPE_INVALID']);
  const toScope = `${create}ALTER TABLE public.ren RENAME COLUMN eligible_tenant_id TO tenant_id;\n`;
  assert.deepEqual(findingsOf(toScope, '20990101000000_ren.sql'), []);
  assert.deepEqual(findingsOf(`${toScope}ALTER TABLE public.ren RENAME tenant_id TO old_tenant_id;\n`, '20990101000000_ren.sql'), ['ren:SCOPE_INVALID']);
  assert.deepEqual(findingsOf(`${toScope}ALTER TABLE ONLY public.ren DROP COLUMN IF EXISTS tenant_id CASCADE;\n`, '20990101000000_ren.sql'), ['ren:SCOPE_INVALID']);
  assert.deepEqual(findingsOf(`${toScope}ALTER TABLE public.ren ALTER COLUMN tenant_id DROP NOT NULL, ALTER COLUMN tenant_id DROP DEFAULT;\n`, '20990101000000_ren.sql'), []);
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

// Gate [73] part 6, decision 3: IDENTITY_CONTROL_PLANE is a checked class (feature 14 FR-014).
const IDENTITY_TABLES = [
  'auth_abuse_budgets', 'auth_ceremonies', 'auth_ceremony_effects', 'auth_ceremony_events', 'auth_mfa_code_receipts',
  'auth_mfa_elevations', 'bff_ceremony_attempts', 'bff_ceremony_failures', 'bff_ceremony_links', 'mfa_factor_bindings',
];
const ALLOWLIST = JSON.parse(readFileSync(join(ROOT, 'scripts', 'migration-rls-control-plane-allowlist.json'), 'utf8'));
const ID_NAME = '20990101000000_identity.sql';
const identitySql = (extra = '', { decl = true, rls = true, revoke = true } = {}) => [
  '-- Restore path: additive.',
  decl ? '--   id_table  IDENTITY_CONTROL_PLANE  owner: identity (fixture)' : '',
  'CREATE TABLE public.id_table (id uuid PRIMARY KEY);',
  rls ? 'ALTER TABLE public.id_table ENABLE ROW LEVEL SECURITY;' : '',
  revoke ? 'REVOKE ALL ON public.id_table FROM PUBLIC, anon, authenticated;' : '',
  'CREATE POLICY id_table_deny ON public.id_table AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);',
  extra,
].join('\n');
const idFindings = (sql, allowlist = { classes: ['IDENTITY_CONTROL_PLANE'], entries: [{ table: 'id_table', class: 'IDENTITY_CONTROL_PLANE' }] }) =>
  evaluate([{ name: ID_NAME, sql }], REVIEW_ALL, { controlPlaneAllowlist: allowlist }).findings.map((f) => `${f.table}:${f.reason}`).sort();

test('identity class: a clean table passes; policy, grant, RLS off, unrevoked defaults or a client role membership fail', () => {
  assert.deepEqual(idFindings(identitySql()), []);
  assert.deepEqual(idFindings(identitySql('CREATE POLICY id_table_read ON public.id_table FOR SELECT TO authenticated USING (true);')),
    ['id_table:IDENTITY_CLASS_EXPOSED']);
  assert.deepEqual(idFindings(identitySql('CREATE POLICY id_table_any ON public.id_table FOR SELECT USING (id IS NOT NULL);')),
    ['id_table:IDENTITY_CLASS_EXPOSED'], 'a policy without TO applies to PUBLIC');
  assert.deepEqual(idFindings(identitySql('GRANT SELECT ON public.id_table TO anon;')), ['id_table:IDENTITY_CLASS_EXPOSED']);
  assert.deepEqual(idFindings(identitySql('GRANT INSERT (id) ON TABLE public.id_table TO authenticated;')), ['id_table:IDENTITY_CLASS_EXPOSED']);
  assert.deepEqual(idFindings(identitySql('GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;')), ['id_table:IDENTITY_CLASS_EXPOSED']);
  assert.deepEqual(idFindings(identitySql('GRANT SELECT ON public.id_table TO service_role;\nGRANT service_role TO authenticated;')),
    ['id_table:IDENTITY_CLASS_EXPOSED']);
  assert.deepEqual(idFindings(identitySql('ALTER POLICY id_table_deny ON public.id_table USING (true);')), ['id_table:IDENTITY_CLASS_EXPOSED']);
  assert.deepEqual(idFindings(identitySql('', { rls: false })), ['id_table:IDENTITY_CLASS_EXPOSED', 'id_table:RLS_DISABLED']);
  assert.deepEqual(idFindings(identitySql('', { revoke: false })), ['id_table:IDENTITY_CLASS_EXPOSED']);
  assert.deepEqual(idFindings(identitySql('REVOKE SELECT (id) ON public.id_table FROM anon;', { revoke: false })), ['id_table:IDENTITY_CLASS_EXPOSED'],
    'a column-level revoke does not clear a table privilege');
  assert.deepEqual(idFindings(identitySql('GRANT SELECT ON public.id_table TO anon;\nREVOKE ALL PRIVILEGES ON TABLE public.id_table FROM anon;')), []);
});

test('identity class: undeclared is SCOPE_INVALID; a declared table the allowlist omits, or with tenant_id, is SCOPE_INVALID', () => {
  assert.deepEqual(idFindings(identitySql('', { decl: false })), ['id_table:SCOPE_INVALID']);
  assert.deepEqual(idFindings(identitySql(), { classes: ['IDENTITY_CONTROL_PLANE'], entries: [] }), ['id_table:SCOPE_INVALID']);
  assert.deepEqual(idFindings(identitySql(), { classes: [], entries: [{ table: 'id_table', class: 'IDENTITY_CONTROL_PLANE' }] }), ['id_table:SCOPE_INVALID']);
  assert.deepEqual(idFindings(identitySql(), null), ['id_table:SCOPE_INVALID']);
  const tenant = identitySql('ALTER TABLE public.id_table ADD COLUMN tenant_id uuid;\nCREATE INDEX idx_id_tenant ON public.id_table (tenant_id);');
  assert.deepEqual(idFindings(tenant), ['id_table:SCOPE_INVALID']);
});

test('identity class: the ten identity tables of the live chain are declared, allowlisted and unexposed', () => {
  const files = readMigrationDir(join(ROOT, 'supabase', 'migrations'));
  const r = replay(files);
  for (const table of IDENTITY_TABLES) {
    const t = r.tables.get(table);
    assert.equal(t.declaredClass, 'IDENTITY_CONTROL_PLANE', table);
    assert.ok(t.owner && !t.columns.has('tenant_id') && t.rls, table);
    assert.deepEqual(identityExposure(t, r.memberships), [], table);
    assert.ok(ALLOWLIST.entries.some((e) => e.table === table && e.class === 'IDENTITY_CONTROL_PLANE'), table);
  }
  const historyRegistry = JSON.parse(readFileSync(join(ROOT, 'scripts', 'migration-review-registry.json'), 'utf8'));
  const result = evaluate(files, BASELINE, { controlPlaneAllowlist: ALLOWLIST, historyRegistry });
  assert.deepEqual(result.findings.filter((f) => IDENTITY_TABLES.includes(f.table) || f.table === 'audit_integrity_leases'), []);
  assert.equal(r.tables.get('audit_integrity_leases').declaredClass, 'CONTROL_PLANE');
});

// Gate [73] part 6, decision 4: DYNAMIC_DDL flags only what INV-TENANCY-030 forbids to be dynamic.
test('dynamic DDL: every forbidden keyword is flagged, hidden EXECUTE strings too; assertion bodies are not', () => {
  assert.deepEqual(dynamicDdlSelftest(), []);
  assert.deepEqual(dynamicVerdict("DO $$ BEGIN EXECUTE 'GRANT ALL ON public.x TO anon'; END $$").forbidden, ['EXECUTE']);
  assert.deepEqual(dynamicVerdict("DO $$ BEGIN RAISE EXCEPTION 'GRANT ALL ON public.x TO anon'; END $$").forbidden, []);
});

test('dynamic DDL: of the eight live DO blocks only the role block of 20261110124440 is still a finding', () => {
  const files = readMigrationDir(join(ROOT, 'supabase', 'migrations'));
  const r = replay(files);
  const reviewed = r.dynamic.filter((d) => !BASELINE.preexisting.files.some((p) => p.name === d.file));
  assert.deepEqual(reviewed, [{ file: '20261110124440_40_ux_evidence_records.sql', forbidden: ['CREATE/ALTER/DROP ROLE'] }]);
  // The guarded ADD CONSTRAINT of 20261110124010 is replayed as if unconditional.
  assert.ok(r.tables.get('support_cues').indexes.some((idx) => JSON.stringify(idx) === JSON.stringify(['tenant_id', 'legacy_risk_alert_id'])));
});

// Gate [73] part 6, decision 5: the role block of 20261110124440 is a pinned REVIEWED_DYNAMIC_BLOCK.
const UX_NAME = '20261110124440_40_ux_evidence_records.sql';
const REGISTRY = JSON.parse(readFileSync(join(ROOT, 'scripts', 'migration-review-registry.json'), 'utf8'));

test('reviewed dynamic block: selftest cases, and the registry entry is bound to the file name and bytes', () => {
  assert.deepEqual(reviewedDynamicBlockSelftest(), []);
  assert.deepEqual(REGISTRY.dynamicBlocks.map((e) => e.file), [UX_NAME]);
  const files = readMigrationDir(join(ROOT, 'supabase', 'migrations'));
  assert.equal(REGISTRY.dynamicBlocks[0].sha256, contentSha256(files.find((f) => f.name === UX_NAME)));
  assert.ok(REGISTRY.dynamicBlocks[0].why.length >= 60);
  assert.deepEqual(BASELINE.reviewedDynamicBlocks, { source: 'scripts/migration-review-registry.json', ...reviewedDynamicBlocksPin(REGISTRY) });
  const live = evaluate(files, BASELINE, { historyRegistry: REGISTRY, controlPlaneAllowlist: ALLOWLIST });
  assert.deepEqual(live.reviewedBlocks.map((f) => f.file), [UX_NAME]);
  assert.deepEqual(live.findings.filter((f) => f.reason === 'DYNAMIC_DDL'), []);
});

test('mutation: a one-comment edit of 20261110124440 reopens its DYNAMIC_DDL finding', () => {
  const files = readMigrationDir(join(ROOT, 'supabase', 'migrations'))
    .map((f) => (f.name === UX_NAME ? { name: f.name, sql: `${f.sql}-- edited\n` } : f));
  const r = evaluate(files, BASELINE, { historyRegistry: REGISTRY, controlPlaneAllowlist: ALLOWLIST });
  assert.deepEqual(r.findings.filter((f) => f.reason === 'DYNAMIC_DDL').map((f) => f.file), [UX_NAME]);
  assert.match(r.problems.join('\n'), /20261110124440_40_ux_evidence_records\.sql: reviewed dynamic block no longer matches the file/);
});

// Gate [73] panel finding 6: the population list is bound to commit 68076acae8, not only to its own pin.
test('population source: the committed list equals the migrations of 68076acae8; a co-edited 265th pair fails', () => {
  assert.deepEqual(verifyPopulationSource(BASELINE), { problems: [], notes: [], verified: true });
  const extra = { name: '20261111000000_sneaked_in.sql', sha256: 'e'.repeat(64) };
  const files = [...BASELINE.preexisting.files, extra];
  const coEdited = { ...BASELINE, preexisting: { ...BASELINE.preexisting, files, count: files.length, sha256: populationDigest(files) } };
  assert.deepEqual(classifyPopulation([], coEdited.preexisting).problems.filter((p) => /does not match its pin/.test(p)), []);
  assert.deepEqual(verifyPopulationSource(coEdited).problems,
    ['population source: 20261111000000_sneaked_in.sql is listed as pre-existing but is not a migration of 68076acae8']);
  const changed = { ...BASELINE, preexisting: { ...BASELINE.preexisting, files: BASELINE.preexisting.files.map((p, i) => (i === 0 ? { ...p, sha256: 'f'.repeat(64) } : p)) } };
  assert.match(verifyPopulationSource(changed).problems.join('\n'), /is listed with sha256 f{64} but its 68076acae8 blob has/);
  const dropped = { ...BASELINE, preexisting: { ...BASELINE.preexisting, files: BASELINE.preexisting.files.slice(1) } };
  assert.match(verifyPopulationSource(dropped).problems.join('\n'), /of 68076acae8 is missing from baseline\.preexisting\.files/);
});

test('population source: fails closed without git or without the commit; a shallow clone defers to the constants', () => {
  const bare = mkdtempSync(join(tmpdir(), 'bp-g73-nogit-'));
  assert.match(verifyPopulationSource(BASELINE, bare).problems.join('\n'), /no git work tree.*fail closed/);
  const repo = mkdtempSync(join(tmpdir(), 'bp-g73-git-'));
  assert.equal(spawnSync('git', ['init', '-q', repo]).status, 0);
  assert.match(verifyPopulationSource(BASELINE, repo).problems.join('\n'), /commit 68076acae8 cannot be read.*fail closed/);
  writeFileSync(join(repo, '.git', 'shallow'), `${'0'.repeat(40)}\n`);
  const shallow = verifyPopulationSource(BASELINE, repo);
  assert.deepEqual(shallow.problems, []);
  assert.match(shallow.notes.join('\n'), /shallow clone.*scripts\/shrink-only-ratchet\.test\.mjs/);
});

// Gate [73] panel finding 7: a non-conforming .sql name is a problem, not silently skipped.
test('a .sql file whose name is not a migration name is a problem; the live directory has none', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bp-g73-names-'));
  for (const n of ['20990101000000_ok.sql', '2099_short.sql', '20990101000001-dash.sql', 'notes.SQL', 'README.md']) writeFileSync(join(dir, n), '');
  mkdirSync(join(dir, 'tests'));
  writeFileSync(join(dir, 'tests', 'fixture.sql'), '');
  assert.deepEqual(nonConformingMigrationNames(dir).map((p) => p.split(':')[0]), ['20990101000001-dash.sql', '2099_short.sql', 'notes.SQL']);
  assert.deepEqual(readMigrationDir(dir).map((f) => f.name), ['20990101000000_ok.sql']);
  assert.deepEqual(nonConformingMigrationNames(join(ROOT, 'supabase', 'migrations')), []);
});

// Gate [73] panel finding 8: CREATE TABLE ... AS / OF type / PARTITION OF are reviewed.
test('CREATE TABLE ... AS and ... OF are reviewed with an unknown column set; PARTITION OF takes the parent columns', () => {
  const head = '-- Restore path: additive.\n';
  assert.deepEqual(findingsOf(`${head}CREATE TABLE public.ctas AS SELECT 1 AS tenant_id;`, '20990101000000_ctas.sql'),
    ['ctas:POLICY_MISSING', 'ctas:RLS_DISABLED', 'ctas:SCOPE_INVALID']);
  const r = replay([{ name: '20990101000000_part.sql', sql: `${head}CREATE TABLE public.par (id uuid, tenant_id uuid, k text, UNIQUE (tenant_id, id, k)) PARTITION BY LIST (k);
CREATE TABLE public.par_a PARTITION OF public.par FOR VALUES IN ('a');` }]);
  assert.deepEqual([...r.tables.get('par_a').columns].sort(), ['id', 'k', 'tenant_id']);
  assert.equal(r.tables.get('par_a').columnsUnknown, undefined);
  // The live chain has no table created in these forms today.
  const live = replay(readMigrationDir(join(ROOT, 'supabase', 'migrations')));
  assert.deepEqual([...live.tables.values()].filter((t) => t.columnsUnknown).map((t) => t.name), []);
});
