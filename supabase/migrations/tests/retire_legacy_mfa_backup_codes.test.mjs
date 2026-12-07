import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// INV-SEC-100 (AUTH-001): the migration marks every legacy (unprefixed) backup
// code used, keeps the rows, and leaves keyed `hmac1:` rows untouched.
const here = dirname(fileURLToPath(import.meta.url));
const migration = join(here, '..', '20261203200000_retire_legacy_mfa_backup_codes.sql');
const USER = '11111111-1111-4111-8111-111111111111';
const LEGACY = 'a'.repeat(64);
const KEYED = `hmac1:${'b'.repeat(64)}`;

const databases = [];
after(async () => {
  for (const database of databases) await database.close();
});

test('legacy backup codes become unusable, rows kept, keyed rows untouched', async () => {
  const db = new PGlite();
  databases.push(db);
  await db.exec(`
    CREATE TABLE public.mfa_backup_codes (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL,
      code_hash text NOT NULL, used_at timestamptz);
    CREATE TABLE public.backup_codes (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL,
      code_hash text NOT NULL, is_used boolean DEFAULT false, used_at timestamptz);
    INSERT INTO public.mfa_backup_codes (user_id, code_hash) VALUES
      ('${USER}', '${LEGACY}'), ('${USER}', '${KEYED}');
    INSERT INTO public.backup_codes (user_id, code_hash) VALUES
      ('${USER}', '${LEGACY}'), ('${USER}', '${KEYED}');
  `);
  await db.exec(await readFile(migration, 'utf8'));

  const current = await db.query(
    'SELECT code_hash, used_at IS NOT NULL AS used FROM public.mfa_backup_codes ORDER BY code_hash',
  );
  assert.deepEqual(current.rows, [
    { code_hash: LEGACY, used: true },
    { code_hash: KEYED, used: false },
  ]);
  const older = await db.query(
    'SELECT code_hash, is_used FROM public.backup_codes ORDER BY code_hash',
  );
  assert.deepEqual(older.rows, [
    { code_hash: LEGACY, is_used: true },
    { code_hash: KEYED, is_used: false },
  ]);
});
