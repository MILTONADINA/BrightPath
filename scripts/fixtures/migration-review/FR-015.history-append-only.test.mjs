// FR-015: financial, academic, provider, audit and issued-document history,
// and the feature-14 transition/exit/end-event/release-label tables, are
// append-only (raising BEFORE UPDATE, BEFORE DELETE and BEFORE TRUNCATE triggers)
// or superseding.
// Pre-existing history that is neither is reported as named debt.
// Run: node --test scripts/fixtures/migration-review/FR-015.history-append-only.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  FEATURE_14_HISTORY_TABLES,
  evaluate,
  historyClassOf,
  historyClassificationPin,
  historyClassificationSelftest,
  historyDebt,
  isAppendOnly,
  populationOf,
  readMigrationDir,
  replay,
} from '../../check-migration-review.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..', '..');
const F14_NAME = '20261110124419_14_domain_persistence.sql';
const F14 = readFileSync(join(ROOT, 'supabase', 'migrations', F14_NAME), 'utf8');
const REVIEW_ALL = { reviewFrom: '0', preexisting: null, ceiling: 0, entries: [] };
// The chain guards feature 14's history tables against TRUNCATE in a later file
// (gate [73] verifier part 5); the feature-14 reviews below read both files.
const TRUNCATE_GUARDS_NAME = '20261127020000_gate73_history_no_truncate_guards.sql';
const TRUNCATE_GUARDS = { name: TRUNCATE_GUARDS_NAME, sql: readFileSync(join(ROOT, 'supabase', 'migrations', TRUNCATE_GUARDS_NAME), 'utf8') };
const findingsOf = (sql, guards = TRUNCATE_GUARDS.sql) =>
  evaluate([{ name: F14_NAME, sql }, { name: TRUNCATE_GUARDS_NAME, sql: guards }], REVIEW_ALL).findings.map((f) => `${f.table}:${f.reason}`).sort();

test('every feature-14 history table is append-only by raising BEFORE UPDATE OR DELETE and BEFORE TRUNCATE triggers', () => {
  const r = replay([{ name: F14_NAME, sql: F14 }, TRUNCATE_GUARDS]);
  for (const table of Object.keys(FEATURE_14_HISTORY_TABLES)) {
    assert.ok(r.tables.has(table), table);
    assert.equal(isAppendOnly(r.tables.get(table), r.functions), true, table);
  }
  assert.equal(r.functions.get('bp_domain_persistence_append_only_guard'), true);
});

test('mutation: removing the release_labels append-only trigger fails HISTORY_NOT_APPEND_ONLY', () => {
  const trigger =
    'CREATE TRIGGER release_labels_append_only\n  BEFORE UPDATE OR DELETE ON public.release_labels\n  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();';
  assert.ok(F14.includes(trigger));
  assert.deepEqual(findingsOf(F14.replace(trigger, '')), ['release_labels:HISTORY_NOT_APPEND_ONLY']);
});

test('mutation: a trigger that covers UPDATE only, or AFTER instead of BEFORE, is not append-only', () => {
  const from = 'BEFORE UPDATE OR DELETE ON public.membership_end_events';
  assert.deepEqual(findingsOf(F14.replace(from, 'BEFORE UPDATE ON public.membership_end_events')), [
    'membership_end_events:HISTORY_NOT_APPEND_ONLY',
  ]);
  assert.deepEqual(findingsOf(F14.replace(from, 'AFTER UPDATE OR DELETE ON public.membership_end_events')), [
    'membership_end_events:HISTORY_NOT_APPEND_ONLY',
  ]);
});

test('mutation: a guard function that stops raising no longer counts', () => {
  const sql = F14.replace(
    "RAISE EXCEPTION 'domain_persistence.append_only' USING ERRCODE = 'check_violation';",
    'RETURN NEW;',
  );
  assert.deepEqual(findingsOf(sql), [
    'enrolment_exits:HISTORY_NOT_APPEND_ONLY',
    'membership_end_events:HISTORY_NOT_APPEND_ONLY',
    'release_labels:HISTORY_NOT_APPEND_ONLY',
    'tenant_lifecycle_transitions:HISTORY_NOT_APPEND_ONLY',
  ]);
});

