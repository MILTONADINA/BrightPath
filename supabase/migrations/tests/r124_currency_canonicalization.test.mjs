import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migration = await readFile(
  join(here, '..', '20260824190000_canonicalize_finance_currency_codes.sql'),
  'utf8',
);

test('R124 canonicalizes tenant and finance-row currency keys idempotently', async () => {
  const db = new PGlite();
  try {
    for (const table of ['tenants', 'invoices', 'payments', 'bank_accounts']) {
      await db.exec(
        `CREATE TABLE public.${table} (id int PRIMARY KEY, currency text)`,
      );
      await db.exec(
        `INSERT INTO public.${table} (id, currency) VALUES (1, ' ngn '), (2, NULL)`,
      );
    }

    await db.exec(migration);
    await db.exec(migration);

    for (const table of ['tenants', 'invoices', 'payments', 'bank_accounts']) {
      const result = await db.query(
        `SELECT id, currency FROM public.${table} ORDER BY id`,
      );
      assert.deepEqual(result.rows, [
        { id: 1, currency: 'NGN' },
        { id: 2, currency: null },
      ]);
    }
  } finally {
    await db.close();
  }
});
