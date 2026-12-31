import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// Feature 06 FR-014 (O81), DL-6: guardian-declared diet limits live in their
// own tenant and leaf-school table, closed to client roles, and no existing row
// is read or written by the migration.

const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = join(
  here,
  '..',
  '20261229224500_boarding_guardian_diet_limits.sql',
);

const T = '10000000-0000-4000-8000-000000000001';
const ORG = '31000000-0000-4000-8000-000000000001';
const OTHER_ORG = '31000000-0000-4000-8000-000000000002';
const STUDENT = '30000000-0000-4000-8000-000000000001';
const GUARDIAN = '50000000-0000-4000-8000-000000000001';
const OTHER_GUARDIAN = '50000000-0000-4000-8000-000000000002';
const USER = '40000000-0000-4000-8000-000000000001';

const schema = `
  CREATE ROLE anon NOLOGIN;
  CREATE ROLE authenticated NOLOGIN;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.students (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    UNIQUE (tenant_id, organization_id, id)
  );
  CREATE TABLE public.guardians (id uuid PRIMARY KEY);
  INSERT INTO public.tenants VALUES ('${T}');
  INSERT INTO public.students VALUES ('${STUDENT}', '${T}', '${ORG}');
  INSERT INTO public.guardians VALUES ('${GUARDIAN}');
`;

const open = [];
after(async () => {
  await Promise.all(open.map((pg) => pg.close()));
});

async function db() {
  const pg = new PGlite();
  open.push(pg);
  await pg.exec(schema);
  await pg.exec(await readFile(migrationPath, 'utf8'));
  return pg;
}

let intent = 0;
function declare(pg, overrides = {}) {
  intent += 1;
  const row = {
    organization_id: ORG,
    guardian_id: GUARDIAN,
    declared_by: USER,
    intent_id: `60000000-0000-4000-8000-${String(intent).padStart(12, '0')}`,
    diet_limit: 'No pork',
    withdrawn_at: null,
    withdrawn_by: null,
    withdraw_intent_id: null,
    ...overrides,
  };
  return pg.query(
    `INSERT INTO public.boarding_diet_limits
       (tenant_id, organization_id, student_id, guardian_id, declared_by,
        intent_id, diet_limit, withdrawn_at, withdrawn_by, withdraw_intent_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [
      T,
      row.organization_id,
      STUDENT,
      row.guardian_id,
      row.declared_by,
      row.intent_id,
      row.diet_limit,
      row.withdrawn_at,
      row.withdrawn_by,
      row.withdraw_intent_id,
    ],
  );
}

test('FR-014 DL-6: RLS is on and client roles can neither read nor write', async () => {
  const pg = await db();
  const rls = await pg.query(
    `SELECT relrowsecurity FROM pg_class WHERE oid = to_regclass('public.boarding_diet_limits')`,
  );
  assert.equal(rls.rows[0]?.relrowsecurity, true);
  await declare(pg);
  for (const role of ['anon', 'authenticated']) {
    await pg.exec(`SET ROLE ${role}`);
    await assert.rejects(
      pg.query('SELECT * FROM public.boarding_diet_limits'),
      /permission denied/,
    );
    await assert.rejects(declare(pg), /permission denied/);
    await pg.exec('RESET ROLE');
  }
});

test('FR-014 DL-1: a blank or over-long limit is refused', async () => {
  const pg = await db();
  await assert.rejects(
    declare(pg, { diet_limit: '   ' }),
    /boarding_diet_limits_text_check/,
  );
  await assert.rejects(
    declare(pg, { diet_limit: 'x'.repeat(101) }),
    /value too long/,
  );
});

test('FR-014 DL-2: one current row per learner, guardian and lower-cased limit', async () => {
  const pg = await db();
  await declare(pg);
  await assert.rejects(
    declare(pg, { diet_limit: 'NO PORK' }),
    /boarding_diet_limits_current_key/,
  );
  // Another guardian's own declaration of the same limit is a separate row.
  await declare(pg, { guardian_id: OTHER_GUARDIAN });
});

test('FR-014 DL-2: an intent id is used once per declaring principal', async () => {
  const pg = await db();
  const intentId = '61000000-0000-4000-8000-000000000001';
  await declare(pg, { intent_id: intentId });
  await assert.rejects(
    declare(pg, { intent_id: intentId, diet_limit: 'Halal' }),
    /boarding_diet_limits_intent_key/,
  );
});

test('FR-014 DL-3: withdrawal names who and when, and frees the limit', async () => {
  const pg = await db();
  await assert.rejects(
    declare(pg, { withdrawn_at: '2026-12-23T10:00:00Z' }),
    /boarding_diet_limits_withdrawal_check/,
  );
  await assert.rejects(
    declare(pg, {
      withdrawn_at: '2026-12-23T10:00:00Z',
      withdrawn_by: USER,
    }),
    /boarding_diet_limits_withdrawal_check/,
  );
  const withdrawn = {
    withdrawn_at: '2026-12-23T10:00:00Z',
    withdrawn_by: USER,
    withdraw_intent_id: '62000000-0000-4000-8000-000000000001',
  };
  await declare(pg, withdrawn);
  await declare(pg);
  // One withdrawal intent withdraws one declaration.
  await assert.rejects(
    declare(pg, { ...withdrawn, diet_limit: 'Halal' }),
    /boarding_diet_limits_withdraw_intent_key/,
  );
});

test('FR-014 DL-3: deleting the guardian record does not delete the declaration', async () => {
  const pg = await db();
  await declare(pg);
  await pg.query('DELETE FROM public.guardians WHERE id = $1', [GUARDIAN]);
  const kept = await pg.query(
    'SELECT count(*)::int AS n FROM public.boarding_diet_limits',
  );
  assert.equal(kept.rows[0].n, 1);
});

test('FR-014 DL-6: a declaration cannot name a school the learner is not in', async () => {
  const pg = await db();
  await assert.rejects(
    declare(pg, { organization_id: OTHER_ORG }),
    /boarding_diet_limits_student_fkey/,
  );
});
