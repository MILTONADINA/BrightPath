// INV-SEC-235: production custody/transitions, PostgreSQL engine, provider HTTP double.
require('ts-node/register/transpile-only');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { PGlite } = require('@electric-sql/pglite');
const { BffSessionCrypto } = require('./bff-session-crypto.helper');
const { BffSessionStore } = require('./bff-session.store');
const { BffSessionLifecycle } = require('./bff-session-lifecycle.helper');
const { BffProviderExchange } = require('./bff-provider-exchange.helper');
const USER = '10000000-0000-4000-8000-000000000061';
const PROVIDER = '20000000-0000-4000-8000-000000000061';
const OTHER = '20000000-0000-4000-8000-000000000062';
// Verbatim migration inputs; gate [84] checks freshness against the sources.
const root = resolve(__dirname, '../../test/fixtures/canonical-mount');
const jwt = () => ['header', Buffer.from(JSON.stringify({ sub: USER, session_id: PROVIDER })).toString('base64url'), 'signature'].join('.');

async function main() {
  const db = new PGlite();
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
      CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);
      CREATE TABLE auth.sessions(id uuid PRIMARY KEY, user_id uuid NOT NULL, not_after timestamptz);
      CREATE TABLE auth.refresh_tokens(session_id uuid REFERENCES auth.sessions(id) ON DELETE CASCADE);
      CREATE TABLE public.tenants(id uuid PRIMARY KEY);
      INSERT INTO auth.users VALUES ('${USER}');
      INSERT INTO auth.sessions VALUES ('${PROVIDER}', '${USER}', NULL), ('${OTHER}', '${USER}', NULL);
      INSERT INTO auth.refresh_tokens VALUES ('${PROVIDER}'), ('${OTHER}');`);
    await db.exec(readFileSync(resolve(root, 'supabase/migrations/20260906020000_durable_bff_sessions.sql'), 'utf8'));
    const migration = resolve(root, 'supabase/migrations/20261213080000_sec061_refresh_family.sql');
    {
      let sql = readFileSync(migration, 'utf8');
      if (process.env.BP_SEC061_MUTATION === 'reuse-check') {
        const guard = 'IF s.consumed_refresh_hashes && p_hashes THEN';
        assert.equal(sql.split(guard).length, 2, 'mutation must replace exactly one guard');
        sql = sql.replace(guard, 'IF false THEN');
      }
      await db.exec(sql);
    }
    const prisma = { $queryRaw: async (sql) => (await db.query(sql.text, sql.values)).rows };
    const crypto = new BffSessionCrypto('k1', [{ id: 'k1', handleKey: Buffer.alloc(32, 1), encryptionKey: Buffer.alloc(32, 2) }]);
    const store = new BffSessionStore(prisma, crypto);
    const expiry = new Date(Date.now() + 600000);
    const create = async () => store.create(await store.beginLogin(USER, expiry),
      { userId: USER, tenantId: null, scope: 'identity' },
      { accessToken: jwt(), refreshToken: 'refresh-1' }, expiry, expiry);
    let exchanges = 0;
    const provider = new BffProviderExchange('https://identity.example.test', 'test-key-1', 1000, async (_url, options) => {
      assert.equal(options.method, 'POST');
      assert.equal(JSON.parse(options.body).refresh_token, 'refresh-1');
      exchanges++;
      // Provider parent reuse can return the same token. The backend must still
      // remember what it consumed instead of trusting provider rotation policy.
      return new Response(JSON.stringify({ token_type: 'bearer', access_token: jwt(), refresh_token: 'refresh-1' }));
    });
    const principal = { userId: USER, tenant_id: null };
    const lifecycle = new BffSessionLifecycle(prisma, store, provider,
      { validateProviderAccessToken: async () => principal }, { authenticate: async () => principal },
      { idleMs: 300000, absoluteMs: 600000, loginAttemptMs: 10000, refreshAttemptMs: 10000 });
    const original = await create();
    const rotated = await lifecycle.refresh(original.handle);
    assert.notEqual(rotated.handle, original.handle);
    assert.equal(exchanges, 1, 'normal single refresh works');
    const receipts = (await db.query('SELECT consumed_refresh_hashes, consumed_refresh_count FROM public.bff_sessions WHERE id=$1', [original.binding.sessionId])).rows[0];
    console.log('SEC-061 normal_single_refresh=accepted provider_exchanges=1');
    const restoredCrypto = new BffSessionCrypto('k2', [
      { id: 'k1', handleKey: Buffer.alloc(32, 1), encryptionKey: Buffer.alloc(32, 2) },
      { id: 'k2', handleKey: Buffer.alloc(32, 3), encryptionKey: Buffer.alloc(32, 4) },
    ]);
    const restored = new BffSessionLifecycle(prisma, new BffSessionStore(prisma, restoredCrypto), provider,
      { validateProviderAccessToken: async () => principal }, { authenticate: async () => principal },
      { idleMs: 300000, absoluteMs: 600000, loginAttemptMs: 10000, refreshAttemptMs: 10000 });
    let ended = 0;
    await assert.rejects(restored.refresh(rotated.handle, () => { ended++; }), { status: 401 }, 'consumed provider refresh token must be refused');
    assert.deepEqual(receipts.consumed_refresh_hashes, crypto.digestRefreshToken('refresh-1', original.binding));
    assert.equal(receipts.consumed_refresh_count, 1);
    assert.match(receipts.consumed_refresh_hashes[0], /^k1\.[0-9a-f]{64}$/);
    assert.equal(JSON.stringify(receipts).includes('refresh-1'), false);
    assert.equal(ended, 1, 'reused family clears browser cookies');
    assert.equal(exchanges, 1, 'replay never reaches the provider token endpoint');
    const session = (await db.query('SELECT state, credential_envelope FROM public.bff_sessions WHERE id=$1', [original.binding.sessionId])).rows[0];
    assert.equal(session.state, 'REVOKED');
    assert.equal(session.credential_envelope, null);
    assert.equal((await db.query('SELECT id FROM auth.sessions WHERE id=$1', [PROVIDER])).rows.length, 0);
    assert.equal((await db.query('SELECT session_id FROM auth.refresh_tokens WHERE session_id=$1', [PROVIDER])).rows.length, 0);
    assert.equal((await db.query('SELECT id FROM auth.sessions WHERE id=$1', [OTHER])).rows.length, 1);
    const events = (await db.query("SELECT user_id, session_id, kind FROM public.bff_session_events WHERE session_id=$1 AND kind='REVOKED'", [original.binding.sessionId])).rows;
    assert.deepEqual(events, [{ user_id: USER, session_id: original.binding.sessionId, kind: 'REVOKED' }]);
    const columns = (await db.query("SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='bff_session_events' ORDER BY ordinal_position")).rows.map((row) => row.column_name);
    assert.deepEqual(columns, ['id', 'user_id', 'session_id', 'kind', 'created_at']);
    assert.equal(JSON.stringify(events).includes('refresh-1'), false);
    const durable = (await db.query('SELECT consumed_refresh_hashes, consumed_refresh_count FROM public.bff_sessions WHERE id=$1', [original.binding.sessionId])).rows[0];
    assert.deepEqual(durable, receipts, 'retain receipts until the family is purged');
    console.log('SEC-061 consumed_replay=401 bff_family=REVOKED provider_family=gone sibling=LIVE audit=REVOKED plaintext_receipts=0');
    const rls = (await db.query("SELECT relrowsecurity FROM pg_class WHERE oid='public.bff_sessions'::regclass")).rows[0];
    assert.equal(rls.relrowsecurity, true);
    for (const role of ['anon', 'authenticated']) {
      const acl = (await db.query("SELECT has_function_privilege($1, 'public.bff_consume_refresh(uuid,uuid,uuid,integer,text[],uuid)', 'EXECUTE') AS allowed", [role])).rows[0];
      assert.equal(acl.allowed, false);
      await db.exec(`SET ROLE ${role}`);
      await assert.rejects(db.query('SELECT consumed_refresh_hashes FROM public.bff_sessions'));
      await db.exec('RESET ROLE');
    }
    assert.equal((await db.query("SELECT has_function_privilege('service_role', 'public.bff_consume_refresh(uuid,uuid,uuid,integer,text[],uuid)', 'EXECUTE') AS allowed")).rows[0].allowed, true);
    await db.query('DELETE FROM public.bff_sessions WHERE id=$1', [original.binding.sessionId]);
    assert.equal((await db.query('SELECT * FROM public.bff_session_handle_history WHERE session_id=$1', [original.binding.sessionId])).rows.length, 0);
    console.log('SEC-061 migration_replay=PASS existing_row_receipts=PASS RLS=enabled client_receipt_access=denied RPC=service_role_only cleanup=cascade');
  } finally { await db.close(); }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
