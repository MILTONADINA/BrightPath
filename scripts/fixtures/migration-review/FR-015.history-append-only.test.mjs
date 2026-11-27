// FR-015: financial, academic, provider, audit and issued-document history,
// and the feature-14 transition/exit/end-event/release-label tables, are
// append-only (raising BEFORE UPDATE and BEFORE DELETE trigger) or superseding.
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
  historyDebt,
  isAppendOnly,
  populationOf,
  replay,
} from '../../check-migration-review.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..', '..');
const F14_NAME = '20261110124419_14_domain_persistence.sql';
const F14 = readFileSync(join(ROOT, 'supabase', 'migrations', F14_NAME), 'utf8');
const REVIEW_ALL = { reviewFrom: '0', preexisting: null, ceiling: 0, entries: [] };
const findingsOf = (sql) =>
  evaluate([{ name: F14_NAME, sql }], REVIEW_ALL).findings.map((f) => `${f.table}:${f.reason}`).sort();

test('every feature-14 history table is append-only by a raising BEFORE UPDATE OR DELETE trigger', () => {
  const r = replay([{ name: F14_NAME, sql: F14 }]);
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
    { name: '20261111000000_15_drop.sql', sql: '-- Restore path: recreate.\nDROP TRIGGER IF EXISTS enrolment_exits_append_only ON public.enrolment_exits;' },
  ];
  const got = evaluate(files, REVIEW_ALL).findings.map((f) => `${f.table}:${f.reason}`);
  assert.deepEqual(got, ['enrolment_exits:HISTORY_NOT_APPEND_ONLY']);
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
  ];
  const r = replay(files);
  assert.deepEqual(historyDebt(r, new Set([files[0].name])), [{ table: 'fee_payments', class: 'financial', file: '20200101000000_old.sql' }]);
  const preexisting = populationOf([files[0]]);
  const result = evaluate(files, { preexisting, ceiling: 0, entries: [] });
  assert.deepEqual(result.problems, []);
  assert.equal(result.debt.length, 1);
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
