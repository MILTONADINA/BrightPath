import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import { replayChain } from './lib/pglite-whole-chain-replay.mjs';
import { runHostedBootstrap } from '../backend/scripts/bootstrap-hosted-operator.mjs';
import { ARGS, ENV, FACTOR, SUBJECT, OWNER_OPERATIONS } from './lib/hosted-operator-fixture.mjs';

test('P7 PostgreSQL concurrent double run waits on the platform lock and commits exactly one set', { timeout: 120000 }, async () => {
  // An OWN native throwaway stack, never the shared Supabase stack. Unix socket
  // only, no TCP listener or ambient database URL. Requires initdb/pg_ctl on PATH.
  const dir = mkdtempSync(join(tmpdir(), 'bp-job-p7-'));
  const data = join(dir, 'data');
  const clients = [];
  let started = false;
  const command = (name, args) => execFileSync(name, args, { encoding: 'utf8', stdio: 'pipe' });
  try {
    command('initdb', ['-D', data, '-A', 'trust', '--no-locale', '-E', 'UTF8']);
    command('pg_ctl', ['-D', data, '-l', join(dir, 'postgres.log'), '-o', `-k ${dir} -h '' -p 5432`, '-w', 'start']);
    started = true;
    const pid = Number(readFileSync(join(data, 'postmaster.pid'), 'utf8').split('\n')[0]);
    assert.ok(Number.isSafeInteger(pid) && pid > 0);
    console.log(`P7 own PostgreSQL PID recorded: ${pid}`);
    const connect = async (application_name) => {
      const db = new pg.Client({ host: dir, database: 'postgres', application_name });
      db.on('notice', () => {});
      await db.connect(); clients.push(db); return db;
    };
    const admin = await connect('bp-job-p7-admin');
    const { files, failures } = await replayChain('supabase/migrations', {
      database: { exec: (sql) => admin.query(sql) },
    });
    assert.deepEqual(failures, []);
    console.log(`P7 PostgreSQL migration replay: migrations=${files.length} failures=0`);
    await admin.query(`INSERT INTO auth.users (id,email,role,email_confirmed_at)
      VALUES ($1,'operator@fixture.example','authenticated',now())`, [SUBJECT]);
    await admin.query(`INSERT INTO auth.mfa_factors (id,user_id,factor_type,status)
      VALUES ($1,$2,'totp','verified')`, [FACTOR, SUBJECT]);
    const winner = await connect('bp-job-p7-winner');
    const loser = await connect('bp-job-p7-loser');
    let locked, release;
    const lockHeld = new Promise((r) => { locked = r; });
    const continueWinner = new Promise((r) => { release = r; });
    const run = (db, pause) => runHostedBootstrap(ARGS, {
      env: ENV,
      connect: async () => ({
        query: async (sql, values) => {
          const result = await db.query(sql, values);
          if (pause && sql.includes('pg_advisory_xact_lock')) { locked(); await continueWinner; }
          return result;
        }, close: async () => {},
      }),
      platformOperations: () => ['BP-TENANT-PROVISION-001', 'BP-GRANT-ISSUE-001'],
      releaseOwnerOperations: () => OWNER_OPERATIONS,
      out: () => {}, err: (line) => assert.equal(line, 'HOSTED_BOOTSTRAP_REFUSED'),
    });
    const first = run(winner, true);
    await lockHeld;
    const second = run(loser, false);
    try {
      await admin.query('SELECT pg_sleep(0.2)');
      const { rows } = await admin.query(`SELECT wait_event_type,wait_event FROM pg_stat_activity
        WHERE application_name='bp-job-p7-loser'`);
      assert.deepEqual(rows, [{ wait_event_type: 'Lock', wait_event: 'advisory' }]);
    } finally { release(); }
    assert.deepEqual(await Promise.all([first, second]), [0, 1]);
    for (const [table, count] of [['access_grants', 2], ['mfa_factor_bindings', 1], ['control_plane_audit_facts', 3]]) {
      assert.equal((await admin.query(`SELECT * FROM public.${table}`)).rows.length, count);
    }
    console.log('P7 PostgreSQL contention: two CLI transactions, one winner, grants=2 bindings=1 audits=3');
  } finally {
    await Promise.all(clients.map((c) => c.end()));
    if (started) command('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop']);
  }
});
