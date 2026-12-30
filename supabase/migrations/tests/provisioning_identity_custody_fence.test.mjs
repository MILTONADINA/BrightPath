import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test, after } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

const migration = new URL(
  '../20261207010000_provisioning_identity_custody_fence.sql',
  import.meta.url
);
const sql = readFileSync(migration, 'utf8');
const user = '10000000-0000-4000-8000-000000000001';
const attempt = '20000000-0000-4000-8000-000000000001';
const tenant = '30000000-0000-4000-8000-000000000001';
const token = '40000000-0000-4000-8000-000000000001';

async function fixture(
  metadata = { schema_version: 1, identity_custody: 'verified', auth_user_id: user }
) {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE public.security_audit_events (
      id uuid PRIMARY KEY, tenant_id uuid NOT NULL, event_type text NOT NULL,
      metadata jsonb, resolved boolean DEFAULT false
    );
    CREATE TABLE public.profiles (id uuid PRIMARY KEY);
    CREATE TABLE public.users (id uuid PRIMARY KEY);
  `);
  await db.exec(sql);
  await db.query(
    `INSERT INTO public.security_audit_events (id, tenant_id, event_type, metadata)
    VALUES ($1, $2, 'provisioning_cleanup_required', $3)`,
    [attempt, tenant, metadata]
  );
  return db;
}
const claim = (db) =>
  db.query(
    `UPDATE public.security_audit_events SET provisioning_cleanup_claim=$1
  WHERE id=$2 AND tenant_id=$3 AND provisioning_cleanup_claim IS NULL
    AND NOT provisioning_identity_attached RETURNING id`,
    [token, attempt, tenant]
  );

for (const table of ['profiles', 'users']) {
  test(`${table}: attachment-first refuses the cleanup CAS, even after row removal`, async () => {
    const db = await fixture();
    try {
      await db.query(`INSERT INTO public.${table} (id) VALUES ($1)`, [user]);
      await db.query(`DELETE FROM public.${table} WHERE id=$1`, [user]);
      assert.equal((await claim(db)).rows.length, 0);
    } finally {
      await db.close();
    }
  });
  test(`${table}: cleanup-first refuses every attachment writer and retains the fence after resolution`, async () => {
    const db = await fixture();
    try {
      assert.equal((await claim(db)).rows.length, 1);
      await assert.rejects(
        db.query(`INSERT INTO public.${table} (id) VALUES ($1)`, [user]),
        /held for cleanup/
      );
      await db.exec(`UPDATE public.security_audit_events SET resolved=true`);
      await assert.rejects(
        db.query(`INSERT INTO public.${table} (id) VALUES ($1)`, [user]),
        /held for cleanup/
      );
      assert.equal((await db.query(`SELECT * FROM public.${table}`)).rows.length, 0);
    } finally {
      await db.close();
    }
  });
}

test('missing/unsupported schema and unverified custody cannot claim, even with empty identity tables', async () => {
  for (const metadata of [
    { auth_user_id: user, identity_custody: 'verified' },
    { schema_version: 2, auth_user_id: user, identity_custody: 'verified' },
    { schema_version: 1, auth_user_id: user, identity_custody: 'unknown' },
  ]) {
    const db = await fixture(metadata);
    try {
      await assert.rejects(claim(db), /custody is not verified/);
    } finally {
      await db.close();
    }
  }
});

test('a persisted claim cannot be stolen, cleared, deleted or retargeted by stale writers', async () => {
  const db = await fixture();
  try {
    await claim(db);
    for (const statement of [
      'UPDATE public.security_audit_events SET provisioning_cleanup_claim=NULL',
      'UPDATE public.security_audit_events SET provisioning_cleanup_claim=gen_random_uuid()',
      "UPDATE public.security_audit_events SET metadata='{}'::jsonb",
      'UPDATE public.security_audit_events SET provisioning_identity_attached=true',
      'DELETE FROM public.security_audit_events',
      'TRUNCATE public.security_audit_events',
    ])
      await assert.rejects(db.exec(statement), /claim is retained/);
    assert.equal(
      (await db.query('SELECT provisioning_cleanup_claim FROM public.security_audit_events'))
        .rows[0].provisioning_cleanup_claim,
      token
    );
  } finally {
    await db.close();
  }
});

test('an identity occupied before receipt persistence still refuses a direct claim update', async () => {
  const db = await fixture();
  try {
    await db.exec(
      'ALTER TABLE public.profiles DISABLE TRIGGER profiles_provisioning_custody_fence'
    );
    await db.query('INSERT INTO public.profiles VALUES ($1)', [user]);
    await db.exec('ALTER TABLE public.profiles ENABLE TRIGGER profiles_provisioning_custody_fence');
    await assert.rejects(claim(db), /already attached/);
  } finally {
    await db.close();
  }
});

const replay = replayChain(new URL('..', import.meta.url).pathname);
after(async () => (await replay).db.close());
test('the additive custody migration applies in the complete migration chain', async () => {
  const result = await replay;
  assert.deepEqual(
    result.failures.filter((item) => item.file === migration.pathname.split('/').at(-1)),
    []
  );
  const columns = await result.db.query(`SELECT column_name FROM information_schema.columns
    WHERE table_schema='public' AND table_name='security_audit_events'
      AND column_name IN ('provisioning_cleanup_claim','provisioning_identity_attached')`);
  assert.equal(columns.rows.length, 2);
});
