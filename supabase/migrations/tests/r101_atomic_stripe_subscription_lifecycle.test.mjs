import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = resolve(
  process.env.MIGRATIONS_DIR ?? join(thisDirectory, ".."),
);
const atomicEffectMigration =
  "20260814120000_atomic_stripe_financial_lifecycle.sql";
const pendingIndexMigration =
  "20260814193500_one_pending_subscription_collection_per_invoice.sql";
const lifecycleMigration =
  "20260814220000_atomic_stripe_subscription_lifecycle.sql";

const TENANT = "10000000-0000-0000-0000-000000000301";
const INVOICE_PARTIAL = "20000000-0000-0000-0000-000000000301";
const INVOICE_FUNDED = "20000000-0000-0000-0000-000000000302";
const INVOICE_RESERVE = "20000000-0000-0000-0000-000000000303";
const INVOICE_ORDER_A = "20000000-0000-0000-0000-000000000304";
const INVOICE_ORDER_B = "20000000-0000-0000-0000-000000000305";

async function migration(name) {
  return await readFile(join(migrationsDirectory, name), "utf8");
}

async function setupDatabase() {
  const database = new PGlite();
  await database.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;

    CREATE TABLE tenants (id uuid PRIMARY KEY);
    CREATE TABLE invoices (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      amount_paid numeric(15, 2) DEFAULT 0,
      total_amount numeric(15, 2) NOT NULL,
      balance numeric(15, 2),
      status varchar(50) NOT NULL,
      updated_at timestamptz(6) NOT NULL DEFAULT now()
    );
    CREATE TABLE payments (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      invoice_id uuid,
      amount numeric(15, 2) NOT NULL,
      status varchar(50) NOT NULL,
      metadata jsonb,
      updated_at timestamptz(6) NOT NULL DEFAULT now(),
      CONSTRAINT chk_payments_status CHECK (status IN (
        'pending', 'completed', 'failed', 'cancelled', 'refunded', 'verified'
      ))
    );
    CREATE TABLE subscription_invoices (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      total_amount numeric(15, 2) NOT NULL,
      currency text DEFAULT 'USD',
      status text,
      paid_at timestamptz(6),
      updated_at timestamptz(6) NOT NULL DEFAULT now()
    );
    CREATE TABLE subscription_payments (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL,
      invoice_id uuid,
      amount numeric(15, 2) NOT NULL,
      currency text DEFAULT 'USD',
      payment_method text NOT NULL,
      payment_reference text,
      status text DEFAULT 'pending',
      processed_at timestamptz(6),
      created_at timestamptz(6) DEFAULT now(),
      updated_at timestamptz(6) DEFAULT now()
    );

    INSERT INTO tenants VALUES ('${TENANT}');
  `);
  await database.exec(await migration(atomicEffectMigration));
  await database.exec(await migration(pendingIndexMigration));
  const lifecycle = await migration(lifecycleMigration);
  await database.exec(lifecycle);
  await database.exec(lifecycle);
  return database;
}

function quoted(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

async function reserve(database, invoiceId) {
  const result = await database.query(`
    SELECT public.reserve_stripe_subscription_collection(
      '${invoiceId}', '${TENANT}'
    ) AS result
  `);
  return result.rows[0].result;
}

async function settle(database, reference, fromStatus, status) {
  const result = await database.query(`
    SELECT public.reconcile_stripe_subscription_payment(
      ${quoted(reference)}, ${quoted(fromStatus)}, ${quoted(status)}
    ) AS result
  `);
  return result.rows[0].result;
}

async function refund(database, paymentId, eventId, original, cumulative) {
  const result = await database.query(`
    SELECT public.apply_stripe_financial_effect(
      'subscription',
      '${paymentId}',
      '${TENANT}',
      ${quoted(eventId)},
      'refund',
      'charge_refunds',
      ${quoted(original)},
      ${quoted(cumulative)},
      NULL,
      'succeeded',
      NULL
    ) AS result
  `);
  return result.rows[0].result;
}

async function invoiceState(database, invoiceId) {
  const result = await database.query(`
    SELECT
      invoice.status,
      invoice.paid_at IS NOT NULL AS has_paid_at,
      COALESCE(sum(payment.amount) FILTER (
        WHERE payment.status = 'completed'
      ), 0)::numeric(15, 2) AS completed_coverage
    FROM subscription_invoices AS invoice
    LEFT JOIN subscription_payments AS payment
      ON payment.invoice_id = invoice.id
     AND payment.tenant_id = invoice.tenant_id
    WHERE invoice.id = '${invoiceId}'
      AND invoice.tenant_id = '${TENANT}'
    GROUP BY invoice.id
  `);
  return result.rows[0];
}

test("#R101 reserves the exact outstanding Decimal under the invoice lock", async () => {
  const database = await setupDatabase();
  try {
    await database.exec(`
      INSERT INTO subscription_invoices
        (id, tenant_id, total_amount, currency, status)
      VALUES ('${INVOICE_RESERVE}', '${TENANT}', 1000, 'USD', 'partial');
      INSERT INTO subscription_payments
        (tenant_id, invoice_id, amount, currency, payment_method,
         payment_reference, status)
      VALUES ('${TENANT}', '${INVOICE_RESERVE}', 275, 'USD', 'card',
              'pi_completed_tagged_275', 'completed');
    `);

    const first = await reserve(database, INVOICE_RESERVE);
    assert.equal(first.outcome, "reserved");
    assert.equal(first.amount, "725.00");
    assert.equal(first.currency, "USD");
    assert.match(first.payment_reference, /^stripe-reservation:/);

    const handoffRetry = await reserve(database, INVOICE_RESERVE);
    assert.equal(handoffRetry.outcome, "resume");
    assert.equal(handoffRetry.payment_id, first.payment_id);
    assert.equal(handoffRetry.payment_reference, first.payment_reference);
    assert.equal(handoffRetry.reservation_key, first.reservation_key);
    assert.equal(handoffRetry.amount, "725.00");

    assert.equal(
      (await settle(
        database,
        first.payment_reference,
        "pending",
        "failed",
      )).applied,
      true,
    );
    const second = await reserve(database, INVOICE_RESERVE);
    assert.equal(second.outcome, "reserved");
    assert.equal(second.amount, "725.00");
    assert.notEqual(second.payment_reference, first.payment_reference);
  } finally {
    await database.close();
  }
});

test("#R101 settlement derives partial/paid from exact completed coverage", async () => {
  const database = await setupDatabase();
  try {
    await database.exec(`
      INSERT INTO subscription_invoices
        (id, tenant_id, total_amount, currency, status)
      VALUES
        ('${INVOICE_PARTIAL}', '${TENANT}', 1000, 'USD', 'partial'),
        ('${INVOICE_FUNDED}', '${TENANT}', 1000, 'USD', 'partial');
      INSERT INTO subscription_payments
        (id, tenant_id, invoice_id, amount, currency, payment_method,
         payment_reference, status)
      VALUES
        ('30000000-0000-0000-0000-000000000301', '${TENANT}',
         '${INVOICE_PARTIAL}', 300, 'USD', 'card', 'pi_partial_base_300',
         'completed'),
        ('30000000-0000-0000-0000-000000000302', '${TENANT}',
         '${INVOICE_PARTIAL}', 400, 'USD', 'card', 'pi_partial_topup_400',
         'pending'),
        ('30000000-0000-0000-0000-000000000303', '${TENANT}',
         '${INVOICE_FUNDED}', 300, 'USD', 'card', 'pi_funded_base_300',
         'completed'),
        ('30000000-0000-0000-0000-000000000304', '${TENANT}',
         '${INVOICE_FUNDED}', 700, 'USD', 'card', 'pi_funded_topup_700',
         'pending');
    `);

    assert.equal(
      (await settle(database, "pi_partial_topup_400", "pending", "completed"))
        .invoice_status,
      "partial",
    );
    assert.deepEqual(await invoiceState(database, INVOICE_PARTIAL), {
      status: "partial",
      has_paid_at: false,
      completed_coverage: "700.00",
    });

    const funded = await settle(
      database,
      "pi_funded_topup_700",
      "pending",
      "completed",
    );
    assert.equal(funded.invoice_status, "paid");
    assert.deepEqual(await invoiceState(database, INVOICE_FUNDED), {
      status: "paid",
      has_paid_at: true,
      completed_coverage: "1000.00",
    });

    const duplicate = await settle(
      database,
      "pi_funded_topup_700",
      "pending",
      "completed",
    );
    assert.equal(duplicate.applied, false);
    assert.equal((await invoiceState(database, INVOICE_FUNDED)).status, "paid");
  } finally {
    await database.close();
  }
});

async function seedRefundOrder(database, invoiceId, suffix) {
  const firstId = `40000000-0000-0000-0000-000000000${suffix}1`;
  const topUpId = `40000000-0000-0000-0000-000000000${suffix}2`;
  await database.exec(`
    INSERT INTO subscription_invoices
      (id, tenant_id, total_amount, currency, status)
    VALUES ('${invoiceId}', '${TENANT}', 1000, 'USD', 'partial');
    INSERT INTO subscription_payments
      (id, tenant_id, invoice_id, amount, currency, payment_method,
       payment_reference, status)
    VALUES
      ('${firstId}', '${TENANT}', '${invoiceId}', 600, 'USD', 'card',
       'pi_order_${suffix}_base_600', 'completed'),
      ('${topUpId}', '${TENANT}', '${invoiceId}', 400, 'USD', 'card',
       'pi_order_${suffix}_topup_400', 'pending');
  `);
  return { firstId, topUpReference: `pi_order_${suffix}_topup_400` };
}

test("#R101 settlement/refund serialization never leaves paid below coverage", async () => {
  const database = await setupDatabase();
  try {
    const orderA = await seedRefundOrder(database, INVOICE_ORDER_A, "31");
    await settle(database, orderA.topUpReference, "pending", "completed");
    await refund(database, orderA.firstId, "evt_order_a_refund_200", 600, 200);
    assert.deepEqual(await invoiceState(database, INVOICE_ORDER_A), {
      status: "partial",
      has_paid_at: false,
      completed_coverage: "800.00",
    });

    const orderB = await seedRefundOrder(database, INVOICE_ORDER_B, "32");
    await refund(database, orderB.firstId, "evt_order_b_refund_200", 600, 200);
    await settle(database, orderB.topUpReference, "pending", "completed");
    assert.deepEqual(await invoiceState(database, INVOICE_ORDER_B), {
      status: "partial",
      has_paid_at: false,
      completed_coverage: "800.00",
    });

    const duplicate = await refund(
      database,
      orderB.firstId,
      "evt_order_b_refund_200_duplicate",
      600,
      200,
    );
    assert.equal(duplicate.outcome, "unchanged");
    assert.equal((await invoiceState(database, INVOICE_ORDER_B)).status, "partial");
  } finally {
    await database.close();
  }
});

test("#R101 a stale writer cannot assert paid without completed coverage", async () => {
  const database = await setupDatabase();
  try {
    await database.exec(`
      INSERT INTO subscription_invoices
        (id, tenant_id, total_amount, currency, status)
      VALUES ('${INVOICE_PARTIAL}', '${TENANT}', 1000, 'USD', 'partial');
      INSERT INTO subscription_payments
        (tenant_id, invoice_id, amount, currency, payment_method,
         payment_reference, status)
      VALUES ('${TENANT}', '${INVOICE_PARTIAL}', 700, 'USD', 'card',
              'pi_guard_700', 'completed');
      UPDATE subscription_invoices
      SET status = 'paid', paid_at = '2026-08-14T12:00:00Z'
      WHERE id = '${INVOICE_PARTIAL}' AND tenant_id = '${TENANT}';
    `);
    assert.deepEqual(await invoiceState(database, INVOICE_PARTIAL), {
      status: "partial",
      has_paid_at: false,
      completed_coverage: "700.00",
    });

    await database.exec(`
      INSERT INTO subscription_payments
        (tenant_id, invoice_id, amount, currency, payment_method,
         payment_reference, status)
      VALUES ('${TENANT}', '${INVOICE_PARTIAL}', 300, 'USD', 'card',
              'pi_guard_300', 'completed');
      UPDATE subscription_invoices
      SET status = 'paid', paid_at = '2026-08-14T12:01:00Z'
      WHERE id = '${INVOICE_PARTIAL}' AND tenant_id = '${TENANT}';
    `);
    assert.deepEqual(await invoiceState(database, INVOICE_PARTIAL), {
      status: "paid",
      has_paid_at: true,
      completed_coverage: "1000.00",
    });
  } finally {
    await database.close();
  }
});

test("#R101 settlement closes the stale reservation window", async () => {
  const database = await setupDatabase();
  try {
    await database.exec(`
      INSERT INTO subscription_invoices
        (id, tenant_id, total_amount, currency, status)
      VALUES ('${INVOICE_RESERVE}', '${TENANT}', 431, 'USD', 'open');
      INSERT INTO subscription_payments
        (tenant_id, invoice_id, amount, currency, payment_method,
         payment_reference, status)
      VALUES ('${TENANT}', '${INVOICE_RESERVE}', 431, 'USD', 'card',
              'pi_settlement_winner_431', 'pending');
    `);
    await settle(database, "pi_settlement_winner_431", "pending", "completed");
    const staleAttempt = await reserve(database, INVOICE_RESERVE);
    assert.equal(staleAttempt.outcome, "not_payable");

    const rows = await database.query(`
      SELECT amount, currency, payment_reference, status
      FROM subscription_payments
      WHERE invoice_id = '${INVOICE_RESERVE}'
      ORDER BY created_at
    `);
    assert.deepEqual(rows.rows, [{
      amount: "431.00",
      currency: "USD",
      payment_reference: "pi_settlement_winner_431",
      status: "completed",
    }]);
  } finally {
    await database.close();
  }
});
