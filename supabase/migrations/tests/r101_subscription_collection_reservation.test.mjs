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
const referenceIndexMigration =
  "20260718010000_subscription_payments_idempotency_unique_index.sql";
const pendingIndexMigration =
  "20260814193500_one_pending_subscription_collection_per_invoice.sql";

const TENANT = "10000000-0000-0000-0000-000000000101";
const INVOICE_A = "20000000-0000-0000-0000-000000000101";
const INVOICE_B = "20000000-0000-0000-0000-000000000102";

async function migration(name) {
  return await readFile(join(migrationsDirectory, name), "utf8");
}

async function setupDatabase() {
  const database = new PGlite();
  await database.exec(`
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
      created_at timestamptz(6) DEFAULT now()
    );
  `);
  return database;
}

test("#R101 enforces one pending provider collection per subscription invoice", async () => {
  const database = await setupDatabase();
  try {
    // Verify the actual pre-fix index covers a different tuple: two provider
    // references for one pending invoice both fit beneath that older index.
    await database.exec(await migration(referenceIndexMigration));
    await database.exec(`
      INSERT INTO subscription_payments
        (tenant_id, invoice_id, amount, currency, payment_method,
         payment_reference, status)
      VALUES
        ('${TENANT}', '${INVOICE_A}', 431, 'KES', 'card',
         'pi_pre_fix_tagged_101', 'pending'),
        ('${TENANT}', '${INVOICE_A}', 431, 'KES', 'mpesa',
         'mpesa_pre_fix_tagged_101', 'pending');
      DELETE FROM subscription_payments;
    `);

    const pendingMigration = await migration(pendingIndexMigration);
    await database.exec(pendingMigration);
    await database.exec(pendingMigration);

    await database.exec(`
      INSERT INTO subscription_payments
        (tenant_id, invoice_id, amount, currency, payment_method,
         payment_reference, status)
      VALUES
        ('${TENANT}', '${INVOICE_A}', 431, 'KES', 'mpesa',
         'mpesa_winner_tagged_101', 'pending');
    `);

    await assert.rejects(
      database.exec(`
        INSERT INTO subscription_payments
          (tenant_id, invoice_id, amount, currency, payment_method,
           payment_reference, status)
        VALUES
          ('${TENANT}', '${INVOICE_A}', 431, 'KES', 'card',
           'pi_loser_tagged_101', 'pending');
      `),
      (error) => {
        assert.equal(error.code, "23505");
        assert.match(
          error.message,
          /uniq_subscription_payments_one_pending_per_invoice/,
        );
        return true;
      },
    );

    const state = await database.query(`
      SELECT tenant_id::text, invoice_id::text, amount, currency,
             payment_method, payment_reference, status
      FROM subscription_payments
      ORDER BY payment_reference
    `);
    assert.deepEqual(state.rows, [{
      tenant_id: TENANT,
      invoice_id: INVOICE_A,
      amount: "431.00",
      currency: "KES",
      payment_method: "mpesa",
      payment_reference: "mpesa_winner_tagged_101",
      status: "pending",
    }]);
  } finally {
    await database.close();
  }
});

test("#R101 releases terminal attempts and scopes reservations by invoice", async () => {
  const database = await setupDatabase();
  try {
    const pendingMigration = await migration(pendingIndexMigration);
    await database.exec(pendingMigration);
    await database.exec(pendingMigration);

    await database.exec(`
      INSERT INTO subscription_payments
        (tenant_id, invoice_id, amount, currency, payment_method,
         payment_reference, status)
      VALUES
        ('${TENANT}', '${INVOICE_A}', 431, 'KES', 'card',
         'pi_declined_tagged_101', 'pending');
      UPDATE subscription_payments
      SET status = 'failed', processed_at = '2026-08-14T16:00:00Z'
      WHERE payment_reference = 'pi_declined_tagged_101';
      INSERT INTO subscription_payments
        (tenant_id, invoice_id, amount, currency, payment_method,
         payment_reference, status)
      VALUES
        ('${TENANT}', '${INVOICE_A}', 431, 'KES', 'card',
         'pi_retry_tagged_101', 'pending'),
        ('${TENANT}', '${INVOICE_B}', 725, 'KES', 'mpesa',
         'mpesa_other_invoice_tagged_101', 'pending');
      UPDATE subscription_payments
      SET status = 'cancelled', processed_at = '2026-08-14T16:01:00Z'
      WHERE payment_reference = 'pi_retry_tagged_101';
      INSERT INTO subscription_payments
        (tenant_id, invoice_id, amount, currency, payment_method,
         payment_reference, status)
      VALUES
        ('${TENANT}', '${INVOICE_A}', 431, 'KES', 'card',
         'pi_retry_after_cancel_tagged_101', 'pending');
    `);

    const state = await database.query(`
      SELECT invoice_id::text, payment_reference, status
      FROM subscription_payments
      ORDER BY payment_reference
    `);
    assert.deepEqual(state.rows, [
      {
        invoice_id: INVOICE_B,
        payment_reference: "mpesa_other_invoice_tagged_101",
        status: "pending",
      },
      {
        invoice_id: INVOICE_A,
        payment_reference: "pi_declined_tagged_101",
        status: "failed",
      },
      {
        invoice_id: INVOICE_A,
        payment_reference: "pi_retry_after_cancel_tagged_101",
        status: "pending",
      },
      {
        invoice_id: INVOICE_A,
        payment_reference: "pi_retry_tagged_101",
        status: "cancelled",
      },
    ]);
  } finally {
    await database.close();
  }
});
