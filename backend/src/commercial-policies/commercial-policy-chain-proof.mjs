import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// INV-AUTHZ-564 against the whole committed migration chain, in memory.
// Run from the checkout root:
// node --import tsx backend/src/commercial-policies/commercial-policy-chain-proof.mjs
const root = process.cwd();
const { replayChain } = await import(
  pathToFileURL(join(root, 'scripts/lib/pglite-whole-chain-replay.mjs')).href
);
const require = createRequire(import.meta.url);
const { CommercialPolicyService } = require('./commercial-policy.service.ts');

const migration = '20261230011800_commercial_policy_lifecycles.sql';
// Jest runs a copy of the migration; the copy must be the migration.
assert.equal(
  readFileSync(join(root, 'supabase/migrations', migration), 'utf8'),
  readFileSync(
    new URL('./commercial-policy-schema.spec-helper.sql', import.meta.url),
    'utf8',
  ),
);
const { db, files, failures } = await replayChain(
  join(root, 'supabase/migrations'),
);
try {
  assert.deepEqual(failures, []);
  assert.ok(files.includes(migration));
  console.log(`PASS whole-chain replay: ${files.length} migrations, 0 failures`);

  const sql = (text, values = []) => db.query(text, values);
  const over = (client) => (statement) =>
    client.query(statement.text, statement.values).then((result) => result.rows);
  const tenant = '00000000-0000-4000-8000-000000000001';
  const drafter = '00000000-0000-4000-8000-000000000002';
  const publisher = '00000000-0000-4000-8000-000000000003';
  await sql(
    `INSERT INTO public.tenants
      (id, name, type, slug, status, subscription_status, subscription_tier, country_code, currency, timezone)
     VALUES ($1, 'Practice school', 'school', 'policy-proof', 'pending', 'pending', NULL, 'KE', 'KES', 'Africa/Nairobi')`,
    [tenant],
  );
  // A platform operator has a tenant-less users mirror (INV-AUTHZ-172).
  for (const [id, mailbox] of [
    [drafter, 'drafter@platform.example'],
    [publisher, 'publisher@platform.example'],
  ]) {
    await sql('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [
      id,
      mailbox,
    ]);
    await sql(
      `INSERT INTO public.users (id, email, first_name, last_name)
       VALUES ($1, $2, 'Practice', 'Operator') ON CONFLICT (id) DO NOTHING`,
      [id, mailbox],
    );
  }
  await sql('SET ROLE service_role');
  const service = new CommercialPolicyService(
    {
      query: over(db),
      transaction: (work) => db.transaction((tx) => work({ query: over(tx) })),
    },
    { assert: async () => {} },
  );
  const run = async (family, scope, terms) => {
    const draft = await service.draft(drafter, family, {
      tenant_id: scope,
      intent_id: `${family}-${scope}`,
      reason: 'Practice proof',
      terms,
    });
    return service.publish(publisher, family, draft.id, {
      tenant_id: scope,
      intent_id: `publish-${family}-${scope}`,
    });
  };
  const cancellation = await run('cancellation', tenant, {
    notice_period_days: 1,
    appeal_period_days: 1,
    reactivation_window_days: 1,
    retained_paths: ['export'],
    source_ref: 'practice-agreement',
  });
  const subscription = {
    grace_period_hours: null,
    notice_hours: null,
    appeal_window_hours: null,
    skew_tolerance_seconds: 0,
    outage_rule: null,
    allows_immediate_cancel: false,
    minimum_rights: [],
  };
  await run('subscription', null, subscription);
  await run('subscription', tenant, subscription);
  assert.equal(cancellation.version, 1);
  console.log(
    'PASS persistence: draft and two-person publication of both families as service_role',
  );

  for (const [statement, refusal] of [
    ['DELETE FROM public.tenant_cancellation_policies', /./],
    [
      'UPDATE public.tenant_cancellation_policies SET source_ref = source_ref',
      /append-only|permission denied/,
    ],
    ['DELETE FROM public.subscription_policies', /./],
    [
      'UPDATE public.commercial_policy_drafts SET reason = reason',
      /permission denied/,
    ],
    ['DELETE FROM public.commercial_policy_publications', /permission denied/],
  ])
    await assert.rejects(sql(statement), refusal, statement);
  await sql('RESET ROLE');
  // The triggers hold even for the owner role, which grants do not bind.
  for (const table of [
    'commercial_policy_drafts',
    'commercial_policy_publications',
  ]) {
    await assert.rejects(sql(`DELETE FROM public.${table}`), /append-only/);
    const rls = await sql(
      'SELECT relrowsecurity FROM pg_class WHERE oid = $1::regclass',
      [`public.${table}`],
    );
    assert.equal(rls.rows[0].relrowsecurity, true);
    for (const role of ['anon', 'authenticated']) {
      const grant = await sql(
        `SELECT has_table_privilege($1, $2, 'SELECT,INSERT,UPDATE,DELETE') AS any`,
        [role, `public.${table}`],
      );
      assert.equal(grant.rows[0].any, false);
    }
  }
  console.log(
    'PASS authorization: append-only history, row security, no client role grant',
  );
} finally {
  await db.close();
}