test('mutation: dropping the trigger in a later migration is caught by replay', () => {
  const files = [
    { name: F14_NAME, sql: F14 },
    TRUNCATE_GUARDS,
    { name: '20261111000000_15_drop.sql', sql: '-- Restore path: recreate.\nDROP TRIGGER IF EXISTS enrolment_exits_append_only ON public.enrolment_exits;' },
  ];
  const got = evaluate(files, REVIEW_ALL).findings.map((f) => `${f.table}:${f.reason}`);
  assert.deepEqual(got, ['enrolment_exits:HISTORY_NOT_APPEND_ONLY']);
});

test('CTO decision (verifier part 5): a missing, disabled or replica-only TRUNCATE guard is not append-only', () => {
  const trigger =
    'CREATE TRIGGER release_labels_no_truncate\n  BEFORE TRUNCATE ON public.release_labels\n  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();';
  assert.ok(TRUNCATE_GUARDS.sql.includes(trigger));
  assert.deepEqual(findingsOf(F14, TRUNCATE_GUARDS.sql.replace(trigger, '')), ['release_labels:HISTORY_NOT_APPEND_ONLY']);
  assert.deepEqual(findingsOf(F14, ''), [
    'enrolment_exits:HISTORY_NOT_APPEND_ONLY',
    'membership_end_events:HISTORY_NOT_APPEND_ONLY',
    'release_labels:HISTORY_NOT_APPEND_ONLY',
  ]);
  for (const how of ['DISABLE TRIGGER membership_end_events_no_truncate', 'ENABLE REPLICA TRIGGER membership_end_events_no_truncate']) {
    const later = { name: '20261128000000_later.sql', sql: `-- Restore path: re-enable.\nALTER TABLE public.membership_end_events ${how};` };
    const got = evaluate([{ name: F14_NAME, sql: F14 }, TRUNCATE_GUARDS, later], REVIEW_ALL).findings.map((f) => `${f.table}:${f.reason}`);
    assert.deepEqual(got, ['membership_end_events:HISTORY_NOT_APPEND_ONLY'], how);
  }
});

test('history classes are recognised by name and by declaration', () => {
  const cases = {
    fee_invoices: 'financial',
    payment_reversals: 'financial',
    ledger_entries: 'financial',
    credit_notes: 'financial',
    student_grades: 'academic',
    report_cards: 'academic',
    exam_results: 'academic',
    provider_events: 'provider',
    mpesa_webhooks: 'provider',
    audit_logs: 'audit',
    issued_documents: 'issued-document',
    leaving_certificates: 'issued-document',
    tenant_lifecycle_transitions: 'transition',
    enrolment_exits: 'exit',
    membership_end_events: 'end-event',
    release_labels: 'release-label',
  };
  for (const [table, cls] of Object.entries(cases)) assert.equal(historyClassOf(table), cls, table);
  for (const table of ['students', 'classes', 'bookmarks', 'tenant_config_versions', 'tenant_provisioning_intents']) {
    assert.equal(historyClassOf(table), null, table);
  }
  assert.equal(historyClassOf('student_moves', { student_moves: 'transition' }), 'transition');
});

test('a superseding-version column satisfies FR-015 without a trigger; a plain version column does not', () => {
  const sql = (extra) => `-- Restore path: additive.
CREATE TABLE public.term_results (id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid NOT NULL${extra});
CREATE INDEX idx_term_results_scope ON public.term_results (tenant_id, organization_id);
ALTER TABLE public.term_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY term_results_deny ON public.term_results FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);`;
  const run = (text) => evaluate([{ name: '20990101000000_t.sql', sql: text }], REVIEW_ALL).findings.map((f) => f.reason);
  assert.deepEqual(run(sql(', superseded_by uuid')), []);
  assert.deepEqual(run(sql(', supersedes_id uuid')), []);
  assert.deepEqual(run(sql(', version integer NOT NULL')), ['HISTORY_NOT_APPEND_ONLY']);
});

