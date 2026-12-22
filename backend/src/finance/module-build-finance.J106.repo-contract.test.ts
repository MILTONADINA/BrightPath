import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

/**
 * J106 / decision page Q3: verify the existing parent-owned writers rather
 * than adding standalone invoice-line CRUD. This is a repository contract:
 * the child replays the real migration chain outside the backend-only mount.
 *
 * The deliberately narrow Prisma transport below executes the product's
 * parameterized guard SQL and translates its scalar/nested create payloads
 * into PGlite transactions. It is not Prisma-driver or multi-session proof.
 * Only prerequisite identities are fixtures; invoices and invoice_items are
 * created exclusively by the existing product helpers.
 */
const proof = String.raw`
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const root = process.cwd();
const require = createRequire(resolve(root, 'backend/package.json'));
require('ts-node/register/transpile-only');
const { Prisma } = require('@prisma/client');
const { InvoicesService } = require(resolve(root, 'backend/src/finance/invoices.service.ts'));
const { FinancialFeesService } = require(resolve(root, 'backend/src/financial/financial-fees.service.ts'));
const { FinanceInvoicesController } = require(resolve(root, 'backend/src/finance/finance-invoices.controller.ts'));
const { replayChain } = await import(pathToFileURL(resolve(root, 'scripts/lib/pglite-whole-chain-replay.mjs')).href);
const { db, files, failures } = await replayChain(resolve(root, 'supabase/migrations'));
const T = '11111111-1111-4111-8111-111111111111';
const O = '22222222-2222-4222-8222-222222222222';
const U = '33333333-3333-4333-8333-333333333333';
const S = '44444444-4444-4444-8444-444444444444';
const Y = '55555555-5555-4555-8555-555555555555';
const I = '66666666-6666-4666-8666-666666666666';
const OTHER = '77777777-7777-4777-8777-777777777777';
const scope = { tenantWide: false, organizationIds: [O] };
let failLines = false;
const names = new Set(['tenants', 'profiles', 'students', 'academic_years', 'invoices', 'invoice_items']);
function identifier(value) {
  assert.match(value, /^[a-z_]+$/);
  return '"' + value + '"';
}
function scalar(value) {
  return value instanceof Prisma.Decimal ? value.toFixed(2) : value;
}
function transport(sql) {
  return sql.values.map(scalar);
}
function adapter(client) {
  async function select(table, args, first = false) {
    assert.ok(names.has(table));
    const values = [];
    const conditions = Object.entries(args.where).map(([column, value]) => {
      if (value === null) return identifier(column) + ' IS NULL';
      assert.ok(value === null || typeof value !== 'object' || value instanceof Date,
        'Unsupported predicate must fail, not disappear');
      values.push(scalar(value));
      return identifier(column) + ' = $' + values.length;
    });
    const rows = (await client.query('SELECT * FROM ' + identifier(table) + ' WHERE ' + conditions.join(' AND '), values)).rows;
    for (const row of rows) {
      if (args.include?.invoiceItems) {
        row.invoiceItems = (await client.query('SELECT * FROM invoice_items WHERE invoice_id=$1 AND tenant_id=$2 ORDER BY description', [row.id, row.tenant_id])).rows;
      }
    }
    return first ? rows[0] ?? null : rows;
  }
  async function insert(table, data) {
    assert.ok(names.has(table));
    const entries = Object.entries(data).filter(([, value]) => value !== undefined);
    const columns = entries.map(([column]) => identifier(column));
    const parameters = entries.map((_, index) => '$' + (index + 1));
    return (await client.query('INSERT INTO ' + identifier(table) + '(' + columns.join(',') + ') VALUES (' + parameters.join(',') + ') RETURNING *', entries.map(([, value]) => scalar(value)))).rows[0];
  }
  const api = {
    $queryRaw: async (query) => (await client.query(query.text, transport(query))).rows,
    $executeRaw: async (query) => (await client.query(query.text, transport(query))).affectedRows,
    $transaction: async (fn) => client.transaction((tx) => fn(adapter(tx))),
    profiles: { findUnique: (args) => select('profiles', args, true) },
    students: { findFirst: (args) => select('students', args, true) },
    academic_years: { findFirst: (args) => select('academic_years', args, true) },
    tenants: { findUnique: (args) => select('tenants', args, true) },
    invoices: {
      findMany: (args) => select('invoices', args),
      findFirst: (args) => select('invoices', args, true),
      create: async ({ data }) => {
        const { invoiceItems, ...parent } = data;
        const row = await insert('invoices', parent);
        if (failLines) throw new Error('line transport unavailable');
        for (const line of invoiceItems?.create ?? []) {
          await insert('invoice_items', { ...line, invoice_id: row.id });
        }
        return select('invoices', { where: { id: row.id, tenant_id: row.tenant_id }, include: { invoiceItems: true } }, true);
      },
    },
  };
  return api;
}
async function counts() {
  return (await db.query('SELECT (SELECT count(*)::int FROM invoices) AS invoices, (SELECT count(*)::int FROM invoice_items) AS lines')).rows[0];
}
async function refusal(fn, status) {
  await assert.rejects(fn, (error) => error.getStatus?.() === status);
}
try {
  assert.deepEqual(failures, [], 'Every committed migration must replay');
  console.log('J106 migration replay: PASS migrations=' + files.length + ' failures=0');
  await db.query('INSERT INTO tenants(id,name,type,slug,country_code,currency,timezone) VALUES ($1,$2,$3,$4,$5,$6,$7)', [T,'Synthetic school','school','finance-j106','KE','KES','Africa/Nairobi']);
  // ADR-006 requires the organization and its school profile in one commit.
  await db.transaction(async (tx) => {
    await tx.query('INSERT INTO organizations(id,tenant_id,name,type) VALUES ($1,$2,$3,$4)', [O,T,'Synthetic leaf','school']);
    await tx.query('INSERT INTO schools(tenant_id,organization_id,name,type,level) VALUES ($1,$2,$3,$4,$5)', [T,O,'Synthetic leaf','k12','primary']);
  });
  await db.query('INSERT INTO auth.users(id) VALUES ($1)', [U]);
  await db.query('INSERT INTO public.users(id,tenant_id,email,first_name,last_name) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING', [U,T,'finance-j106@example.test','Synthetic','Preparer']);
  await db.query('INSERT INTO profiles(id,tenant_id,organization_id) VALUES ($1,$2,$3) ON CONFLICT (id) DO UPDATE SET tenant_id=EXCLUDED.tenant_id, organization_id=EXCLUDED.organization_id', [U,T,O]);
  await db.query('INSERT INTO students(id,tenant_id,organization_id,admission_number,first_name,last_name) VALUES ($1,$2,$3,$4,$5,$6)', [S,T,O,'J106-1','Synthetic','Learner']);
  await db.query('INSERT INTO academic_years(id,tenant_id,name,start_date,end_date,is_current,status) VALUES ($1,$2,$3,$4,$5,true,$6)', [Y,T,'2026','2026-01-01','2026-12-31','active']);
  const prisma = adapter(db);
  const service = new InvoicesService(prisma, null, null);
  const legacy = new FinancialFeesService(prisma);
  const controller = new FinanceInvoicesController(service);
  const request = { user: { sub: U }, authorizedRoleRows: [{ role: 'finance', organization_id: O }] };
  const body = {
    invoice_number: 'J106-PARENT-1', student_id: S, academic_year_id: Y,
    issue_date: '2026-12-22', due_date: '2026-12-31', status: 'pending',
    client_request_id: I,
    items: [
      { description: 'Tuition', quantity: 2, unit_price: '50.05', amount: '100.10' },
      { description: 'Library', amount: '25.20' },
    ],
  };
  assert.deepEqual(await counts(), { invoices: 0, lines: 0 });
  const created = await controller.createInvoice(request, body);
  assert.equal(created.id, I);
  assert.equal(created.currency, 'KES');
  assert.equal(created.organization_id, O);
  assert.equal(created.created_by, U);
  assert.equal(created.total_amount, '125.30');
  assert.equal(created.balance, '125.30');
  assert.equal(created.status, 'pending');
  assert.equal(created.amount_paid, '0.00');
  assert.deepEqual(created.invoiceItems.map((line) => [line.tenant_id, line.invoice_id, line.description, line.quantity, line.unit_price, line.amount]), [
    [T,I,'Library',1,'25.20','25.20'], [T,I,'Tuition',2,'50.05','100.10'],
  ]);
  assert.deepEqual(await counts(), { invoices: 1, lines: 2 });
  console.log('J106 parent create/read: PASS invoice=1 lines=2 total=125.30 currency=KES status=pending');
  const replay = await controller.createInvoice(request, { ...body, invoice_number: 'J106-RETRY-NUMBER' });
  assert.equal(replay.id, I);
  assert.deepEqual(await counts(), { invoices: 1, lines: 2 });
  await refusal(() => controller.createInvoice(request, { ...body, items: [{ description: 'Different', amount: '125.30' }] }), 409);
  console.log('J106 retry/conflict: PASS same intent preserves one invoice and two lines');
  await refusal(() => controller.createInvoice({ ...request, authorizedRoleRows: [{ role: 'finance', organization_id: OTHER }] }, body), 403);
  await refusal(() => legacy.createInvoice(OTHER, U, { student_id: S, amount: '1.00' }, scope), 404);
  await refusal(() => controller.createInvoice(request, { ...body, items: [{ description: 'Incoherent', quantity: 2, unit_price: '1.00', amount: '1.00' }] }), 400);
  assert.deepEqual(await counts(), { invoices: 1, lines: 2 });
  console.log('J106 scope/line guards: PASS sibling school, foreign tenant and incoherent line refused');
  failLines = true;
  await assert.rejects(() => controller.createInvoice(request, { ...body, client_request_id: OTHER, invoice_number: 'J106-FAILED' }), /line transport unavailable/);
  failLines = false;
  assert.deepEqual(await counts(), { invoices: 1, lines: 2 });
  console.log('J106 interrupted nested write: PASS transaction rolls back parent and lines');
  const old = await legacy.createInvoice(T, U, { student_id: S, client_request_id: OTHER, amount: '19.99', description: 'Legacy parent' }, scope);
  assert.equal(old.invoiceItems.length, 1);
  assert.equal(old.invoiceItems[0].invoice_id, old.id);
  assert.equal(old.invoiceItems[0].tenant_id, T);
  assert.equal(old.invoiceItems[0].amount, '19.99');
  assert.equal(old.invoiceItems[0].unit_price, '19.99');
  assert.equal(old.total_amount, '19.99');
  const oldReplay = await legacy.createInvoice(T, U, { student_id: S, client_request_id: OTHER, amount: '19.99', description: 'Legacy parent' }, scope);
  assert.equal(oldReplay.id, old.id);
  assert.deepEqual(await counts(), { invoices: 2, lines: 3 });
  console.log('J106 legacy parent create/replay: PASS second invoice owns one exact 19.99 line');
} finally {
  await db.close();
}
`;

it('J106 disproves the missing creator through parent callers, committed migrations and atomic write/read/retry/refusal', () => {
  const root = resolve(__dirname, '../../..');
  const output = execFileSync(
    process.execPath,
    ['--input-type=module', '-e', proof],
    {
      cwd: root,
      env: {
        ...process.env,
        DOTENV_CONFIG_PATH: '/dev/null',
        TS_NODE_PROJECT: resolve(root, 'backend/tsconfig.json'),
      },
      timeout: 240_000,
      maxBuffer: 4 * 1024 * 1024,
      encoding: 'utf8',
    },
  );
  expect(output).toContain('failures=0');
  expect(output).toContain('J106 parent create/read: PASS');
  expect(output).toContain('J106 retry/conflict: PASS');
  expect(output).toContain('J106 scope/line guards: PASS');
  expect(output).toContain('J106 interrupted nested write: PASS');
  expect(output).toContain('J106 legacy parent create/replay: PASS');
  console.log(output.trim());
}, 260_000);
