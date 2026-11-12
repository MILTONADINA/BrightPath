import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BP-BOARDING-PLACE-001 / FR-012: the database refuses a second effect under one
// intent, guards capacity, and keeps dormitory_rooms.occupied_count equal to the
// number of live occupants.

const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = join(
  here,
  '..',
  '20261110101854_boarding_effect_occupancy.sql',
);

const T = '10000000-0000-4000-8000-000000000001';
const ROOM_A = '50000000-0000-4000-8000-00000000000a';
const ROOM_B = '50000000-0000-4000-8000-00000000000b';
const ACTOR = '40000000-0000-4000-8000-000000000001';

const schema = `
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.dormitory_rooms (
    id uuid PRIMARY KEY,
    capacity integer
  );
  CREATE TABLE public.bed_allocations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    dormitory_room_id uuid NOT NULL REFERENCES public.dormitory_rooms(id),
    student_id uuid NOT NULL,
    bed_number varchar(50),
    status varchar(50) DEFAULT 'occupied'
  );
  INSERT INTO public.tenants VALUES ('${T}');
  INSERT INTO public.dormitory_rooms (id, capacity) VALUES
    ('${ROOM_A}', 2), ('${ROOM_B}', 1);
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

async function occupied(pg, room) {
  const { rows } = await pg.query(
    'SELECT occupied_count FROM public.dormitory_rooms WHERE id = $1',
    [room],
  );
  return rows[0].occupied_count;
}

function place(pg, room, bed, intent, extra = {}) {
  const digest = 'digest' in extra ? extra.digest : 'a'.repeat(64);
  return pg.query(
    `INSERT INTO public.bed_allocations
       (tenant_id, dormitory_room_id, student_id, bed_number, status,
        intent_id, effect_digest, effect_cardinality, allocated_by)
     VALUES ($1, $2, gen_random_uuid(), $3, 'occupied', $4, $5,
             'ZERO_OR_ONE', $6)
     RETURNING id`,
    [T, room, bed, intent, digest, ACTOR],
  );
}

test('FR-012 occupancy counter follows live placements and refuses overfill', async () => {
  const pg = await db();
  await place(pg, ROOM_A, 'B1', '60000000-0000-4000-8000-000000000001');
  assert.equal(await occupied(pg, ROOM_A), 1);
  await place(pg, ROOM_A, 'B2', '60000000-0000-4000-8000-000000000002');
  assert.equal(await occupied(pg, ROOM_A), 2);
  await assert.rejects(
    place(pg, ROOM_A, 'B3', '60000000-0000-4000-8000-000000000003'),
    (error) => error.message.includes('capacity exceeded'),
  );
  assert.equal(await occupied(pg, ROOM_A), 2);
});

test('FR-012 ending or moving a placement keeps both counters equal to live occupants', async () => {
  const pg = await db();
  const first = await place(pg, ROOM_A, 'B1', '60000000-0000-4000-8000-000000000011');
  await pg.query(
    `UPDATE public.bed_allocations SET status = 'ended' WHERE id = $1`,
    [first.rows[0].id],
  );
  assert.equal(await occupied(pg, ROOM_A), 0);
  await place(pg, ROOM_B, 'B1', '60000000-0000-4000-8000-000000000012');
  assert.equal(await occupied(pg, ROOM_B), 1);
  assert.equal(await occupied(pg, ROOM_A), 0);
});

test('FR-012 one intent cannot produce a second effect in a tenant', async () => {
  const pg = await db();
  const intent = '60000000-0000-4000-8000-000000000021';
  await place(pg, ROOM_A, 'B1', intent);
  await assert.rejects(
    place(pg, ROOM_A, 'B2', intent),
    (error) => error.code === '23505',
  );
});

test('FR-012 an intent-bound placement must carry its digest, actor and ZERO_OR_ONE cardinality', async () => {
  const pg = await db();
  await assert.rejects(
    pg.query(
      `INSERT INTO public.bed_allocations
         (tenant_id, dormitory_room_id, student_id, bed_number, status,
          intent_id, effect_cardinality, allocated_by)
       VALUES ($1, $2, gen_random_uuid(), 'B1', 'occupied',
               '60000000-0000-4000-8000-000000000031', 'ZERO_OR_ONE', $3)`,
      [T, ROOM_A, ACTOR],
    ),
    (error) => error.code === '23514',
  );
  await assert.rejects(
    place(pg, ROOM_A, 'B1', '60000000-0000-4000-8000-000000000032', {
      digest: null,
    }),
    (error) => error.code === '23502' || error.code === '23514',
  );
  await assert.rejects(
    pg.query(
      `INSERT INTO public.bed_allocations
         (tenant_id, dormitory_room_id, student_id, bed_number, status,
          intent_id, effect_digest, effect_cardinality, allocated_by)
       VALUES ($1, $2, gen_random_uuid(), 'B1', 'occupied',
               '60000000-0000-4000-8000-000000000033', $3, 'MANY', $4)`,
      [T, ROOM_A, 'f'.repeat(64), ACTOR],
    ),
    (error) => error.code === '23514',
  );
});
