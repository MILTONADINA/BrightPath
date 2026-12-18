// INV-MONEY-043 / INV-CONC-001: owned, isolated PostgreSQL 17, never Supabase.
// Narrow predecessor schema + the REAL existing ledger triggers and new migration.
// Run: node --test supabase/migrations/tests/w2_09a_aid_headroom.postgres.test.mjs
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { resolve } from 'node:path';
import test, { before, beforeEach, after } from 'node:test';
import pg from 'pg';

const root = resolve(import.meta.dirname, '../../..');
const migrations = resolve(root, 'supabase/migrations');
const tenant = '10000000-0000-4000-8000-000000000001';
const school = '20000000-0000-4000-8000-000000000001';
const student = '30000000-0000-4000-8000-000000000001';
const invoice = '40000000-0000-4000-8000-000000000001';
let server;
let directory;
let config;
let admin;
const connections = [];

async function connect() {
  const client = new pg.Client(config);
  await client.connect();
  connections.push(client);
  return client;
}

before(async () => {
  let errors = '';
  const providedUrl = process.env.AID_HEADROOM_POSTGRES_URL;
  if (providedUrl) {
    const url = new URL(providedUrl);
    assert.ok(['localhost', '127.0.0.1', '::1'].includes(url.hostname));
    assert.equal(url.pathname, '/brightpath_aid_headroom_proof');
    config = { connectionString: providedUrl, connectionTimeoutMillis: 1000 };
  } else {
    directory = await mkdtemp(resolve(tmpdir(), 'temp_w2_pg_'));
    const env = { PATH: process.env.PATH, HOME: process.env.HOME, LC_ALL: 'C' };
    const initialized = spawnSync(
      'initdb',
      ['-D', directory, '-A', 'trust', '-U', 'postgres', '--no-locale'],
      { env, encoding: 'utf8' }
    );
    assert.equal(initialized.status, 0, initialized.stderr);
    const socket = createServer();
    socket.listen(0, '127.0.0.1');
    await once(socket, 'listening');
    const port = socket.address().port;
    await new Promise((done) => socket.close(done));
    server = spawn(
      'postgres',
      ['-D', directory, '-h', '127.0.0.1', '-p', String(port), '-k', '', '-F'],
      { env, stdio: ['ignore', 'ignore', 'pipe'] }
    );
    console.log(
      `OWNED_POSTGRES pid=${server.pid}; host=127.0.0.1; port=${port}; data=${directory}`
    );
    server.stderr.on('data', (chunk) => {
      errors += chunk;
    });
    config = {
      host: '127.0.0.1',
      port,
      user: 'postgres',
      database: 'postgres',
      connectionTimeoutMillis: 1000,
    };
  }
  const deadline = Date.now() + 15_000;
  while (!admin) {
    try {
      admin = await connect();
    } catch (error) {
      if ((server && server.exitCode !== null) || Date.now() > deadline)
        throw new Error(`${error.message}: ${errors}`);
      await new Promise((done) => setTimeout(done, 50));
    }
  }
  console.log(
    `POSTGRES_VERSION ${(await admin.query('SHOW server_version')).rows[0].server_version}`
  );
  await admin.query(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role BYPASSRLS; END IF;
    END $$;
    CREATE TABLE students (id uuid PRIMARY KEY, tenant_id uuid, organization_id uuid);
    CREATE TABLE invoices (id uuid PRIMARY KEY, tenant_id uuid, student_id uuid, currency varchar(3), total_amount numeric(15,2), amount_paid numeric(15,2));
    CREATE TABLE collection_settlements (id uuid PRIMARY KEY, tenant_id uuid, organization_id uuid, amount numeric(15,2), state varchar(20), currency varchar(3));
    CREATE TABLE ledger_allocations (id uuid DEFAULT gen_random_uuid(), tenant_id uuid, organization_id uuid, obligation_id uuid, settlement_id uuid, currency varchar(3), kind text, amount numeric(15,2));
    CREATE TABLE ledger_adjustments (LIKE ledger_allocations INCLUDING DEFAULTS, status text, unwind_plan jsonb);
    CREATE TABLE finance_waivers (id uuid DEFAULT gen_random_uuid(), tenant_id uuid, organization_id uuid, invoice_id uuid, currency varchar(3), amount numeric(15,2), status text);
    CREATE TABLE aid_credits (id uuid DEFAULT gen_random_uuid(), tenant_id uuid, organization_id uuid, obligation_id uuid, currency char(3), amount_minor bigint CHECK (amount_minor > 0));
    GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
    GRANT USAGE ON SCHEMA public TO service_role;
  `);
  const predecessor = await readFile(
    resolve(migrations, '20261110124523_19_finance_collection_fees_ledger_provider.sql'),
    'utf8'
  );
  const start = predecessor.indexOf('CREATE OR REPLACE FUNCTION public.ledger_assert_headroom()');
  const end = predecessor.indexOf(
    'REVOKE ALL ON FUNCTION public.ledger_allocations_append_only()',
    start
  );
  assert.ok(start >= 0 && end > start);
  await admin.query(predecessor.slice(start, end));
  const additions = (await readdir(migrations))
    .filter((name) => /^\d{14}_aid_obligation_headroom\.sql$/.test(name))
    .sort();
  for (const name of additions)
    await admin.query(await readFile(resolve(migrations, name), 'utf8'));
});

after(async () => {
  await Promise.allSettled(connections.map((client) => client.end()));
  if (server && server.exitCode === null) {
    const stopped = once(server, 'exit');
    server.kill('SIGTERM'); // Only the exact owned child PID recorded above.
    await stopped;
    console.log(`OWNED_POSTGRES_STOPPED pid=${server.pid}`);
  }
  if (directory) await rm(directory, { recursive: true, force: true });
});

beforeEach(async () => {
  await admin.query(`TRUNCATE aid_credits, ledger_allocations, ledger_adjustments, finance_waivers, invoices, students, collection_settlements;
    INSERT INTO students VALUES ('${student}', '${tenant}', '${school}');
    INSERT INTO invoices VALUES ('${invoice}', '${tenant}', '${student}', 'USD', 100.00, 0.00);
    INSERT INTO collection_settlements VALUES ('${invoice}', '${tenant}', '${school}', 100.00, 'manual', 'USD');`);
});

const aid = (amount = '9500', currency = 'USD') =>
  `INSERT INTO aid_credits (tenant_id, organization_id, obligation_id, currency, amount_minor) VALUES ('${tenant}', '${school}', '${invoice}', '${currency}', ${amount})`;
const payment = (amount = '100.00') =>
  `UPDATE invoices SET amount_paid = amount_paid + ${amount} WHERE id = '${invoice}'`;
const credit = (amount = '10.00') =>
  `INSERT INTO ledger_adjustments (tenant_id, organization_id, obligation_id, currency, kind, amount, status) VALUES ('${tenant}', '${school}', '${invoice}', 'USD', 'credit', ${amount}, 'requested')`;
const waiver = (amount = '10.00') =>
  `INSERT INTO finance_waivers (tenant_id, organization_id, invoice_id, currency, amount, status) VALUES ('${tenant}', '${school}', '${invoice}', 'USD', ${amount}, 'requested')`;
const allocation = (amount = '10.00', kind = 'allocate') =>
  `INSERT INTO ledger_allocations (tenant_id, organization_id, obligation_id, settlement_id, currency, kind, amount) VALUES ('${tenant}', '${school}', '${invoice}', '${invoice}', 'USD', '${kind}', ${amount})`;

async function used() {
  const result = await admin.query(
    `SELECT amount_paid::text AS paid, (SELECT COALESCE(sum(amount_minor), 0)::text FROM aid_credits) AS aid FROM invoices WHERE id = '${invoice}'`
  );
  return result.rows[0];
}

for (const [name, first, second, expected] of [
  ['aid then legacy', aid(), payment(), { paid: '0.00', aid: '9500' }],
  ['legacy then aid', payment(), aid(), { paid: '100.00', aid: '0' }],
  ['aid then credit', aid(), credit(), { paid: '0.00', aid: '9500' }],
  ['credit then aid', credit(), aid(), { paid: '0.00', aid: '0' }],
  ['aid then requested waiver', aid(), waiver(), { paid: '0.00', aid: '9500' }],
  ['requested waiver then aid', waiver(), aid(), { paid: '0.00', aid: '0' }],
  ['aid then allocation', aid(), allocation(), { paid: '0.00', aid: '9500' }],
  ['allocation then aid', allocation(), aid(), { paid: '0.00', aid: '0' }],
]) {
  test(`W2-09a SQL ${name} rejects excess at commit`, async () => {
    await admin.query(first);
    await assert.rejects(admin.query(second), {
      code: '23514',
      message: 'obligation headroom exceeded',
    });
    assert.deepEqual(await used(), expected);
  });
}

for (const [currency, minor] of [
  ['UGX', '95'],
  ['USD', '9500'],
  ['TND', '95001'],
]) {
  test(`W2-09a SQL exact ${currency} exponent and sub-cent headroom`, async () => {
    await admin.query(`UPDATE invoices SET currency = '${currency}'`);
    await admin.query(aid(minor, currency));
    await assert.rejects(admin.query(payment('5.01')), {
      code: '23514',
      message: 'obligation headroom exceeded',
    });
    if (currency === 'TND') {
      await assert.rejects(admin.query(payment('5.00')), { code: '23514' });
      await admin.query(payment('4.99'));
    } else {
      await admin.query(payment('5.00'));
    }
  });
}

test('W2-09a SQL refuses mismatched and unknown aid currency', async () => {
  await assert.rejects(admin.query(aid('1', 'KES')), { code: '23514' });
  await admin.query("UPDATE invoices SET currency = 'ZZZ'");
  await assert.rejects(admin.query(aid('1', 'ZZZ')), { code: '23514' });
});

test('W2-09a SQL currency exponents match every approved backend currency', async () => {
  const source = await readFile(
    resolve(root, 'backend/src/finance-adjustments/finance-adjustments-money.helper.ts'),
    'utf8'
  );
  const currencies = [...source.matchAll(/^\s+([A-Z]{3}): ([0-3]),$/gm)];
  assert.ok(currencies.length > 0);
  for (const [, currency, exponent] of currencies) {
    await admin.query('TRUNCATE aid_credits');
    await admin.query(
      `UPDATE invoices SET amount_paid = 0, total_amount = 1, currency = '${currency}'`
    );
    await admin.query(aid((10n ** BigInt(exponent)).toString(), currency));
    await assert.rejects(admin.query(payment('0.01')), {
      code: '23514',
      message: 'obligation headroom exceeded',
    });
  }
});

test('W2-09a SQL preserves deferred unwind/aid atomicity and existing settlement caps', async () => {
  await admin.query(allocation('95.00'));
  await admin.query(`BEGIN; ${allocation('95.00', 'unwind')}; ${aid()}; COMMIT`);
  assert.deepEqual(await used(), { paid: '0.00', aid: '9500' });
  await assert.rejects(admin.query(allocation('100.01')), { code: '23514' });
});

async function blockedOrSettled(pid, state) {
  const deadline = Date.now() + 5000;
  while (!state.done) {
    const row = await admin.query('SELECT wait_event_type FROM pg_stat_activity WHERE pid = $1', [
      pid,
    ]);
    if (row.rows[0]?.wait_event_type === 'Lock') return 'blocked';
    if (Date.now() > deadline) throw new Error('racing writer neither blocked nor settled');
    await new Promise((done) => setTimeout(done, 5));
  }
  return 'settled';
}

for (const isolation of ['READ COMMITTED', 'REPEATABLE READ']) {
  for (const [name, first, second] of [
    ['aid before non-advisory legacy', aid(), payment()],
    ['non-advisory legacy before aid', payment(), aid()],
    ['aid before credit', aid(), credit()],
    ['credit before aid', credit(), aid()],
    ['aid before requested waiver', aid(), waiver()],
    ['requested waiver before aid', waiver(), aid()],
    ['aid before allocation', aid(), allocation()],
    ['allocation before aid', allocation(), aid()],
    ['aid before aid', aid(), aid()],
  ]) {
    test(`W2-09a SQL race ${isolation}: ${name}`, async () => {
      const a = await connect();
      const b = await connect();
      try {
        await a.query(
          `BEGIN ISOLATION LEVEL ${isolation}; SET LOCAL ROLE service_role; SET LOCAL statement_timeout = '8s'`
        );
        await b.query(
          `BEGIN ISOLATION LEVEL ${isolation}; SET LOCAL ROLE service_role; SET LOCAL statement_timeout = '8s'`
        );
        await b.query('SELECT count(*) FROM invoices'); // Establish the RR snapshot BEFORE a writes.
        await a.query(first);
        const pid = (await b.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
        const state = { done: false };
        const pending = b
          .query(second)
          .then(
            () => ({ accepted: true }),
            (error) => ({ error })
          )
          .finally(() => {
            state.done = true;
          });
        const waiting = await blockedOrSettled(pid, state);
        assert.equal(
          waiting,
          'blocked',
          'the cross-writer must serialize without any caller advisory lock'
        );
        await a.query('COMMIT');
        const outcome = await pending;
        if (isolation === 'REPEATABLE READ') {
          assert.equal(
            outcome.error?.code,
            '40001',
            'stale snapshots must retry, never over-credit'
          );
        } else {
          assert.equal(outcome.accepted, true);
          await assert.rejects(b.query('COMMIT'), {
            code: '23514',
            message: 'obligation headroom exceeded',
          });
        }
        const end = await used();
        assert.ok(BigInt(end.aid) + BigInt(end.paid.replace('.', '')) <= 10000n);
      } finally {
        await Promise.all([a.query('ROLLBACK'), b.query('ROLLBACK')]);
        await Promise.all([a.end(), b.end()]);
      }
    });
  }
}