test('pre-existing history without a guard is named debt, not a review failure', () => {
  const files = [
    { name: '20200101000000_old.sql', sql: 'CREATE TABLE public.fee_payments (id uuid PRIMARY KEY, tenant_id uuid);' },
    { name: F14_NAME, sql: F14 },
    TRUNCATE_GUARDS,
  ];
  const r = replay(files);
  assert.deepEqual(historyDebt(r, new Set([files[0].name])), [{ table: 'fee_payments', class: 'financial', file: '20200101000000_old.sql' }]);
  const preexisting = populationOf([files[0]]);
  const result = evaluate(files, { preexisting, ceiling: 0, entries: [], historyDebtCeiling: 1 });
  assert.deepEqual(result.problems, []);
  assert.equal(result.debt.length, 1);
  // A missing or null ceiling is a failure, not "no ceiling" (gate 73 panel finding 6).
  for (const ceiling of [undefined, null]) {
    const unpinned = evaluate(files, { preexisting, ceiling: 0, entries: [], historyDebtCeiling: ceiling });
    assert.match(unpinned.problems.join('\n'), /baseline\.historyDebtCeiling must pin the FR-015 history debt/);
  }
  const pinned = evaluate(files, { preexisting, ceiling: 0, entries: [], historyDebtCeiling: 0 });
  assert.match(pinned.problems.join('\n'), /FR-015 history debt grew to 1 above the pinned ceiling 0/);
});

test('history debt counts pre-existing files by name and content: a changed or back-dated file is reviewed, not debt', () => {
  const old = { name: '20200101000000_old.sql', sql: 'CREATE TABLE public.fee_payments (id uuid PRIMARY KEY, tenant_id uuid);' };
  const preexisting = populationOf([old]);
  const changed = evaluate([{ ...old, sql: `${old.sql}\n` }], { preexisting, ceiling: 0, entries: [] });
  assert.equal(changed.debt.length, 0);
  assert.ok(changed.findings.some((f) => f.table === 'fee_payments' && f.reason === 'HISTORY_NOT_APPEND_ONLY'));
  const backdated = { name: '19990101000000_ledger.sql', sql: 'CREATE TABLE public.ledger_lines (id uuid PRIMARY KEY, tenant_id uuid);' };
  const result = evaluate([backdated, old], { preexisting, ceiling: 0, entries: [] });
  assert.deepEqual(result.debt.map((d) => d.table), ['fee_payments']);
  assert.ok(result.findings.some((f) => f.table === 'ledger_lines' && f.reason === 'HISTORY_NOT_APPEND_ONLY'));
  assert.throws(() => historyDebt(replay([old]), '20261110184417'), TypeError);
});

// ------------------------------------------------------------ gate 73 part 4

const MIGRATIONS = join(ROOT, 'supabase', 'migrations');
const GUARDS_NAME = '20261127010000_history_append_only_guards.sql';
const BASELINE = JSON.parse(readFileSync(join(ROOT, 'scripts', 'migration-review-baseline.json'), 'utf8'));
const REGISTRY = JSON.parse(readFileSync(join(ROOT, 'scripts', 'migration-review-registry.json'), 'utf8'));
const GUARDED = [
  'activity_results', 'alumni_regulator_correction_receipts', 'asset_receipts', 'assignment_result_reads',
  'export_disclosure_receipts', 'finance_payment_dispute_events', 'grade_conflicts', 'grade_reviews',
  'university_exam_mark_entries', 'university_exam_result_approvals', 'university_exam_result_decisions',
  'webhook_mutation_intents',
];
// The former HISTORY-BUT-MUTATED tables: guarded since the guarded-history merge (20261127010050,
// 20261127010100, 20261127010200 and 20261127010300; docs/evidence/gate73-part5-guarded-history-20261126.md).
const MUTATED = [
  'grade_appeals', 'grade_publications', 'payouts', 'provider_callback_receipts', 'provider_callback_reconciliations',
  'research_results', 'research_review_receipts', 'webhook_outbox',
];
const chain = readMigrationDir(MIGRATIONS);
const historyOf = (r) => r.findings.filter((f) => f.reason === 'HISTORY_NOT_APPEND_ONLY').map((f) => f.table).sort();
const gate = (registry, baseline = BASELINE, files = chain) => evaluate(files, baseline, { historyRegistry: registry });

