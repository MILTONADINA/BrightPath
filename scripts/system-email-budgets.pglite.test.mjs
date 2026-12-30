/**
 * Slice C4 on a real PostgreSQL engine (in-process PGlite, no shared stack).
 *
 * Applies the slice-A store migration and 20261122163000_system_email_budgets,
 * then proves the two things a mock cannot: the DENIED audit shape is accepted
 * only for DENIED rows, and the budget charge — read out of the *shipped* store
 * source, not a copy — is one atomic statement that stops at the ceiling and
 * separates windows. Removing the statement's ceiling predicate or its
 * ON CONFLICT clause fails these tests.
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
    /INSERT INTO public\.system_email_budgets[\s\S]*?RETURNING charged AS charged_count\b/,
  );
  assert.ok(match, 'the store must ship one system_email_budgets charge');
  const parts = match[0].split(/\$\{[^}]*\}/);
  const sql = parts
    .map((part, index) => (index === 0 ? part : `$${index}${part}`))
    .join('');
  return { sql, placeholders: parts.length - 1 };
}

const deniedRow = (over = {}) => ({
  scope_class: 'SYSTEM_IDENTITY_EMAIL',
  purpose: 'PASSWORD_RECOVERY_LINK',
  issuance_id: null,
  effect_id: null,
  state: null,
  event: 'DENIED',
  reason_code: 'BUDGET_EXCEEDED',
  recipient_key: KEY,
  service_principal: 'system-email-store',
  catalogue_version: 'ESE-slice-C4-v1',
  ...over,
});

async function insertAudit(database, row) {
  const columns = Object.keys(row);
  await database.query(
    `INSERT INTO public.system_email_audit (${columns.join(', ')}) ` +
      `VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')})`,
    Object.values(row),
  );
}

test('budget migration closes the class, enables RLS and grants only the service path', async () => {
  const database = await setup();
  const rls = await database.query(
    `SELECT relrowsecurity FROM pg_class WHERE relname = 'system_email_budgets'`,
  );
  assert.equal(rls.rows[0].relrowsecurity, true);
  const policies = await database.query(
    `SELECT policyname, roles::text AS roles FROM pg_policies WHERE tablename = 'system_email_budgets'`,
  );
  assert.deepEqual(
    policies.rows.map((row) => [row.policyname, row.roles]),
    [['system_email_budgets_service', '{service_role}']],
  );
  const grants = await database.query(
    `SELECT grantee FROM information_schema.role_table_grants
      WHERE table_name = 'system_email_budgets'
        AND grantee IN ('anon', 'authenticated', 'PUBLIC')`,
  );
  assert.deepEqual(grants.rows, []);
  const unique = await database.query(
    `SELECT string_agg(kcu.column_name, ',' ORDER BY kcu.ordinal_position) AS columns
       FROM information_schema.table_constraints tc
       JOIN information_schema.key_column_usage kcu
         ON kcu.constraint_name = tc.constraint_name
      WHERE tc.table_name = 'system_email_budgets'
        AND tc.constraint_name = 'system_email_budgets_window_key'`,
  );
  assert.equal(unique.rows[0].columns, 'purpose,recipient_key,window_start');
});

test('a DENIED row is effect-less, and only a DENIED row may be', async () => {
  const database = await setup();
  await insertAudit(database, deniedRow());
  await insertAudit(database, deniedRow({ recipient_key: null, reason_code: 'RESOLVER_UNAVAILABLE' }));
  const stored = await database.query(
    `SELECT count(*)::int AS count FROM public.system_email_audit WHERE event = 'DENIED'`,
  );
  assert.equal(stored.rows[0].count, 2);

  // A non-DENIED event without its issuance/effect/state is refused.
  await assert.rejects(
    insertAudit(
      database,
      deniedRow({
        event: 'RESERVED',
        state: 'RESERVED',
        reason_code: null,
        catalogue_version: 'ESE-slice-A-v1',
      }),
    ),
    /system_email_audit_denial_scope_check|violates check constraint/,
  );
  // A DENIED event may not smuggle an issuance or a state.
  await assert.rejects(
    insertAudit(
      database,
      deniedRow({ issuance_id: '11111111-1111-4111-8111-111111111111' }),
    ),
    /violates check constraint/,
  );
  // The reason code is a closed catalogue.
  await assert.rejects(
    insertAudit(database, deniedRow({ reason_code: 'MAILBOX_BOUNCED' })),
    /system_email_audit_reason_code_check|violates check constraint/,
  );
  // A mailbox is never a keyed identifier.
  await assert.rejects(
    insertAudit(database, deniedRow({ recipient_key: 'person@example.test' })),
    /system_email_audit_recipient_key_check|violates check constraint/,
  );
  const rows = await database.query(
    `SELECT count(*)::int AS count FROM public.system_email_audit`,
  );
  assert.equal(rows.rows[0].count, 2);
});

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
    assert.equal(charged.rows[0].charged_count, expected);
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
