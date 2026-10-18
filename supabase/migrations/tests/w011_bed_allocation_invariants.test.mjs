import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const migrationName = '20260817031000_w011_bed_allocation_invariants.sql';

const dormitory = '10000000-0000-4000-8000-000000000011';
const room = '20000000-0000-4000-8000-000000000011';
const student = '30000000-0000-4000-8000-000000000011';
const year = '40000000-0000-4000-8000-000000000011';

async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE dormitories (id uuid PRIMARY KEY);
    CREATE TABLE dormitory_rooms (
      id uuid PRIMARY KEY,
      dormitory_id uuid NOT NULL REFERENCES dormitories(id) ON DELETE CASCADE,
      capacity integer NOT NULL
    );
    CREATE TABLE bed_allocations (
      id text PRIMARY KEY,
      dormitory_id uuid NOT NULL,
      dormitory_room_id uuid NOT NULL,
      student_id uuid NOT NULL,
      academic_year_id uuid NOT NULL,
      bed_number varchar(50),
      allocation_date date NOT NULL,
      deallocation_date date,
      status varchar(50),
      CONSTRAINT bed_allocations_dormitory_room_id_bed_number_academic_year_id_key
        UNIQUE (dormitory_room_id, bed_number, academic_year_id),
      CONSTRAINT bed_allocations_student_id_academic_year_id_key
        UNIQUE (student_id, academic_year_id),
      CONSTRAINT bed_allocations_dormitory_room_id_fkey
        FOREIGN KEY (dormitory_room_id) REFERENCES dormitory_rooms(id) ON DELETE CASCADE,
      CONSTRAINT bed_allocations_dormitory_id_fkey
        FOREIGN KEY (dormitory_id) REFERENCES dormitories(id) ON DELETE CASCADE
    );
    INSERT INTO dormitories VALUES ('${dormitory}');
    INSERT INTO dormitory_rooms VALUES ('${room}', '${dormitory}', 2);
    INSERT INTO bed_allocations VALUES (
      'vacated-history-W011', '${dormitory}', '${room}', '${student}', '${year}',
      'BED-W011', DATE '2026-01-01', DATE '2026-01-10', 'vacated'
    );
  `);
  const sql = await readFile(join(migrations, migrationName), 'utf8');
  await db.exec(sql);
  return { db, sql };
}

test('W011 retains vacated history while reserving only live bed/student identities', async () => {
  const { db, sql } = await setup();
  try {
    await db.exec(`
      INSERT INTO bed_allocations VALUES (
        'reallocated-W011', '${dormitory}', '${room}', '${student}', '${year}',
        'BED-W011', DATE '2026-02-01', NULL, 'occupied'
      );
    `);

    await assert.rejects(
      db.exec(`
        INSERT INTO bed_allocations VALUES (
          'duplicate-bed-W011', '${dormitory}', '${room}',
          '50000000-0000-4000-8000-000000000011', '${year}', 'BED-W011',
          DATE '2026-02-02', NULL, 'occupied'
        )
      `),
      (error) => error.code === '23505',
    );
    await assert.rejects(
      db.exec(`
        INSERT INTO bed_allocations VALUES (
          'duplicate-student-W011', '${dormitory}', '${room}', '${student}', '${year}',
          'OTHER-W011', DATE '2026-02-02', NULL, 'occupied'
        )
      `),
      (error) => error.code === '23505',
    );

    const rows = await db.query(
      'SELECT id, status FROM bed_allocations ORDER BY id',
    );
    assert.equal(rows.rows.length, 2);
    assert.deepEqual(rows.rows, [
      { id: 'reallocated-W011', status: 'occupied' },
      { id: 'vacated-history-W011', status: 'vacated' },
    ]);
    await db.exec(sql);
  } finally {
    await db.close();
  }
});

test('W011 rejects inverted stays but preserves a same-day stay', async () => {
  const { db } = await setup();
  try {
    await assert.rejects(
      db.exec(`
        INSERT INTO bed_allocations VALUES (
          'inverted-W011', '${dormitory}', '${room}',
          '60000000-0000-4000-8000-000000000011', '${year}', 'INVERTED-W011',
          DATE '2026-03-10', DATE '2026-03-09', 'vacated'
        )
      `),
      (error) => error.code === '23514',
    );
    await db.exec(`
      INSERT INTO bed_allocations VALUES (
        'same-day-W011', '${dormitory}', '${room}',
        '60000000-0000-4000-8000-000000000011', '${year}', 'SAME-DAY-W011',
        DATE '2026-03-10', DATE '2026-03-10', 'vacated'
      )
    `);
    const retained = await db.query(
      "SELECT id FROM bed_allocations WHERE id = 'same-day-W011'",
    );
    assert.equal(retained.rows.length, 1);
    assert.equal(retained.rows[0].id, 'same-day-W011');
  } finally {
    await db.close();
  }
});

test('W011 blocks capacity reduction and cascading deletion around a live allocation', async () => {
  const { db } = await setup();
  try {
    await db.exec(`
      INSERT INTO bed_allocations VALUES (
        'live-lock-W011', '${dormitory}', '${room}',
        '70000000-0000-4000-8000-000000000011', '${year}', 'LIVE-W011',
        DATE '2026-04-01', NULL, 'occupied'
      )
    `);
    await assert.rejects(
      db.exec(`UPDATE dormitory_rooms SET capacity = 0 WHERE id = '${room}'`),
      (error) => error.code === '23514',
    );
    await assert.rejects(
      db.exec(`DELETE FROM dormitory_rooms WHERE id = '${room}'`),
      (error) => error.code === '23503',
    );

    await db.exec(`UPDATE dormitory_rooms SET capacity = 1 WHERE id = '${room}'`);
    const state = await db.query(`
      SELECT r.capacity, count(a.id) AS allocations
      FROM dormitory_rooms r
      JOIN bed_allocations a ON a.dormitory_room_id = r.id
      WHERE r.id = '${room}'
      GROUP BY r.capacity
    `);
    assert.equal(state.rows.length, 1);
    assert.deepEqual(state.rows[0], { capacity: 1, allocations: 2 });
  } finally {
    await db.close();
  }
});