test('gate 73: the twelve HISTORY tables are append-only after the guard migration, through the feature-14 guard', () => {
  const r = replay(chain);
  for (const table of GUARDED) {
    const t = r.tables.get(table);
    assert.ok(t, table);
    assert.equal(isAppendOnly(t, r.functions), true, table);
    assert.equal(t.triggers.get(`${table}_append_only`)?.fn, 'bp_domain_persistence_append_only_guard', table);
  }
});

test('mutation: removing one guard from the migration returns that table to HISTORY_NOT_APPEND_ONLY', () => {
  const trigger = 'CREATE TRIGGER grade_reviews_append_only\n  BEFORE UPDATE OR DELETE ON public.grade_reviews\n' +
    '  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();';
  assert.ok(chain.find((f) => f.name === GUARDS_NAME)?.sql.includes(trigger), 'mutation anchor present');
  const files = chain.map((f) => (f.name === GUARDS_NAME ? { name: f.name, sql: f.sql.replace(trigger, '') } : f));
  assert.deepEqual(historyOf(gate(REGISTRY, BASELINE, files)), ['grade_reviews']);
});

test('verifier part 5: the twelve also refuse TRUNCATE; removing one TRUNCATE guard returns exactly that table', () => {
  const r = replay(chain);
  for (const table of GUARDED) {
    const t = r.tables.get(table);
    assert.equal(t.triggers.get(`${table}_no_truncate`)?.fn, 'bp_history_no_truncate_guard', table);
    assert.deepEqual(t.triggers.get(`${table}_no_truncate`)?.events, ['truncate'], table);
  }
  assert.equal(r.functions.get('bp_history_no_truncate_guard'), true);
  const trigger = 'CREATE TRIGGER grade_reviews_no_truncate\n  BEFORE TRUNCATE ON public.grade_reviews\n' +
    '  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();';
  assert.ok(chain.find((f) => f.name === TRUNCATE_GUARDS_NAME)?.sql.includes(trigger), 'mutation anchor present');
  const files = chain.map((f) => (f.name === TRUNCATE_GUARDS_NAME ? { name: f.name, sql: f.sql.replace(trigger, '') } : f));
  assert.deepEqual(historyOf(gate(REGISTRY, BASELINE, files)), ['grade_reviews']);
});

test('mutation: removing a merged guarded-history trigger returns that table to HISTORY_NOT_APPEND_ONLY', () => {
  const name = '20261127010050_gate73_guarded_history_grade_appeals_publications.sql';
  const trigger = 'CREATE TRIGGER grade_appeals_history_guard\n  BEFORE UPDATE OR DELETE ON public.grade_appeals\n' +
    '  FOR EACH ROW EXECUTE FUNCTION public.bp_grade_appeals_history_guard();';
  assert.ok(chain.find((f) => f.name === name)?.sql.includes(trigger), 'mutation anchor present');
  const files = chain.map((f) => (f.name === name ? { name: f.name, sql: f.sql.replace(trigger, '') } : f));
  assert.deepEqual(historyOf(gate(REGISTRY, BASELINE, files)), ['grade_appeals']);
});

test('gate 73: with the pinned registry no history finding remains (the eight formerly mutated tables are guarded)', () => {
  const r = gate(REGISTRY);
  assert.equal(r.stateTables.size, 17);
  assert.deepEqual([...r.stateTables].sort(), REGISTRY.entries.map((e) => e.table).sort());
  assert.deepEqual(historyOf(r), []);
  for (const table of MUTATED) {
    assert.ok(r.reviewed.includes(table), `${table} is reviewed`);
    assert.ok(!r.findings.some((f) => f.table === table), `${table} has no finding`);
  }
  assert.ok(!r.problems.some((p) => /STATE registry/.test(p)), r.problems.filter((p) => /STATE/.test(p)).join('\n'));
  assert.deepEqual(BASELINE.historyClassification.count, REGISTRY.entries.length);
  assert.equal(BASELINE.historyClassification.sha256, historyClassificationPin(REGISTRY).sha256);
});

