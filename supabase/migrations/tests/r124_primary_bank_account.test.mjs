import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migration = await readFile(
  join(here, '..', '20260824170000_one_primary_bank_account_per_tenant.sql'),
  'utf8',
);
const tenantA = '10000000-0000-4000-8000-000000000001';
const tenantB = '10000000-0000-4000-8000-000000000002';

async function database() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE public.bank_accounts (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL,
      is_primary boolean DEFAULT false
    );
  `);
  return db;
}

test('R124 arbitrates one primary bank account per tenant', async () => {
  const db = await database();
  try {
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`INSERT INTO public.bank_accounts (tenant_id, is_primary)
      VALUES ('${tenantA}', true), ('${tenantA}', false), ('${tenantB}', true)`);
    await assert.rejects(
      db.exec(`INSERT INTO public.bank_accounts (tenant_id, is_primary)
        VALUES ('${tenantA}', true)`),
      (error) => error.code === '23505',
    );
  } finally {
    await db.close();
  }
});

test('R124 refuses to guess between legacy primary destinations', async () => {
  const db = await database();
  try {
    await db.exec(`INSERT INTO public.bank_accounts (tenant_id, is_primary)
      VALUES ('${tenantA}', true), ('${tenantA}', true)`);
    await assert.rejects(
      db.exec(migration),
      /duplicate primary bank accounts block the tenant uniqueness constraint/,
    );
  } finally {
    await db.close();
  }
});
