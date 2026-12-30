/**
 * The lifecycle specs' PGlite socket server speaks the extended query protocol
 * as PostgreSQL does: after a refused statement, ONE ReadyForQuery, at Sync.
 * It replays supabase/, so it is a repo-contract test.
 */
import {
  startLifecycleDatabase,
  type LifecycleDatabase,
} from './locale-policy-pglite.spec-helper';

jest.setTimeout(300_000);

let db: LifecycleDatabase;

beforeAll(async () => {
  db = await startLifecycleDatabase();
});

afterAll(async () => {
  await db?.stop();
});

it('answers one ReadyForQuery per query when a parameterised write is refused', async () => {
  const client = await db.connect();
  await client.query('CREATE TABLE harness_probe (id int PRIMARY KEY)');
  await client.query('INSERT INTO harness_probe VALUES (1)');
  let ready = 0;
  const { connection } = client as unknown as {
    connection: { on(event: string, heard: () => void): void };
  };
  connection.on('readyForQuery', () => (ready += 1));

  await expect(
    client.query('INSERT INTO harness_probe VALUES ($1)', [1]),
  ).rejects.toMatchObject({ code: '23505' });
  // Two more answers, so a stray one has arrived before the count is read.
  await client.query('SELECT $1::int AS n', [2]);
  const last = await client.query('SELECT $1::int AS n', [3]);

  expect(last.rows).toEqual([{ n: 3 }]);
  expect(ready).toBe(3);
  client.release();
});
