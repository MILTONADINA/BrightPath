import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BP-BOARDING-OCCUPANCY-001 / US-06.3 / FR-003: occupancy observations are
// append-only, one effect per intent, RLS-protected from client roles, and
// they carry tenant and school scope.

const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = join(
  here,
  '..',
  '20261110124044_boarding_occupancy_observations.sql',
);

const T = '10000000-0000-4000-8000-000000000001';
const S = '20000000-0000-4000-8000-000000000001';
const ORG = '30000000-0000-4000-8000-000000000001';
const ACTOR = '40000000-0000-4000-8000-000000000001';
const INTENT = '50000000-0000-4000-8000-00000000000a';
const DIGEST = 'a'.repeat(64);

const schema = `
  CREATE ROLE anon NOLOGIN;
  CREATE ROLE authenticated NOLOGIN;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.students (id uuid PRIMARY KEY);
  INSERT INTO public.tenants VALUES ('${T}');
  INSERT INTO public.students VALUES ('${S}');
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

async function insert(pg, intent = INTENT, state = 'PRESENT') {
  return pg.query(
    `INSERT INTO public.boarding_occupancy_observations
       (tenant_id, organization_id, student_id, location, physical_state,
        observed_at, observed_by, intent_id, effect_digest)
     VALUES ($1, $2, $3, 'Hall A', $4, now(), $5, $6, $7)
     RETURNING id`,
    [T, ORG, S, state, ACTOR, intent, DIGEST],
  );
}

test('BP-BOARDING-OCCUPANCY-001 an observation is stored and RLS is enabled', async () => {
  const pg = await db();
  await insert(pg);
  const { rows } = await pg.query(
    `SELECT relrowsecurity FROM pg_class WHERE oid = 'public.boarding_occupancy_observations'::regclass`,
  );
  assert.equal(rows[0].relrowsecurity, true);
  const count = await pg.query(
    'SELECT count(*)::int AS n FROM public.boarding_occupancy_observations',
  );
  assert.equal(count.rows[0].n, 1);
});

test('US-06.3 an observation cannot be updated (append-only)', async () => {
  const pg = await db();
  await insert(pg);
  await assert.rejects(
    pg.query(
      `UPDATE public.boarding_occupancy_observations SET physical_state = 'ABSENT'`,
    ),
    /append-only/,
  );
});

test('US-06.3 one observation per intent: a second insert under the same intent is refused', async () => {
  const pg = await db();
  await insert(pg);
  await assert.rejects(insert(pg), /duplicate key|unique/i);
});

test('FR-003 an observation outside PRESENT or ABSENT is refused by the database', async () => {
  const pg = await db();
  await assert.rejects(insert(pg, INTENT, 'AT_HOME'), /check constraint/i);
});
