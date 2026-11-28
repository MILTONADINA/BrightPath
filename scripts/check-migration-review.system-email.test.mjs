import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classifyTableScope, evaluate, SYSTEM_IDENTITY_EMAIL_TABLES } from './check-migration-review.mjs';

const name = '20261122115103_system_identity_email.sql';
const sql = readFileSync(new URL(`../supabase/migrations/${name}`, import.meta.url), 'utf8');
const budgetsName = '20261122163000_system_email_budgets.sql';
const budgetsSql = readFileSync(
  new URL(`../supabase/migrations/${budgetsName}`, import.meta.url),
  'utf8',
);
// The chain refuses TRUNCATE of system_email_audit in a later file (gate [73] verifier
// part 5: append-only history needs a BEFORE TRUNCATE guard); the reviews below read it.
const guardsName = '20261127020000_gate73_history_no_truncate_guards.sql';
const guards = {
  name: guardsName,
  sql: readFileSync(new URL(`../supabase/migrations/${guardsName}`, import.meta.url), 'utf8'),
};
const baseline = { reviewFrom: '0', preexisting: null, ceiling: 0, entries: [] };
const replayable = [
  { name, sql },
  { name: budgetsName, sql: budgetsSql },
  guards,
];

test('slice A migration passes static RLS, exact scope, index, recovery and append-only review', () => {
  const result = evaluate([{ name, sql }, guards], baseline);
  assert.deepEqual(result.problems, []);
  assert.deepEqual(result.reviewed.sort(), ['system_email_audit', 'system_email_effects', 'system_email_issuances']);
  assert.equal((sql.match(/TO service_role USING \(true\) WITH CHECK \(true\)/g) ?? []).length, 3);
  assert.doesNotMatch(sql, /CREATE POLICY[^;]*TO (?:anon|authenticated|PUBLIC)/i);
  assert.match(sql, /REVOKE ALL[^;]*FROM PUBLIC, anon, authenticated/);
  assert.match(sql, /UNIQUE \(purpose, source_id, generation\)/);
  assert.match(sql, /issuance_id uuid NOT NULL UNIQUE/);
});

test('slice C4 budgets migration adds the fourth registered table and passes the same review', () => {
  const result = evaluate(replayable, baseline);
  assert.deepEqual(result.problems, []);
  assert.deepEqual(result.reviewed.sort(), [...SYSTEM_IDENTITY_EMAIL_TABLES].sort());
  assert.match(budgetsSql, /UNIQUE \(purpose, recipient_key, window_start\)/);
  assert.match(budgetsSql, /recipient_key text NOT NULL CHECK \(recipient_key ~ '\^\[0-9a-f\]\{64\}\$'\)/);
  assert.doesNotMatch(budgetsSql, /CREATE POLICY[^;]*TO (?:anon|authenticated|PUBLIC)/i);
  assert.match(budgetsSql, /ALTER TABLE public\.system_email_audit\s+ALTER COLUMN issuance_id DROP NOT NULL/);
  assert.match(budgetsSql, /system_email_audit_denial_scope_check/);
});

test('the budgets table is reviewed like any other: RLS and the restore note are not optional', () => {
  const withoutRls = evaluate(
    [
      { name, sql },
      {
        name: budgetsName,
        sql: budgetsSql.replace(
          'ALTER TABLE public.system_email_budgets ENABLE ROW LEVEL SECURITY;',
          '',
        ),
      },
    ],
    baseline,
  );
  assert.ok(
    withoutRls.findings.some(
      (finding) => finding.table === 'system_email_budgets' && finding.reason === 'RLS_DISABLED',
    ),
  );
  const withoutRestore = evaluate(
    [{ name, sql }, { name: budgetsName, sql: budgetsSql.replace(/^-- Restore path:/m, '-- No restore:') }],
    baseline,
  );
  assert.ok(
    withoutRestore.findings.some(
      (finding) => finding.table === 'system_email_budgets' && finding.reason === 'RESTORE_PATH_MISSING',
    ),
  );
});

test('unregistered tenantless tables are refused even with a system class declaration', () => {
  for (const declaredClass of [undefined, 'SYSTEM_IDENTITY_EMAIL']) {
    assert.equal(classifyTableScope({ table: 'unregistered_mail', hasTenantId: false,
      hasOrganizationId: false, declaredClass, owner: 'identity platform' }).ok, false);
  }
  for (const table of SYSTEM_IDENTITY_EMAIL_TABLES) {
    assert.deepEqual(classifyTableScope({ table, hasTenantId: false, hasOrganizationId: false,
      declaredClass: 'SYSTEM_IDENTITY_EMAIL', owner: 'identity platform' }), { ok: true, scopeClass: 'SYSTEM_IDENTITY_EMAIL' });
    assert.equal(classifyTableScope({ table, hasTenantId: true, hasOrganizationId: false,
      declaredClass: 'SYSTEM_IDENTITY_EMAIL', owner: 'identity platform' }).ok, false);
  }
});

test('removing audit immutability or RLS is rejected without baseline changes', () => {
  const missingTrigger = sql.replace(/CREATE TRIGGER system_email_audit_immutable[^;]+;/, '');
  assert.notEqual(missingTrigger, sql);
  assert.ok(evaluate([{ name, sql: missingTrigger }, guards], baseline).findings.some((f) => f.reason === 'HISTORY_NOT_APPEND_ONLY'));
  const missingRls = sql.replace('ALTER TABLE public.system_email_effects ENABLE ROW LEVEL SECURITY;', '');
  assert.ok(evaluate([{ name, sql: missingRls }, guards], baseline).findings.some((f) => f.reason === 'RLS_DISABLED'));
});
