import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { replayChain } from './pglite-whole-chain-replay.mjs';
import { runHostedBootstrap } from '../../backend/scripts/bootstrap-hosted-operator.mjs';

export const SUBJECT = '11111111-1111-4111-8111-111111111111';
export const OTHER = '22222222-2222-4222-8222-222222222222';
export const FACTOR = '33333333-3333-4333-8333-333333333333';
export const SECRET = 'test-only-bootstrap-confirmation-32-characters';
export const OWNER_OPERATIONS = [
  'control-plane:release-authority.admit-artifact',
  'control-plane:release-authority.admit-profile',
  'control-plane:release-authority.transition',
  'control-plane:release-authority.recover',
  'control-plane:release-authority.lookup',
];
export const ENV = {
  NODE_ENV: 'production',
  HOSTED_DATABASE: 'postgresql://fixture@hosted.example.test/postgres',
  BRIGHTPATH_BOOTSTRAP_DATABASE_HOST: 'hosted.example.test',
  BRIGHTPATH_HOSTED_BOOTSTRAP_SECRET: SECRET,
  OWNER_CONFIRMATION: SECRET,
};
export const ARGS = [
  '--provider-subject', SUBJECT,
  '--provider-factor-id', FACTOR,
  '--database-url-env', 'HOSTED_DATABASE',
  '--secret-env', 'OWNER_CONFIRMATION',
  '--reason', 'first operator fixture',
];

let snapshot;
async function schemaSnapshot() {
  const { db, failures } = await replayChain('supabase/migrations');
  try {
    assert.deepEqual(failures, [], 'the fixture must replay the complete migration chain');
    return await db.dumpDataDir();
  } finally { await db.close(); }
}

export async function fixture({ bootstrap = runHostedBootstrap } = {}) {
  snapshot ??= schemaSnapshot();
  // The snapshot was replayed with these extensions; a copy loaded without them
  // cannot maintain their indexes (public.users carries a trigram index).
  const db = new PGlite({ loadDataDir: await snapshot, extensions: { btree_gist, pg_trgm } });
  await db.waitReady;
  await db.query(`INSERT INTO auth.users (id,email,role,email_confirmed_at)
    VALUES ($1,'operator@fixture.example','authenticated',now()),
           ($2,'other@fixture.example','authenticated',now())`, [SUBJECT, OTHER]);
  await db.query(`INSERT INTO auth.mfa_factors (id,user_id,factor_type,status)
    VALUES ($1,$2,'totp','verified')`, [FACTOR, SUBJECT]);
  const out = [], err = [], statements = [];
  let connections = 0;
  let fault = () => false;
  // PGlite is one connection: serialize whole CLI transactions, not individual
  // queries. The concurrent-call proof covers once-only state, not PG contention.
  let tail = Promise.resolve();
  const run = (argv = ARGS, env = ENV) => {
    const result = tail.then(() => bootstrap(argv, {
      env,
      connect: async () => {
        connections++;
        return {
          query: async (sql, values) => {
            statements.push(sql);
            if (fault(sql)) throw new Error('injected persistence failure');
            return db.query(sql, values);
          },
          close: async () => {},
        };
      },
      platformOperations: () => ['BP-TENANT-PROVISION-001', 'BP-GRANT-ISSUE-001'],
      releaseOwnerOperations: () => OWNER_OPERATIONS,
      out: (line) => out.push(line), err: (line) => err.push(line),
    }));
    tail = result.then(() => undefined);
    return result;
  };
  return { db, run, out, err, statements, connections: () => connections,
    failWhen: (predicate) => { fault = predicate; } };
}

export async function withFixture(fn) {
  const f = await fixture();
  try { await fn(f); } finally { await f.db.close(); }
}

export async function assertEmpty(f) {
  for (const table of ['profiles', 'users', 'access_grants', 'mfa_factor_bindings', 'control_plane_audit_facts']) {
    assert.equal((await f.db.query(`SELECT * FROM public.${table}`)).rows.length, 0, table);
  }
}
