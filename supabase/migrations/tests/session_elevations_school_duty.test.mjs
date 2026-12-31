// INV-AUTHZ-610: migration 20261230031009 admits the step-up purpose
// SCHOOL_DUTY, for a tenant only. The table carries only the columns the two
// CHECKs read, as 20261209110000 left them; both files are applied verbatim.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..');
const BEFORE = '20261209110000_42_session_elevations_release_control_purpose.sql';
const SCHOOL_DUTY = '20261230031009_42_session_elevations_school_duty_purpose.sql';
const TENANT = '11111111-1111-1111-1111-111111111111';

test('SCHOOL_DUTY is stored with a tenant and refused without one', async () => {
  const db = new PGlite();
  try {
    await db.exec(`CREATE TABLE public.session_elevations (
      tenant_id uuid, purpose text NOT NULL, revoked_at timestamptz)`);
    await db.exec(await readFile(join(dir, BEFORE), 'utf8'));
    const insert = (tenant, purpose) =>
      db.query(
        'INSERT INTO public.session_elevations (tenant_id, purpose) VALUES ($1, $2)',
        [tenant, purpose],
      );
    await assert.rejects(insert(TENANT, 'SCHOOL_DUTY'), /session_elevations_purpose_check/);
    await db.exec(await readFile(join(dir, SCHOOL_DUTY), 'utf8'));
    await insert(TENANT, 'SCHOOL_DUTY');
    await assert.rejects(insert(null, 'SCHOOL_DUTY'), /session_elevations_scope_matches_purpose/);
    // The other purposes keep their scope, and the list stays closed.
    await insert(TENANT, 'ROLE_GRANT');
    await insert(null, 'PLATFORM_RELEASE_CONTROL');
    await assert.rejects(insert(TENANT, 'PLATFORM_ROLE_GRANT'), /scope_matches_purpose/);
    await assert.rejects(insert(TENANT, 'ANYTHING'), /session_elevations_purpose_check/);
  } finally {
    await db.close();
  }
});
