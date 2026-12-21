import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { strandedOperatorGrantSql, strandedOperatorGrants } from './operator-grant-fixture.ts';

const grantee = '5e1f000d-0000-4000-8000-00000000000b';
test('operator fixture census is read-only and restricted to the seeded recipient and issuer', () => {
  const sql = strandedOperatorGrantSql(grantee);
  assert.match(sql, /^BEGIN READ ONLY;/);
  assert.doesNotMatch(sql, /\b(INSERT|UPDATE|DELETE|TRUNCATE|ALTER|DROP)\b/i);
  assert.ok(sql.includes(`g.principal_id = '${grantee}'::uuid`));
  assert.ok(sql.includes("g.granted_by = '5e1f000d-0000-4000-8000-000000000001'::uuid"));
  assert.match(sql, /g\.tenant_id IS NULL AND g\.organization_id IS NULL/);
  assert.match(sql, /g\.scope_kind = 'PLATFORM' AND g\.role = 'platform_operator'/);
  assert.match(sql, /NOT EXISTS.*public\.platform_grant_revocations/);
  assert.match(sql, /LIMIT 2/);
});

test('operator fixture refuses malformed or unrelated recipients', () => {
  for (const value of ['not-a-uuid', '5e1f000d-0000-4000-8000-000000000001']) {
    assert.throws(() => strandedOperatorGrantSql(value));
  }
});

test('operator fixture refuses any other compose project or origin before querying', () => {
  assert.throws(() => strandedOperatorGrants(grantee, {
    COMPOSE_PROJECT_NAME: 'other-project', APP_URL: 'https://bp-staging-b.localhost:19443',
  }), /requires local stack B/);
  assert.throws(() => strandedOperatorGrants(grantee, {
    COMPOSE_PROJECT_NAME: 'bp-v1b-20261127', APP_URL: 'https://example.com',
  }));
});

test('stranded-grant cleanup cannot donate its elevation to the issue journey', () => {
  const source = readFileSync(new URL('./list-a-operator.spec.ts', import.meta.url), 'utf8');
  const before = source.slice(source.indexOf('test.beforeAll('), source.indexOf("test('BP-GRANT-ISSUE-001 (operator scope)"));
  assert.match(before, /browser\.newContext\(\{ baseURL \}\)/);
  assert.match(before, /await loginViaUI\(page, 'operator'\)/);
  assert.match(before, /await context\.close\(\)/);
  assert.match(source, /await completeStepUp\(page, 'operator', PLATFORM_PURPOSE, \{ refuseFirst: true \}\)/);
});
