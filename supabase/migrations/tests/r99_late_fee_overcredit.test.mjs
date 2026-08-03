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

async function applyMigrationIfPresent(database, fileName) {
  try {
    await database.exec(
      await readFile(join(migrationsDirectory, fileName), "utf8"),
    );
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
}

async function settle(database, paymentId, tenantId, processedAt) {
  const result = await database.query(`
    SELECT public.settle_mobile_money_fee_payment(
      '${paymentId}',
      '${tenantId}',
      '{"provider":"mtn","provider_receipt":"receipt-${paymentId.slice(-1)}"}',
      '${processedAt}'
    ) AS outcome
  `);
  return result.rows[0].outcome;
}

async function receiptState(database, paymentId, invoiceId) {
  const result = await database.query(`
    SELECT
      payment.status AS payment_status,
      payment.invoice_id::text AS payment_invoice_id,
      payment.metadata->>'needs_review' AS needs_review,
      payment.metadata->>'review_reason' AS review_reason,
      payment.metadata->>'original_invoice_id' AS original_invoice_id,
      payment.metadata->>'linked_invoice_status' AS linked_invoice_status,
      payment.metadata->>'provider_receipt' AS provider_receipt,
      invoice.amount_paid,
      invoice.balance,
      invoice.status AS invoice_status,
      (
        SELECT count(*)
        FROM payment_allocations
        WHERE payment_id = '${paymentId}'
      ) AS allocation_count,
      (
        SELECT COALESCE(sum(amount), 0)::numeric(15, 2)
        FROM payment_allocations
        WHERE invoice_id = '${invoiceId}'
      ) AS invoice_allocated_amount
    FROM payments AS payment
    CROSS JOIN invoices AS invoice
    WHERE payment.id = '${paymentId}'
      AND invoice.id = '${invoiceId}'
  `);
  return {
    ...result.rows[0],
    allocation_count: Number(result.rows[0].allocation_count),
  };
}

test("#R99 quarantines late fee receipts that would overcredit an invoice", async () => {
  const database = new PGlite();
  try {
    await database.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE ROLE service_role;

      CREATE TABLE invoices (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL,
        amount_paid numeric(15, 2) DEFAULT 0,
        total_amount numeric(15, 2) NOT NULL,
        balance numeric(15, 2),
        status varchar(50) NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE payments (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL,
        invoice_id uuid,
        amount numeric(15, 2) NOT NULL,
        status varchar(50) NOT NULL CHECK (status IN (
          'pending', 'completed', 'failed', 'cancelled', 'refunded', 'verified'
        )),
        metadata jsonb,
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE payment_allocations (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL,
        payment_id uuid NOT NULL,
        invoice_id uuid NOT NULL,
        amount numeric(15, 2) NOT NULL
      );
    `);

    await applyMigrationIfPresent(
      database,
      "20260714130000_credit_invoice_terminal_status_guard.sql",
    );
    await applyMigrationIfPresent(
      database,
      "20260731203000_preserve_late_mobile_money_receipts.sql",
    );
    await applyMigrationIfPresent(
      database,
      "20260803081500_prevent_late_fee_overcredit.sql",
    );

    const tenant = "10000000-0000-0000-0000-000000000001";
    const paidInvoice = "20000000-0000-0000-0000-000000000001";
    const paidLatePayment = "30000000-0000-0000-0000-000000000001";
    const winningPayment = "30000000-0000-0000-0000-000000000004";
    const partialInvoice = "20000000-0000-0000-0000-000000000002";
    const excessPayment = "30000000-0000-0000-0000-000000000002";
    const exactInvoice = "20000000-0000-0000-0000-000000000003";
    const exactPayment = "30000000-0000-0000-0000-000000000003";
    const zeroBalanceInvoice = "20000000-0000-0000-0000-000000000004";
    const zeroBalancePayment = "30000000-0000-0000-0000-000000000005";

    await database.exec(`
      INSERT INTO invoices
        (id, tenant_id, amount_paid, total_amount, balance, status)
      VALUES
        ('${paidInvoice}', '${tenant}', 100, 100, 0, 'paid'),
        ('${partialInvoice}', '${tenant}', 80, 100, 20, 'partial'),
        ('${exactInvoice}', '${tenant}', 80, 100, 20, 'partial'),
        ('${zeroBalanceInvoice}', '${tenant}', 100, 100, 0, 'partial');
      INSERT INTO payments
        (id, tenant_id, invoice_id, amount, status, metadata)
      VALUES
        (
          '${paidLatePayment}',
          '${tenant}',
          '${paidInvoice}',
          40,
          'pending',
          '{}'
        ),
        (
          '${excessPayment}',
          '${tenant}',
          '${partialInvoice}',
          30,
          'pending',
          '{}'
        ),
        (
          '${exactPayment}',
          '${tenant}',
          '${exactInvoice}',
          20,
          'pending',
          '{}'
        ),
        (
          '${winningPayment}',
          '${tenant}',
          '${paidInvoice}',
          100,
          'completed',
          '{}'
        ),
        (
          '${zeroBalancePayment}',
          '${tenant}',
          '${zeroBalanceInvoice}',
          10,
          'pending',
          '{}'
        );
      INSERT INTO payment_allocations (
        tenant_id,
        payment_id,
        invoice_id,
        amount
      ) VALUES (
        '${tenant}',
        '${winningPayment}',
        '${paidInvoice}',
        100
      );
    `);

    assert.equal(
      await settle(
        database,
        paidLatePayment,
        tenant,
        "2026-08-03T05:00:00Z",
      ),
      "settled",
    );
    const paidReceiptState = {
      payment_status: "completed",
      payment_invoice_id: null,
      needs_review: "true",
      review_reason: "late_payment_for_terminal_invoice",
      original_invoice_id: paidInvoice,
      linked_invoice_status: "paid",
      provider_receipt: "receipt-1",
      amount_paid: "100.00",
      balance: "0.00",
      invoice_status: "paid",
      allocation_count: 0,
      invoice_allocated_amount: "100.00",
    };
    assert.deepEqual(
      await receiptState(database, paidLatePayment, paidInvoice),
      paidReceiptState,
    );

    assert.equal(
      await settle(
        database,
        excessPayment,
        tenant,
        "2026-08-03T05:01:00Z",
      ),
      "settled",
    );
    assert.deepEqual(
      await receiptState(database, excessPayment, partialInvoice),
      {
        payment_status: "completed",
        payment_invoice_id: null,
        needs_review: "true",
        review_reason: "late_payment_exceeds_invoice_balance",
        original_invoice_id: partialInvoice,
        linked_invoice_status: "partial",
        provider_receipt: "receipt-2",
        amount_paid: "80.00",
        balance: "20.00",
        invoice_status: "partial",
        allocation_count: 0,
        invoice_allocated_amount: "0.00",
      },
    );

    assert.equal(
      await settle(
        database,
        exactPayment,
        tenant,
        "2026-08-03T05:02:00Z",
      ),
      "settled",
    );
    assert.deepEqual(
      await receiptState(database, exactPayment, exactInvoice),
      {
        payment_status: "completed",
        payment_invoice_id: exactInvoice,
        needs_review: null,
        review_reason: null,
        original_invoice_id: null,
        linked_invoice_status: null,
        provider_receipt: "receipt-3",
        amount_paid: "100.00",
        balance: "0.00",
        invoice_status: "paid",
        allocation_count: 1,
        invoice_allocated_amount: "20.00",
      },
    );

    assert.equal(
      await settle(
        database,
        zeroBalancePayment,
        tenant,
        "2026-08-03T05:03:00Z",
      ),
      "settled",
    );
    assert.deepEqual(
      await receiptState(database, zeroBalancePayment, zeroBalanceInvoice),
      {
        payment_status: "completed",
        payment_invoice_id: null,
        needs_review: "true",
        review_reason: "late_payment_for_terminal_invoice",
        original_invoice_id: zeroBalanceInvoice,
        linked_invoice_status: "partial",
        provider_receipt: "receipt-5",
        amount_paid: "100.00",
        balance: "0.00",
        invoice_status: "partial",
        allocation_count: 0,
        invoice_allocated_amount: "0.00",
      },
    );

    assert.equal(
      await settle(
        database,
        paidLatePayment,
        tenant,
        "2026-08-03T05:04:00Z",
      ),
      "unchanged",
    );
    assert.deepEqual(
      await receiptState(database, paidLatePayment, paidInvoice),
      paidReceiptState,
    );
  } finally {
    await database.close();
  }
});
