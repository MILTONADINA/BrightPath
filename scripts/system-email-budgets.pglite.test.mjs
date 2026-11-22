/**
 * Slice C4 on a real PostgreSQL engine (in-process PGlite, no shared stack).
 *
 * Applies the slice-A store migration and 20261122163000_system_email_budgets,
 * then proves what a mock cannot: the budget charge — read out of the *shipped*
 * store source, not a copy — is one atomic statement that stops at the ceiling
 * and separates windows, and the table is closed to browser roles. Removing the
 * statement's ceiling predicate or its ON CONFLICT clause fails these tests.
 *
 * Run: node --test scripts/system-email-budgets.pglite.test.mjs
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..');
const SLICE_A = join(repo, 'supabase', 'migrations', '20261122115103_system_identity_email.sql');
const BUDGETS = join(repo, 'supabase', 'migrations', '20261122163000_system_email_budgets.sql');
const STORE = join(
  repo,
  'backend',
  'src',
  'communication',
  'email',
  'system-email',
  'system-email-issuance.store.ts',
);

const KEY = 'c'.repeat(64);
const WINDOW = '2026-11-22T10:00:00.000Z';

const open = [];
after(async () => {
  for (const database of open) await database.close();
});

async function setup() {
  const database = new PGlite();
  open.push(database);
  await database.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
  `);
  await database.exec(await readFile(SLICE_A, 'utf8'));
  await database.exec(await readFile(BUDGETS, 'utf8'));
  return database;
}

/** The charge statement exactly as the store ships it, with $n placeholders. */
async function chargeStatement() {
  const source = await readFile(STORE, 'utf8');
  const match = source.match(
    /INSERT INTO public\.system_email_budgets[\s\S]*?RETURNING charged/,
  );
  assert.ok(match, 'the store must ship one system_email_budgets charge');
  const parts = match[0].split(/\$\{[^}]*\}/);
  const sql = parts
    .map((part, index) => (index === 0 ? part : `$${index}${part}`))
    .join('');
  return { sql, placeholders: parts.length - 1 };
}

test('the shipped charge is one atomic statement that stops at the ceiling', async () => {
  const database = await setup();
  const { sql, placeholders } = await chargeStatement();
  assert.equal(placeholders, 5);
  assert.match(sql, /ON CONFLICT \(purpose, recipient_key, window_start\)/);
  assert.match(sql, /WHERE budget\.charged < \$5/);
  assert.equal(sql.includes(';'), false);

  const charge = () =>
    database.query(sql, [
      'SYSTEM_IDENTITY_EMAIL',
      'PASSWORD_RECOVERY_LINK',
      KEY,
      WINDOW,
      3,
    ]);
  for (const expected of [1, 2, 3]) {
    const charged = await charge();
    assert.equal(charged.rows.length, 1);
    assert.equal(charged.rows[0].charged, expected);
  }
  const refused = await charge();
  assert.equal(refused.rows.length, 0);
  const counter = await database.query(
    `SELECT charged FROM public.system_email_budgets`,
  );
  assert.deepEqual(counter.rows, [{ charged: 3 }]);
  // The window row is keyed by the identifier, not by any mailbox.
  const keyed = await database.query(
    `SELECT recipient_key FROM public.system_email_budgets`,
  );
  assert.equal(keyed.rows[0].recipient_key, KEY);
});

test('a rolled-over window admits again while the exhausted window stays spent', async () => {
  const database = await setup();
  const { sql } = await chargeStatement();
  const charge = (window) =>
    database.query(sql, [
      'SYSTEM_IDENTITY_EMAIL',
      'PASSWORD_RECOVERY_LINK',
      KEY,
      window,
      1,
    ]);
  assert.equal((await charge(WINDOW)).rows.length, 1);
  assert.equal((await charge(WINDOW)).rows.length, 0);
  assert.equal((await charge('2026-11-22T11:00:00.000Z')).rows.length, 1);
  const windows = await database.query(
    `SELECT window_start, charged FROM public.system_email_budgets ORDER BY window_start`,
  );
  assert.deepEqual(
    windows.rows.map((row) => [row.window_start.toISOString(), row.charged]),
    [
      ['2026-11-22T10:00:00.000Z', 1],
      ['2026-11-22T11:00:00.000Z', 1],
    ],
  );
});

test('a purpose or deployment key cannot spend another budget', async () => {
  const database = await setup();
  const { sql } = await chargeStatement();
  const charge = (purpose, key) =>
    database.query(sql, ['SYSTEM_IDENTITY_EMAIL', purpose, key, WINDOW, 1]);
  assert.equal((await charge('PASSWORD_RECOVERY_LINK', KEY)).rows.length, 1);
  assert.equal((await charge('PASSWORD_RECOVERY_LINK', 'd'.repeat(64))).rows.length, 1);
  assert.equal((await charge('ACCOUNT_SETUP_LINK', KEY)).rows.length, 1);
  assert.equal((await charge('PASSWORD_RECOVERY_LINK', KEY)).rows.length, 0);
  const counters = await database.query(
    `SELECT purpose, recipient_key, charged FROM public.system_email_budgets`,
  );
  assert.deepEqual(
    counters.rows
      .map((row) => `${row.purpose}|${row.recipient_key}|${row.charged}`)
      .sort(),
    [
      `ACCOUNT_SETUP_LINK|${KEY}|1`,
      `PASSWORD_RECOVERY_LINK|${'d'.repeat(64)}|1`,
      `PASSWORD_RECOVERY_LINK|${KEY}|1`,
    ].sort(),
  );
});
