import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { budgetPacingSql, requireBudgetTarget, waitForBudgetHeadroom } from './list-a-budget-pacing.ts';

const tenant = '5e1f0001-0000-4000-8000-000000000001';
const leaf = '5e1f0002-0000-4000-8000-000000000001';
const operator = '5e1f000d-0000-4000-8000-000000000001';

test('pacing leaves invitation and seeded MFA capacity/window values byte-identical to HEAD', () => {
  const root = new URL('../../../', import.meta.url);
  const policies = [
    { path: 'backend/src/identity/identity-invitation-issue-policy.helper.ts',
      names: ['O_21_1_ISSUES_PER_INVITER_PER_HOUR = 20', 'O_21_1_PENDING_PER_LEAF = 150'] },
    { path: 'deploy/selfhost/staging/gen-staging-bff-env.sh',
      names: ['BFF_VERIFICATION_LIMIT=3', 'BFF_VERIFICATION_WINDOW_SECONDS=900'] },
  ];
  for (const { path, names } of policies) {
    const after = readFileSync(new URL(path, root), 'utf8');
    const before = execFileSync('git', ['show', `HEAD:${path}`], { cwd: root, encoding: 'utf8' });
    assert.equal(after, before, 'pacing never edits a product limit or seed policy');
    for (const name of names) {
      const position = after.indexOf(name);
      assert.ok(position >= 0);
      const line = after.slice(0, position).split('\n').length;
      const value = name.match(/(?:=|= )([0-9]+)$/)?.[1];
      assert.ok(value);
      console.log(`POLICY_CAPACITY file=${path}:${line} before=${value} after=${value} unchanged=true`);
    }
  }
});

test('pacing refuses another origin/project and malformed policy before querying', () => {
  assert.throws(() => requireBudgetTarget({ COMPOSE_PROJECT_NAME: 'other' }));
  assert.throws(() => requireBudgetTarget({ COMPOSE_PROJECT_NAME: 'bp-v1b-20261127', APP_URL: 'https://example.com' }));
  for (const [limit, window] of [[1, 900], [3, 0], [3, 3601], [3, NaN]]) {
    assert.throws(() => budgetPacingSql('operator-mfa', limit, window));
  }
});

test('waiter sleeps the entire requested window and rechecks; zero does not sleep', async () => {
  const waits = [91_000, 2_000, 0];
  const slept: number[] = [];
  await waitForBudgetHeadroom('invitations', () => waits.shift() ?? -1, async ms => { slept.push(ms); });
  assert.deepEqual(slept, [91_000, 2_000]);
  assert.deepEqual(waits, []);
});

test('invalid or persistently occupied budgets fail without a mutation or premature retry', async () => {
  for (const wait of [-1, NaN, 3_601_001]) {
    await assert.rejects(waitForBudgetHeadroom('operator-mfa', () => wait, async () => assert.fail('must not sleep')));
  }
  const slept: number[] = [];
  await assert.rejects(waitForBudgetHeadroom('operator-mfa', () => 900_000, async ms => { slept.push(ms); }), /four full-window waits/);
  assert.deepEqual(slept, [900_000, 900_000, 900_000, 900_000]);
});

test('real SQL waits for rolling invitation/MFA headroom and preserves every retained row', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`CREATE TABLE profiles (id uuid, tenant_id uuid, email text);
    CREATE TABLE identity_invitations (tenant_id uuid, organization_id uuid, issued_by uuid,
      created_at timestamptz, state text, expires_at timestamptz);
    CREATE TABLE bff_ceremony_failures (user_id uuid, purpose text, occurred_at timestamptz);
    INSERT INTO profiles VALUES ('${operator}', '${tenant}', 'synthetic.stepup@example.org');
    INSERT INTO identity_invitations SELECT '${tenant}', '${leaf}', '${operator}',
      now()-interval '3500 seconds', 'pending', now()+interval '72 hours' FROM generate_series(1, 14);
    INSERT INTO bff_ceremony_failures VALUES ('${operator}', 'ELEVATE_ROLE_GRANT', now()-interval '800 seconds');`);
  async function wait(kind: 'invitations' | 'operator-mfa'): Promise<number> {
    const results = await db.exec(budgetPacingSql(kind));
    const row = results.flatMap(result => result.rows).find(row => typeof row.wait_ms === 'number');
    assert.ok(row && typeof row.wait_ms === 'number');
    return row.wait_ms;
  }
  assert.equal(await wait('invitations'), 0, '14 retained issues leave twice the three-issue consumption');
  assert.equal(await wait('operator-mfa'), 0, 'one retained failure leaves wrong-code + successful reservation');
  await db.exec(`INSERT INTO identity_invitations VALUES ('${tenant}', '${leaf}', '${operator}',
      now()-interval '3500 seconds', 'pending', now()+interval '72 hours');
    INSERT INTO bff_ceremony_failures VALUES ('${operator}', 'ELEVATE_ROLE_GRANT', now()-interval '800 seconds');`);
  for (const kind of ['invitations', 'operator-mfa']) {
    assert.ok(kind === 'invitations' || kind === 'operator-mfa');
    const sql = budgetPacingSql(kind);
    assert.match(sql, /^BEGIN READ ONLY;/);
    assert.doesNotMatch(sql, /\b(INSERT|UPDATE|DELETE|TRUNCATE|ALTER|DROP)\b/i);
    const ms = await wait(kind);
    assert.ok(ms > 90_000 && ms <= 101_000, 'waits for the row that frees required headroom');
  }
  assert.equal((await db.query('SELECT * FROM identity_invitations')).rows.length, 15);
  assert.equal((await db.query('SELECT * FROM bff_ceremony_failures')).rows.length, 2);
  await db.exec(`INSERT INTO identity_invitations SELECT '${tenant}', '${leaf}', '${operator}',
    now()-interval '2 hours', 'pending', now()+interval '72 hours' FROM generate_series(1, 130);`);
  assert.ok(await wait('invitations') > 71 * 3600_000, 'pending leaf capacity cannot be bypassed by an expired hourly count');
});
