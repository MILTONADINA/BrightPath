import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const migrationName = '20260816121000_w006_mess_bill_invariants.sql';

async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE mess_bills (
      id text PRIMARY KEY,
      total_amount numeric(10,2) NOT NULL,
      amount_paid numeric(10,2) DEFAULT 0,
      payment_status varchar(50) DEFAULT 'pending'
    );
    INSERT INTO mess_bills VALUES
      ('legacy_overpaid_tagged', 80, 100, 'pending'),
      ('legacy_partial_tagged', 100, 40, 'paid');
  `);
  const sql = await readFile(join(migrations, migrationName), 'utf8');
  await db.exec(sql);
  return { db, sql };
}

test('W006 derives mess-bill status from authoritative amounts on every write', async () => {
  const { db, sql } = await setup();
  try {
    await db.exec(sql);
    await db.exec(`
      INSERT INTO mess_bills (id, total_amount, amount_paid)
      VALUES ('equal_amounts_tagged', 431, 431);
      INSERT INTO mess_bills (id, total_amount, amount_paid, payment_status)
      VALUES ('partial_tagged', 725, 125, 'paid');
      UPDATE mess_bills SET amount_paid = 0, payment_status = 'paid'
      WHERE id = 'partial_tagged';
    `);

    const rows = await db.query(`
      SELECT id, total_amount, amount_paid, payment_status
      FROM mess_bills ORDER BY id
    `);
    assert.equal(rows.rows.length, 4);
    assert.deepEqual(rows.rows, [
      {
        id: 'equal_amounts_tagged',
        total_amount: '431.00',
        amount_paid: '431.00',
        payment_status: 'paid',
      },
      {
        id: 'legacy_overpaid_tagged',
        total_amount: '100.00',
        amount_paid: '100.00',
        payment_status: 'paid',
      },
      {
        id: 'legacy_partial_tagged',
        total_amount: '100.00',
        amount_paid: '40.00',
        payment_status: 'partial',
      },
      {
        id: 'partial_tagged',
        total_amount: '725.00',
        amount_paid: '0.00',
        payment_status: 'pending',
      },
    ]);
  } finally {
    await db.close();
  }
});

test('W006 prevents either ordering of concurrent partial amount patches from overpaying', async () => {
  const { db } = await setup();
  try {
    await db.exec(`
      INSERT INTO mess_bills VALUES ('total_first_tagged', 100, 80, 'pending');
      UPDATE mess_bills SET total_amount = 80 WHERE id = 'total_first_tagged';
    `);
    await assert.rejects(
      db.exec(
        "UPDATE mess_bills SET amount_paid = 100 WHERE id = 'total_first_tagged'",
      ),
      (error) => error.code === '23514',
    );

    await db.exec(`
      INSERT INTO mess_bills VALUES ('paid_first_tagged', 100, 80, 'pending');
      UPDATE mess_bills SET amount_paid = 100 WHERE id = 'paid_first_tagged';
    `);
    await assert.rejects(
      db.exec(
        "UPDATE mess_bills SET total_amount = 80 WHERE id = 'paid_first_tagged'",
      ),
      (error) => error.code === '23514',
    );

    const state = await db.query(`
      SELECT id, total_amount, amount_paid, payment_status
      FROM mess_bills
      WHERE id IN ('total_first_tagged', 'paid_first_tagged')
      ORDER BY id
    `);
    assert.equal(state.rows.length, 2);
    assert.deepEqual(state.rows, [
      {
        id: 'paid_first_tagged',
        total_amount: '100.00',
        amount_paid: '100.00',
        payment_status: 'paid',
      },
      {
        id: 'total_first_tagged',
        total_amount: '80.00',
        amount_paid: '80.00',
        payment_status: 'paid',
      },
    ]);
  } finally {
    await db.close();
  }
});
