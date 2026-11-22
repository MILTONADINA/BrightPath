import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classifyTableScope, evaluate, SYSTEM_IDENTITY_EMAIL_TABLES } from './check-migration-review.mjs';

const name = '20261122115103_system_identity_email.sql';
const sql = readFileSync(new URL(`../supabase/migrations/${name}`, import.meta.url), 'utf8');
const baseline = { reviewFrom: '0', preexisting: null, ceiling: 0, entries: [] };

test('slice A migration passes static RLS, exact scope, index, recovery and append-only review', () => {
  const result = evaluate([{ name, sql }], baseline);
  assert.deepEqual(result.problems, []);
  assert.deepEqual(result.reviewed.sort(), [...SYSTEM_IDENTITY_EMAIL_TABLES].sort());
  assert.equal((sql.match(/TO service_role USING \(true\) WITH CHECK \(true\)/g) ?? []).length, 3);
  assert.doesNotMatch(sql, /CREATE POLICY[^;]*TO (?:anon|authenticated|PUBLIC)/i);
  assert.match(sql, /REVOKE ALL[^;]*FROM PUBLIC, anon, authenticated/);
  assert.match(sql, /UNIQUE \(purpose, source_id, generation\)/);
  assert.match(sql, /issuance_id uuid NOT NULL UNIQUE/);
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
  assert.ok(evaluate([{ name, sql: missingTrigger }], baseline).findings.some((f) => f.reason === 'HISTORY_NOT_APPEND_ONLY'));
  const missingRls = sql.replace('ALTER TABLE public.system_email_effects ENABLE ROW LEVEL SECURITY;', '');
  assert.ok(evaluate([{ name, sql: missingRls }], baseline).findings.some((f) => f.reason === 'RLS_DISABLED'));
});