test('verifier part 5: native_offline_intent_receipts is guarded history, not STATE; without its guard it is a finding', () => {
  assert.ok(!REGISTRY.entries.some((e) => e.table === 'native_offline_intent_receipts'));
  const name = '20261127020100_gate73_native_offline_intent_receipts_guarded_history.sql';
  const r = replay(chain);
  const t = r.tables.get('native_offline_intent_receipts');
  assert.equal(isAppendOnly(t, r.functions), true);
  const trigger = 'CREATE TRIGGER native_offline_intent_receipts_history_guard\n  BEFORE UPDATE OR DELETE ON public.native_offline_intent_receipts\n' +
    '  FOR EACH ROW EXECUTE FUNCTION public.bp_native_offline_intent_receipts_history_guard();';
  assert.ok(chain.find((f) => f.name === name)?.sql.includes(trigger), 'mutation anchor present');
  const files = chain.map((f) => (f.name === name ? { name: f.name, sql: f.sql.replace(trigger, '') } : f));
  assert.deepEqual(historyOf(gate(REGISTRY, BASELINE, files)), ['native_offline_intent_receipts']);
});

test('every registered STATE table matches a history pattern only by name and cites a feature specification', () => {
  for (const e of REGISTRY.entries) {
    assert.ok(historyClassOf(e.table), `${e.table} matches a history pattern`);
    assert.ok(!Object.hasOwn(FEATURE_14_HISTORY_TABLES, e.table), `${e.table} is not feature-14 history`);
    assert.match(e.spec, /^features\/feature-\d{2}-[a-z0-9-]+\.md/);
    assert.ok(e.why.trim().length >= 40, e.table);
  }
});

test('mutation: without the registry, or with a registry edit that is not re-pinned, all 17 registered tables are history again', () => {
  const all = REGISTRY.entries.map((e) => e.table).sort();
  assert.equal(all.length, 17);
  assert.deepEqual(historyOf(gate(null)), all);
  const dropped = { ...REGISTRY, entries: REGISTRY.entries.slice(1) };
  const edited = gate(dropped);
  assert.deepEqual(historyOf(edited), all);
  assert.match(edited.problems.join('\n'), /STATE registry does not match its pin/);
  const reworded = { ...REGISTRY, entries: REGISTRY.entries.map((e, i) => (i === 0 ? { ...e, why: `${e.why} ` } : e)) };
  assert.deepEqual(historyOf(gate(reworded)), all, 'a one-character edit of a why breaks the pin');
  const { historyClassification, ...unpinned } = BASELINE;
  assert.ok(historyClassification);
  assert.deepEqual(historyOf(gate(REGISTRY, unpinned)), all);
});

test('mutation: a stale entry fails even when re-pinned (absent table, guarded table, no pattern)', () => {
  for (const [table, fragment] of [
    ['no_such_receipts', 'no such table'],
    ['grade_reviews', 'already append-only'],
    ['students', 'matches no history pattern'],
  ]) {
    const why = 'A stale entry the gate must refuse even with a matching pin.';
    const reg = { entries: [...REGISTRY.entries, { table, class: 'STATE', spec: 'features/feature-14-domain-persistence.md:100', why }] };
    const r = gate(reg, { ...BASELINE, historyClassification: historyClassificationPin(reg) });
    assert.ok(r.problems.some((p) => p.startsWith(`stale STATE registry entry ${table}: `) && p.includes(fragment)), table);
  }
});

test('a `-- history: x=none` header cannot declare a registered table not history', () => {
  const extra = { name: '20991231000000_declare.sql', sql: '-- history: webhook_subscriptions=none\n' };
  const r = gate(REGISTRY, BASELINE, [...chain, extra]);
  assert.ok(historyOf(r).includes('webhook_subscriptions'));
  assert.match(r.problems.join('\n'), /stale STATE registry entry webhook_subscriptions: history by declaration/);
  assert.equal(historyClassOf('webhook_subscriptions', { webhook_subscriptions: 'none' }), 'none');
});

test('the STATE registry selftest cases pass', () => {
  assert.deepEqual(historyClassificationSelftest(), []);
});
