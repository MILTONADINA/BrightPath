// Test-only negative controls. Normal runner schema is the tracked chain only.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(new URL('../backend/package.json', import.meta.url));
const { Client } = require('pg');

export async function applyProfileTenantProofMutation(url, container, mode) {
  const target = new URL(url);
  assert.equal(target.hostname, '127.0.0.1');
  assert.equal(target.pathname, '/r10');
  assert.match(container, /^bp-job-w2-01a-r10-/);
  assert.ok(
    [
      '--drop-trigger',
      '--without-prior-membership-check',
      '--without-departure-check',
      '--volatile-admission',
    ].includes(mode)
  );
  const db = new Client({ connectionString: target.href });
  await db.connect();
  try {
    if (mode === '--drop-trigger') {
      await db.query('DROP TRIGGER profiles_tenant_binding_guard ON public.profiles');
    } else if (mode === '--without-departure-check') {
      await db.query('DROP TRIGGER profiles_tenant_departure_guard ON public.profiles');
    } else {
      const { rows } = await db.query(
        "SELECT pg_get_functiondef('public.guard_profile_tenant_binding()'::regprocedure) AS definition"
      );
      const before = rows[0].definition;
      const check = `IF NEW.tenant_id IS NOT NULL AND NOT
        public.profile_has_active_tenant_membership(NEW.id, NEW.tenant_id) THEN`;
      const from = mode === '--volatile-admission' ? 'STABLE' : check;
      const to = mode === '--volatile-admission' ? 'VOLATILE' : 'IF false THEN';
      assert.ok(before.includes(from), 'negative-control target must exist');
      const mutated = before.replace(from, to);
      assert.notEqual(mutated, before);
      await db.query(mutated);
      const after = await db.query(
        `SELECT pg_get_functiondef(oid) AS definition, provolatile
           FROM pg_proc WHERE oid='public.guard_profile_tenant_binding()'::regprocedure`
      );
      if (mode === '--volatile-admission') assert.equal(after.rows[0].provolatile, 'v');
      else assert.ok(after.rows[0].definition.includes(to));
    }
    const { rows } = await db.query(`SELECT tgname FROM pg_trigger
      WHERE tgrelid='public.profiles'::regclass AND NOT tgisinternal`);
    if (mode === '--drop-trigger')
      assert.ok(!rows.some((r) => r.tgname === 'profiles_tenant_binding_guard'));
    if (mode === '--without-departure-check')
      assert.ok(!rows.some((r) => r.tgname === 'profiles_tenant_departure_guard'));
    console.log(`R10_PROOF_MUTATION ${mode} rc=0`);
  } finally {
    await db.end();
  }
}

test('R10/R11 negative controls refuse foreign databases and unknown modes before connecting', async () => {
  const url = 'postgresql://postgres@127.0.0.1:1/r10';
  const container = 'bp-job-w2-01a-r10-fixture';
  await assert.rejects(
    applyProfileTenantProofMutation(
      url.replace('127.0.0.1', 'example.test'),
      container,
      '--drop-trigger'
    ),
    /127.0.0.1/
  );
  await assert.rejects(
    applyProfileTenantProofMutation(url.replace('/r10', '/foreign'), container, '--drop-trigger'),
    /r10/
  );
  await assert.rejects(
    applyProfileTenantProofMutation(url, 'unowned-container', '--drop-trigger'),
    {
      code: 'ERR_ASSERTION',
    }
  );
  await assert.rejects(applyProfileTenantProofMutation(url, container, '--unknown'), {
    code: 'ERR_ASSERTION',
  });
});
