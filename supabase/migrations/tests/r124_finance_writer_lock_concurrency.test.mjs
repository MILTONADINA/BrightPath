import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Client } = pg;
const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = resolve(
  process.env.MIGRATIONS_DIR ?? join(here, ".."),
  "20260826090000_finance_relation_coherence_materializations.sql",
);
const pgliteTestPath = join(here, "r124_finance_relation_coherence.test.mjs");

const IDS = {
  tenant: "10000000-0000-0000-0000-000000000001",
  org: "20000000-0000-0000-0000-000000000001",
  profile: "30000000-0000-0000-0000-000000000001",
  student: "40000000-0000-0000-0000-000000000001",
  year: "50000000-0000-0000-0000-000000000001",
  term: "60000000-0000-0000-0000-000000000001",
  fee: "70000000-0000-0000-0000-000000000001",
  invoice: "80000000-0000-0000-0000-000000000001",
  paymentOne: "90000000-0000-0000-0000-000000000001",
  paymentTwo: "90000000-0000-0000-0000-000000000002",
};

function dedicatedDatabaseUrl() {
  const raw = process.env.R124_POSTGRES_URL;
  if (!raw) throw new Error("R124_POSTGRES_URL is required");
  const url = new URL(raw);
  if (
    !["localhost", "127.0.0.1", "::1"].includes(url.hostname) ||
    !/^brightpath_r124_lock_[a-z0-9_]+$/.test(url.pathname.slice(1))
  ) {
    throw new Error(
      "R124_POSTGRES_URL must target a dedicated local brightpath_r124_lock_* database",
    );
  }
  return raw;
}

async function baseSchema() {
  const source = await readFile(pgliteTestPath, "utf8");
  const match = source.match(/await db\.exec\(`([\s\S]*?)`\);/);
  if (!match) throw new Error("R124 PGlite schema fixture was not found");
  return match[1];
}

async function initialize(client) {
  const existing = await client.query(`SELECT count(*)::int AS count
    FROM pg_tables WHERE schemaname='public'`);
  assert.equal(
    existing.rows[0].count,
    0,
    "the concurrency proof refuses to overwrite a nonempty database",
  );
  await client.query(await baseSchema());
  await client.query(await readFile(migrationPath, "utf8"));
  await client.query(`
    INSERT INTO tenants VALUES ('${IDS.tenant}', 'UTC');
    INSERT INTO organizations VALUES ('${IDS.org}', '${IDS.tenant}');
    INSERT INTO profiles VALUES
      ('${IDS.profile}', '${IDS.tenant}', 'payer@example.test', '+254700000001');
    INSERT INTO academic_years VALUES ('${IDS.year}', '${IDS.tenant}');
    INSERT INTO terms VALUES ('${IDS.term}', '${IDS.tenant}', '${IDS.year}');
    INSERT INTO students VALUES (
      '${IDS.student}', '${IDS.tenant}', '${IDS.org}', '${IDS.profile}',
      'Ada', 'Okafor', 'A-1', '+254700000002', 'guardian@example.test'
    );
    INSERT INTO fee_structures VALUES
      ('${IDS.fee}', '${IDS.tenant}', '${IDS.org}', '${IDS.year}');
    INSERT INTO invoices (
      id, tenant_id, organization_id, student_id, academic_year_id, term_id,
      issue_date, due_date, subtotal, discount_amount, total_amount,
      amount_paid, balance, status, currency
    ) VALUES (
      '${IDS.invoice}', '${IDS.tenant}', '${IDS.org}', '${IDS.student}',
      '${IDS.year}', '${IDS.term}', '2026-08-01', '2099-08-31',
      100, 0, 100, 0, 100, 'pending', 'KES'
    );
    INSERT INTO invoice_items (
      tenant_id, invoice_id, fee_structure_id, quantity, unit_price, amount
    ) VALUES ('${IDS.tenant}', '${IDS.invoice}', '${IDS.fee}', 1, 100, 100);
    INSERT INTO payments (
      id, tenant_id, receipt_number, student_id, invoice_id, amount,
      payment_method, payment_reference, payment_date, status, metadata,
      currency, organization_id
    ) VALUES
      ('${IDS.paymentOne}', '${IDS.tenant}', 'REC-LOCK-1', '${IDS.student}',
       '${IDS.invoice}', 10, 'mpesa', 'ws_CO_lock_1', '2026-08-20',
       'pending', '{}', 'KES', '${IDS.org}'),
      ('${IDS.paymentTwo}', '${IDS.tenant}', 'REC-LOCK-2', '${IDS.student}',
       '${IDS.invoice}', 20, 'mpesa', 'ws_CO_lock_2', '2026-08-20',
       'pending', '{}', 'KES', '${IDS.org}');
  `);
}

