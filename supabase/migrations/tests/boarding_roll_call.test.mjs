import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BP-BOARDING-ROLL-CALL-001 / US-06.4 / FR-004: submissions are append-only, a
// roll's status vocabulary is closed, an entry's marked_at is set only when it
// is marked, and one submission per intent.

const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = join(here, '..', '20261110112435_boarding_roll_call.sql');

const T = '10000000-0000-4000-8000-000000000001';
const S = '20000000-0000-4000-8000-000000000001';
const D = '30000000-0000-4000-8000-000000000001';
const ORG = '31000000-0000-4000-8000-000000000001';
const ACTOR = '40000000-0000-4000-8000-000000000001';
const INTENT = '50000000-0000-4000-8000-00000000000a';
const DIGEST = 'b'.repeat(64);

const schema = `
  CREATE ROLE anon NOLOGIN;
  CREATE ROLE authenticated NOLOGIN;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.students (id uuid PRIMARY KEY);
  CREATE TABLE public.dormitories (id uuid PRIMARY KEY);
  INSERT INTO public.tenants VALUES ('${T}');
  INSERT INTO public.students VALUES ('${S}');
  INSERT INTO public.dormitories VALUES ('${D}');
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

async function roll(pg) {
  const { rows } = await pg.query(
    `INSERT INTO public.boarding_roll_calls
       (tenant_id, organization_id, dormitory_id, roll_date, opened_by)
     VALUES ($1, $2, $3, '2026-11-10', $4) RETURNING id`,
    [T, ORG, D, ACTOR],
  );
  return rows[0].id;
}

async function entry(pg, rollId, status = 'UNMARKED') {
  return pg.query(
    `INSERT INTO public.boarding_roll_call_entries
       (tenant_id, organization_id, roll_call_id, student_id, status, marked_by, marked_at)
     VALUES ($1, $2, $3, $4, $5::text, $6, CASE WHEN $5::text = 'UNMARKED' THEN NULL ELSE now() END)`,
    [T, ORG, rollId, S, status, ACTOR],
  );
}

async function submission(pg, rollId, intent = INTENT, outcome = 'APPLIED') {
  return pg.query(
    `INSERT INTO public.boarding_roll_call_submissions
       (tenant_id, organization_id, roll_call_id, base_version, resulting_version,
        outcome, entries, submitted_by, intent_id, effect_digest)
     VALUES ($1, $2, $3, 1, $4, $5, '[]'::jsonb, $6, $7, $8)`,
    [T, ORG, rollId, outcome === 'APPLIED' ? 2 : null, outcome, ACTOR, intent, DIGEST],
  );
}

test('BP-BOARDING-ROLL-CALL-001 RLS is enabled on all three roll-call tables', async () => {
  const pg = await db();
  const { rows } = await pg.query(
    `SELECT relname, relrowsecurity FROM pg_class
     WHERE relname IN ('boarding_roll_calls','boarding_roll_call_entries','boarding_roll_call_submissions')
     ORDER BY relname`,
  );
  assert.equal(rows.length, 3);
  for (const row of rows) assert.equal(row.relrowsecurity, true, row.relname);
});

test('FR-004 an UNMARKED entry cannot carry a mark time', async () => {
  const pg = await db();
  const rollId = await roll(pg);
  await entry(pg, rollId, 'UNMARKED');
  await assert.rejects(
    pg.query(`UPDATE public.boarding_roll_call_entries SET marked_at = now()`),
    /check constraint/i,
  );
});

test('FR-004 the database refuses a status outside the closed vocabulary (ABSENT)', async () => {
  const pg = await db();
  const rollId = await roll(pg);
  await assert.rejects(entry(pg, rollId, 'ABSENT'), /check constraint/i);
});

test('US-06.4 a submission is append-only: a stale record cannot be rewritten', async () => {
  const pg = await db();
  const rollId = await roll(pg);
  await submission(pg, rollId, INTENT, 'STALE');
  await assert.rejects(
    pg.query(`UPDATE public.boarding_roll_call_submissions SET outcome = 'APPLIED'`),
    /append-only/,
  );
});

test('US-06.4 one submission per intent, and a stale record carries no resulting version', async () => {
  const pg = await db();
  const rollId = await roll(pg);
  await submission(pg, rollId);
  await assert.rejects(submission(pg, rollId), /duplicate key|unique/i);
  await assert.rejects(
    pg.query(
      `INSERT INTO public.boarding_roll_call_submissions
         (tenant_id, organization_id, roll_call_id, base_version, resulting_version,
          outcome, entries, submitted_by, intent_id, effect_digest)
       VALUES ($1, $2, $3, 1, 2, 'STALE', '[]'::jsonb, $4,
               '50000000-0000-4000-8000-00000000000c', $5)`,
      [T, ORG, rollId, ACTOR, DIGEST],
    ),
    /check constraint/i,
  );
});
