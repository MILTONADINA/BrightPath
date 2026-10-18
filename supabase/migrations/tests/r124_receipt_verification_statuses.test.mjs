import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migration = await readFile(
  join(
    here,
    '..',
    '20260825100000_allow_receipt_verification_payment_statuses.sql',
  ),
  'utf8',
);

async function database() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE public.payments (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      status text NOT NULL,
      CONSTRAINT chk_payments_status CHECK (status IN (
        'pending', 'completed', 'failed', 'cancelled', 'refunded', 'verified',
        'disputed'
      ))
    );
  `);
  return db;
}

test('R124 aligns receipt verification statuses with the payment constraint', async () => {
  const db = await database();
  try {
    await db.exec(migration);
    const statuses = [
      'pending',
      'completed',
      'failed',
      'cancelled',
      'refunded',
      'verified',
      'disputed',
      'rejected',
      'flagged',
    ];
    for (const status of statuses) {
      await db.exec(`INSERT INTO public.payments (status) VALUES ('${status}')`);
    }
    const result = await db.query('SELECT status FROM public.payments');
    assert.deepEqual(
      new Set(result.rows.map((row) => row.status)),
      new Set(statuses),
    );
  } finally {
    await db.close();
  }
});

test('R124 keeps unknown payment states outside the durable vocabulary', async () => {
  const db = await database();
  try {
    await db.exec(migration);
    await assert.rejects(
      db.exec("INSERT INTO public.payments (status) VALUES ('invented')"),
      (error) => error.code === '23514',
    );
  } finally {
    await db.close();
  }
});