test("#R124 Nest-compatible and SQL finance writers contend on one first lock", async () => {
  const url = dedicatedDatabaseUrl();
  const setup = new Client({ connectionString: url });
  const nestLikeWriter = new Client({ connectionString: url });
  const providerWriter = new Client({ connectionString: url });
  await Promise.all([
    setup.connect(),
    nestLikeWriter.connect(),
    providerWriter.connect(),
  ]);
  try {
    const version = await setup.query("SHOW server_version_num");
    assert.equal(
      Math.trunc(Number(version.rows[0].server_version_num) / 10000),
      17,
      "the concurrency proof must execute on PostgreSQL major version 17",
    );
    await initialize(setup);
    await nestLikeWriter.query("BEGIN");
    await nestLikeWriter.query("SET LOCAL statement_timeout='5s'");
    await nestLikeWriter.query(
      `SELECT pg_advisory_xact_lock(
        hashtextextended('brightpath:finance:' || $1::uuid::text, 0))`,
      [IDS.tenant],
    );
    const credit = await nestLikeWriter.query(
      `SELECT * FROM public.credit_invoice_amount_paid($1, $2, 10)`,
      [IDS.invoice, IDS.tenant],
    );
    assert.equal(credit.rowCount, 1);
    await nestLikeWriter.query(
      `UPDATE public.payments
       SET status='completed'
       WHERE id=$1 AND tenant_id=$2 AND status='pending'`,
      [IDS.paymentOne, IDS.tenant],
    );
    await nestLikeWriter.query(
      `INSERT INTO public.payment_allocations (
         tenant_id, payment_id, invoice_id, amount
       ) VALUES ($1, $2, $3, 10)`,
      [IDS.tenant, IDS.paymentOne, IDS.invoice],
    );
    await nestLikeWriter.query(
      `SELECT public.assert_finance_payment_coherent($1, $2, false),
              public.assert_finance_invoice_coherent($3, $2, false)`,
      [IDS.paymentOne, IDS.tenant, IDS.invoice],
    );

    await providerWriter.query("BEGIN");
    await providerWriter.query("SET LOCAL statement_timeout='5s'");
    const settlement = providerWriter.query(
      `SELECT public.settle_mobile_money_fee_payment(
        $1, $2, '{"provider":"mpesa"}'::jsonb, now()) AS outcome`,
      [IDS.paymentTwo, IDS.tenant],
    );
    const beforeRelease = await Promise.race([
      settlement.then(() => "completed"),
      new Promise((resolve) => setTimeout(() => resolve("blocked"), 250)),
    ]);
    assert.equal(
      beforeRelease,
      "blocked",
      "the SQL provider RPC must wait behind the Nest advisory key before taking rows",
    );
    const waitingAdvisory = await setup.query(`SELECT count(*)::int AS count
      FROM pg_locks WHERE locktype='advisory' AND NOT granted`);
    assert.equal(
      waitingAdvisory.rows[0].count,
      1,
      "the provider writer must be waiting on the shared advisory key",
    );

    await nestLikeWriter.query("COMMIT");
    const settled = await settlement;
    assert.equal(settled.rows[0].outcome, "settled");
    await providerWriter.query("COMMIT");

    const final = await setup.query(`SELECT
      invoice.amount_paid::text,
      invoice.balance::text,
      invoice.status,
      payment.status AS payment_status,
      (SELECT count(*)::int FROM payment_allocations allocation
        WHERE allocation.payment_id=$1) AS allocations
      FROM invoices invoice
      JOIN payments payment ON payment.id=$1
      WHERE invoice.id=$2`, [IDS.paymentTwo, IDS.invoice]);
    assert.deepEqual(final.rows[0], {
      amount_paid: "30.00",
      balance: "70.00",
      status: "partial",
      payment_status: "completed",
      allocations: 1,
    });
  } finally {
    await Promise.allSettled([
      nestLikeWriter.query("ROLLBACK"),
      providerWriter.query("ROLLBACK"),
    ]);
    await Promise.all([
      setup.end(),
      nestLikeWriter.end(),
      providerWriter.end(),
    ]);
  }
});
